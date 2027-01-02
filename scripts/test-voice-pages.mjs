import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
mkdirSync('build', { recursive: true });
const site = process.env.VOICE_HOST || 'http://localhost:8827';
const browser = await chromium.launch({ channel: 'chromium', headless: true });
try {
  const p = await browser.newPage({
    javaScriptEnabled: false,
    viewport: { width: 1366, height: 840 }
  });
  for (const path of [
    '/voice',
    '/audio/audio-to-text',
    '/audio/voice-recorder',
    '/audio/speech-to-text',
    '/audio/language-detector',
    '/video/subtitle-editor',
    '/video/subtitle-generator',
    '/video/video-to-text',
    '/string/indian-transliterator'
  ]) {
    const res = await p.goto(site + path, { waitUntil: 'domcontentloaded' });
    assert.equal(res.status(), 200);
    assert.equal(
      await p.locator('link[rel=canonical]').first().getAttribute('href'),
      'https://toolso.me' + path
    );
    assert.equal(await p.locator('h1').count(), 1);
    assert.match(
      await p.locator('body').textContent(),
      /Frequently asked questions/
    );
    const types = (
      await p.locator('script[type="application/ld+json"]').allTextContents()
    )
      .flatMap((t) => JSON.parse(t)['@graph'] || [])
      .map((item) => item['@type']);
    for (const type of ['WebApplication', 'FAQPage', 'HowTo', 'BreadcrumbList'])
      assert.ok(types.includes(type));
    console.log(path, await p.locator('h1').first().textContent());
  }
  const a = await browser.newPage({
    colorScheme: 'dark',
    viewport: { width: 1366, height: 840 }
  });
  a.setDefaultTimeout(15000);
  a.on('framenavigated', (f) => {
    if (f === a.mainFrame()) console.log('Visited', f.url());
  });
  a.on('pageerror', (e) => console.log('Page error', e.message));
  await a.goto(site + '/categories/audio', { waitUntil: 'domcontentloaded' });
  const nav = a
    .locator('a[href="/voice"]:visible')
    .filter({ hasText: /^Voice$/ })
    .first();
  await nav.waitFor();
  await nav.click();
  await a.locator('.voice-ui.workspace h1').waitFor();
  assert.equal(await a.locator('.voice-ui.workspace h1').innerText(), 'Voice');
  assert.equal(await a.locator('main h1').count(), 1);
  assert.ok((await a.locator('.voice-ui.workspace').boundingBox()).y < 110);
  await a.locator('main #record').click();
  assert.equal(await a.locator('main #go').innerText(), 'Start recording');
  await a.goto(site + '/categories/audio', { waitUntil: 'domcontentloaded' });
  await a.locator('main a[href="/voice"]').first().click();
  await a.locator('.voice-ui #browse').waitFor();
  await a.waitForTimeout(650);
  await a.screenshot({ path: 'build/voice-dark.png' });
  await a.locator('.voice-ui #record').click();
  await a.waitForFunction(
    () =>
      document.querySelector('.voice-ui #go')?.innerText.trim() ===
      'Start recording'
  );
  assert.equal(new URL(a.url()).pathname, '/voice');
  assert.equal(a.context().pages().length, 1);
  await a.locator('.voice-ui #record[aria-pressed="true"]').waitFor();
  assert.equal(await a.locator('.voice-ui #go').innerText(), 'Start recording');
  console.log('Same-tab microphone ready');
  await a.locator('.voice-ui #manage').click();
  await a.locator('#manager[open]').waitFor();
  await a.locator('#close').click();
  await a.locator('main a[href="/audio/audio-to-text"]').first().click();
  await a.locator('.voice-ui.standalone-tool #browse').waitFor();
  await a.goBack();
  await a.locator('.voice-ui.workspace #record').waitFor();
  console.log('Category to Voice, models, related tool and back OK.');
} finally {
  await browser.close();
}
