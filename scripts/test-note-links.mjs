import { chromium, expect } from '@playwright/test';
import { PDFDocument, rgb, StandardFonts } from 'pdf-lib';
import path from 'node:path';
import assert from 'node:assert/strict';
import { library } from '../worker/note-library.mjs';
import { linkKey } from '../src/pages/extensions/noteLinkKeys.js';
{
  const db = new Map(),
    id = crypto.randomUUID(),
    kv = {
      get: (key) => db.get(key),
      put: (key, v) => db.set(key, v),
      list: () => db.entries()
    };
  const save = (base, patch) =>
    library(
      kv,
      { action: 'save', op: crypto.randomUUID(), id, base, patch },
      Date.now()
    );
  const url = 'https://assets.example/sample.pdf';
  const first = linkKey(url),
    second = linkKey(url, 1);
  const design = {
    links: { [first]: { mode: 'icon' }, [second]: { title: 'Reference' } }
  };
  const { note } = save(0, { text: [url, url].join('\n'), design });
  assert.deepEqual(note.design, design);
  for (const bad of [
    { title: 'x'.repeat(101) },
    { mode: 'untrusted' },
    { url }
  ]) {
    assert.equal(
      save(note.rev, { design: { links: { [first]: bad } } }).error,
      400
    );
  }
  const updated = save(note.rev, { text: url }).note;
  assert.deepEqual(updated.design.links, { [first]: { mode: 'icon' } });
  assert.deepEqual(
    save(updated.rev, { text: 'No links' }).note.design.links,
    {}
  );
  console.log('Passed duplicate URLs, sync validation and stale link cleanup.');
}
const ext = path.resolve(
  process.env.STICKY_TEST_EXTENSION || 'build/links-local/toolsome-sticky-notes'
);
const base = 'http://localhost:' + Number(process.env.STICKY_TEST_PORT || 8798);
const ctx = await chromium.launchPersistentContext('', {
  headless: true,
  channel: 'chromium',
  viewport: { width: 405, height: 700 },
  args: ['--disable-extensions-except=' + ext, '--load-extension=' + ext]
});
ctx.setDefaultTimeout(5500);
const pdf = await PDFDocument.create();
pdf.addPage([210, 100]).drawText('Reference / 01', { x: 15, y: 42, size: 16 });
const shortcuts = pdf.addPage([320, 168]);
const ink = rgb(0.12, 0.15, 0.24),
  accent = rgb(0.25, 0.32, 0.81),
  bold = await pdf.embedFont(StandardFonts.HelveticaBold);
shortcuts.drawText('Keyboard shortcuts', {
  x: 20,
  y: 136,
  size: 17,
  font: bold,
  color: ink
});
for (const [i, [action, key]] of [
  ['New tab', 'Ctrl + T'],
  ['Reopen closed tab', 'Ctrl + Shift + T'],
  ['Find on page', 'Ctrl + F'],
  ['Jump to address bar', 'Ctrl + L']
].entries()) {
  const y = 104 - i * 27;
  shortcuts.drawText(action, { x: 20, y, size: 12, color: ink });
  shortcuts.drawText(key, { x: 202, y, size: 12, font: bold, color: accent });
}
const data = Buffer.from(await pdf.save());
const text = [
  'https://toolso.me/extensions',
  'https://youtu.be/M7lc1UVf-VE?t=12s',
  'https://assets.example/Keyboard.png?key=1',
  'https://assets.example/Handbook.PDF#page=1'
].join('\n');
const hits = [];
const headers = { 'Access-Control-Allow-Origin': '*' };
await ctx.route('https://assets.example/**', async (route) => {
  hits.push(route.request().url());
  if (route.request().url().includes('Handbook'))
    return route.fulfill({
      contentType: 'application/pdf',
      body: data,
      headers
    });
  return route.fulfill({
    contentType: 'image/png',
    body: Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Wl2pQEAAAAASUVORK5CYII=',
      'base64'
    ),
    headers
  });
});
await ctx.route('**/extensions/sticky-player**', (r) =>
  r.fulfill({ contentType: 'text/html', body: 'Ready' })
);
await ctx.route('**/*youtube*/**', (r) => r.abort());
const p = ctx.pages()[0];
const errors = [];
function watch(page) {
  page.on('pageerror', (e) => {
    errors.push(e.message);
    console.log(e.message);
  });
  page.on('console', (m) => {
    if (m.type() === 'error') console.log(m.text().slice(0, 200));
  });
}
watch(p);
const button = (p, name) => p.getByRole('button', { name, exact: true });
const card = (p, type) => p.locator('.nl-card[data-type="' + type + '"]');
async function check(page, where) {
  const site = card(page, 'site'),
    video = card(page, 'video'),
    img = card(page, 'image'),
    pdf = card(page, 'pdf');
  await expect(page.locator('.nl-card')).toHaveCount(4);
  await expect(
    page.locator('.nl-preview iframe,.nl-preview img,.nl-preview canvas')
  ).toHaveCount(0);
  await button(site, 'Link options').click();
  await expect(
    site.getByRole('link', { name: 'Open site', exact: true })
  ).toHaveAttribute('href', 'https://toolso.me/extensions');
  await page.keyboard.press('Escape');
  await button(video, 'Link options').click();
  await page.screenshot({ path: 'build/' + where + '-options.png' });
  await button(video.locator('dialog'), 'Play video in note').click();
  await expect(page.locator('iframe[title="YouTube video"]')).toHaveAttribute(
    'src',
    /M7lc1UVf-VE@12/
  );
  const close = button(page, 'Close viewer');
  if (await close.isVisible()) await close.click();
  else await button(video, 'Show as link').click();
  await expect(page.locator('iframe[title="YouTube video"]')).toHaveCount(0);
  await button(img, 'Show image').click();
  await expect
    .poll(() => img.locator('img').evaluate((el) => el.naturalWidth))
    .toBeGreaterThan(0);
  await button(img, 'Show as link').click();
  await button(pdf, 'View PDF').click();
  await expect(pdf.locator('canvas')).toBeVisible({ timeout: 9000 });
  await expect(pdf.locator('.ns-foot')).toContainText('2');
  await button(pdf, 'Show as link').click();
  await button(video, 'Link options').click();
  await button(video, 'Edit link').click();
  await video.getByLabel('Display name').fill('Field recording');
  await button(video, 'Save changes').click();
  await expect(video).toContainText('Field recording');
  await button(site, 'Link options').click();
  await button(site, 'Icon').click();
  await expect(site).toHaveAttribute('data-layout', 'icon');
  await page.waitForTimeout(450);
  await page.screenshot({ path: 'build/' + where + '-cards.png' });
  console.log('Passed ' + where);
}
try {
  await p.goto(
    'chrome-extension://nbmaahjadljjfedhbpgjkonehinpgppj/popup.html'
  );
  await expect(p.locator('#new')).toBeEnabled();
  await p.locator('#editor').fill(text);
  await expect(p.locator('#notes .item')).toHaveCount(1);
  await button(p, 'Read note').click();
  assert.equal(hits.length, 0);
  await check(p, 'extension');
  await button(card(p, 'image'), 'Link options').click();
  await button(card(p, 'image'), 'Remove link').click();
  await expect(p.locator('#editor')).not.toHaveValue(/Keyboard/);
  await expect(p.locator('.nl-card')).toHaveCount(3);
  await button(card(p, 'video'), 'Link options').click();
  await button(p, 'Link preferences').click();
  await p.screenshot({ path: 'build/link-preferences.png' });
  await p.getByLabel('Preview PDFs I paste').uncheck();
  await button(p, 'Save preferences').click();
  await button(p, 'Edit content').click();
  await p.locator('#editor').fill('');
  await button(p, 'Insert link').click();
  const input = p.getByLabel('URL', { exact: true });
  await input.fill('javascript:alert(1)');
  await button(p, 'Add link').click();
  await expect(input).toBeVisible();
  await input.fill('https://assets.example/Handbook.pdf');
  await button(p, 'Add link').click();
  await expect(p.locator('.nl-card')).toHaveCount(1);
  await expect(p.locator('.nl-preview canvas')).toHaveCount(0);
  await button(p, 'View PDF').click();
  await expect(p.locator('.nl-preview canvas')).toBeVisible();
  await button(p, 'Next page').click();
  await expect(p.locator('.ns-foot')).toContainText('2 / 2');
  await p.waitForTimeout(160);
  await p.screenshot({ path: 'build/link-pdf.png' });
  await button(p, 'Show as link').click();
  await button(p, 'Edit content').click();
  await button(p, 'Insert link').click();
  await input.fill('https://assets.example/Guide.png');
  await button(p, 'Add link').click();
  await expect(p.locator('.nl-preview img')).toHaveCount(1);
  console.log(
    'Passed preference, link insertion, safe URL checks and PDF navigation.'
  );
  await p.waitForTimeout(450);
  const windowReady = ctx.waitForEvent('page');
  await p.locator('#more').click();
  await p.getByText('Open in regular window', { exact: true }).click();
  const floating = await windowReady;
  watch(floating);
  await floating.setViewportSize({ width: 308, height: 278 });
  await expect(card(floating, 'pdf')).toBeVisible();
  await button(card(floating, 'pdf'), 'Link options').click();
  await button(floating, 'Edit link').click();
  await floating.getByLabel('Display name').fill('Trip handbook');
  await button(floating, 'Save changes').click();
  await expect(card(floating, 'pdf')).toContainText('Trip handbook');
  await expect(floating.locator('#editor')).toBeHidden();
  await floating.screenshot({ path: 'build/link-floating.png' });
  console.log('Passed link editing in compact floating window.');
  if (!process.env.EXT_ONLY) {
    const page = await ctx.newPage();
    watch(page);
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto(base + '/board#device', { waitUntil: 'domcontentloaded' });
    await button(page, 'Create first sticky note').click({ timeout: 14000 });
    await page.getByLabel('Note title', { exact: true }).fill('Reading list');
    await page.getByLabel('Note', { exact: true }).fill(text);
    await button(page, 'Save note').click();
    await check(page, 'board');
    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(card(page, 'video')).toContainText('Field recording');
    await expect(card(page, 'site')).toHaveAttribute('data-layout', 'icon');
  }
  assert.deepEqual(errors, []);
} finally {
  for (const page of ctx.pages())
    await page
      .screenshot({ path: 'build/last-' + ctx.pages().indexOf(page) + '.png' })
      .catch(() => {});
  await ctx.close();
}
