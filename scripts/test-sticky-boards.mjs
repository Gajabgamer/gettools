import { chromium, expect } from '@playwright/test';
import path from 'node:path';
const ext = path.resolve(
  process.argv[2] || 'build/review012/toolsome-sticky-notes'
);
const ctx = await chromium.launchPersistentContext('', {
  headless: true,
  channel: 'chromium',
  viewport: { width: 1120, height: 820 },
  args: ['--disable-extensions-except=' + ext, '--load-extension=' + ext]
});
ctx.setDefaultTimeout(8000);
const errors = [];
const watch = (p) =>
  p.on('pageerror', (e) => {
    console.error(e);
    errors.push(e.message);
  });
ctx.on('page', watch);
const p = ctx.pages()[0];
watch(p);
const button = (p, name) => p.getByRole('button', { name, exact: true });
try {
  const worker =
    ctx.serviceWorkers()[0] || (await ctx.waitForEvent('serviceworker'));
  const url = worker.url().replace('background.js', '');
  await p.goto(url + 'popup.html');
  await p.locator('#editor').fill('Trip checklist');
  await expect(p.locator('#drawer')).toBeHidden();
  await p.locator('body').screenshot({ path: 'build/012-popup.png' });
  const newPage = ctx.waitForEvent('page');
  await p.locator('#board').click();
  await button(p, 'Open without connecting').click();
  const d = await newPage;
  const cards = d.locator('.nw article');
  await button(d, 'New note').click();
  await button(d, 'Honey note').click();
  await expect(d).toHaveURL(/\/board\/inbox#device$/);
  await d.getByLabel('Note', { exact: true }).fill('Packing list');
  await button(d, 'Save note').click();
  await expect(cards).toHaveCount(1);
  await p.locator('#find').click();
  await expect(p.locator('#query')).toBeFocused();
  await expect(p.locator('.item')).toHaveCount(1);
  await expect(p.locator('#filterOptions')).toBeHidden();
  await expect(p.locator('#filters')).toBeHidden();
  await expect(p.locator('input[type=search]')).toHaveCount(1);
  await p.keyboard.press('Escape');
  await expect(p.locator('#drawer')).toBeHidden();
  await p.locator('#find').click();
  await p.locator('#query').fill('trip');
  await p.locator('#closeSearch').click();
  await expect(p.locator('#query')).toHaveValue('');
  await expect(p.locator('#drawer')).toBeHidden();
  const s = await ctx.newPage();
  await s.goto(url + 'sync.html#boards');
  await s.locator('#deviceLink').check();
  await s.screenshot({ path: 'build/012-settings.png' });
  await d.bringToFront();
  await expect(cards).toHaveCount(2, { timeout: 10000 });
  await p.locator('#find').click();
  await expect(p.locator('.item')).toHaveCount(2);
  await p.locator('body').screenshot({ path: 'build/012-search.png' });
  await p.locator('#query').fill('packing');
  await expect(p.locator('.item')).toHaveCount(1);
  await p.locator('body').screenshot({ path: 'build/012-query.png' });
  await p.locator('.edit').click();
  await p.locator('#editor').fill('Packing list for Friday');
  await p.locator('.nf input[type=file]').setInputFiles({
    name: 'pack.txt',
    mimeType: 'text/plain',
    buffer: Buffer.from('tent')
  });
  await expect(cards.filter({ hasText: 'Friday' })).toHaveCount(1, {
    timeout: 8000
  });
  console.log(
    'Opt-in, isolation, two-way creation, extension edit, search and Escape passed'
  );
  await d.bringToFront();
  const body = cards.filter({ hasText: 'Friday' }).locator('.dn-body');
  const prevented = await body.evaluate((el) => {
    const r = document.createRange();
    r.selectNodeContents(el.querySelector('.ns-text'));
    const s = window.getSelection();
    s.removeAllRanges();
    s.addRange(r);
    const dt = new DataTransfer();
    dt.setData('text/plain', s.toString());
    return !el.dispatchEvent(
      new DragEvent('dragstart', {
        bubbles: true,
        cancelable: true,
        dataTransfer: dt
      })
    );
  });
  expect(prevented).toBeTruthy();
  await expect(button(d, 'Create note from selection')).toBeVisible();
  await d.evaluate(() => window.getSelection().removeAllRanges());
  await d.locator('.nw-canvas').evaluate((el) => {
    const dt = new DataTransfer();
    dt.setData('text/plain', 'Deliberate drop');
    for (const type of ['dragover', 'drop'])
      el.dispatchEvent(
        new DragEvent(type, {
          bubbles: true,
          cancelable: true,
          dataTransfer: dt,
          clientX: 700,
          clientY: 500
        })
      );
  });
  await expect(cards).toHaveCount(3);
  await d.locator('.MuiSnackbar-root button').click();
  await expect(cards).toHaveCount(2);
  console.log('Selection guard, deliberate drop and Undo passed');
  await p.bringToFront();
  await p.locator('#more').click();
  p.once('dialog', (dialog) => dialog.accept('Trips'));
  await button(p, 'Move to board').click();
  await button(p, 'Create board').click();
  await expect(d.locator('.nw')).toContainText('Trips', { timeout: 10000 });
  await expect(cards).toHaveCount(1);
  await expect(cards).toHaveAttribute('data-selected', 'true');
  await p.locator('#query').fill('');
  await expect(p.locator('#filterOptions')).toBeVisible();
  await p.locator('#filterOptions').click();
  await button(p, 'Board · Trips').click();
  await expect(p.locator('.item')).toHaveCount(1);
  await p.locator('#closeSearch').click();
  expect(
    await d.evaluate(async () => {
      const req = indexedDB.open('toolsome-attachments-v1');
      const db = await new Promise(
        (resolve) => (req.onsuccess = () => resolve(req.result))
      );
      const files = db.transaction('private').objectStore('private').getAll();
      const rows = await new Promise(
        (resolve) => (files.onsuccess = () => resolve(files.result))
      );
      return rows
        .flat()
        .find((f) => f.name === 'pack.txt')
        ?.blob.text();
    })
  ).toBe('tent');
  await d.reload();
  await expect(cards).toHaveCount(1);
  await expect(cards).toContainText('Friday');
  await expect(s.locator('#deviceDefault')).toBeVisible();
  await s.locator('[data-section=trash]').click();
  await expect(s.locator('#trashItems')).toContainText('Deliberate drop', {
    timeout: 7000
  });
  await expect(s.locator('#trash')).toBeVisible();
  await s.screenshot({ path: 'build/012-trash.png' });
  await s.locator('#trashItems [aria-label=Restore]').click();
  await d.bringToFront();
  await expect(s.locator('#trashItems')).toContainText('Trash is empty');
  await button(d, 'Board options').click();
  await d.getByRole('menuitem', { name: 'Kanban', exact: true }).click();
  const lanes = d.locator('.nw-columns>section');
  await cards.locator('.nw-grab').dragTo(lanes.nth(1));
  await expect(lanes.nth(1).locator('article')).toHaveCount(1);
  await expect(cards).toHaveCount(1);
  await button(d, 'Board options').click();
  await d.getByRole('menuitem', { name: 'Board', exact: true }).click();
  await expect(cards).toHaveCount(1);
  await p.bringToFront();
  await p.locator('#find').click();
  await p
    .locator('.note-line')
    .filter({ hasText: 'Friday' })
    .locator('.edit')
    .click();
  await p.locator('#paper .palette [data-tone="1"]').click();
  await p.locator('#filterOptions').click();
  await button(p, 'Colour · Mint').click();
  await expect(p.locator('.item')).toHaveCount(1);
  await expect(p.locator('.item')).toContainText('Friday');
  await p.locator('#filterOptions').click();
  await button(p, 'Clear filters').click();
  await expect(p.locator('.item')).toHaveCount(3);
  await p.locator('#closeSearch').click();
  await p.locator('#more').click();
  await button(p, 'Delete note').click();
  await expect(s.locator('.bin-row')).toHaveCount(1);
  await s.locator('.bin-row input[type=checkbox]').check();
  await s.locator('.bin-tools').getByText('Restore', { exact: true }).click();
  await expect(s.locator('.bin-row')).toHaveCount(0);
  await d.bringToFront();
  await expect(cards).toHaveCount(1);
  await s.setViewportSize({ width: 375, height: 760 });
  await s.goto(url + 'sync.html#style');
  await s.screenshot({ path: 'build/012-mobile.png' });
  expect(
    await s.evaluate(() => document.documentElement.scrollWidth <= innerWidth)
  ).toBe(true);
  expect(errors).toEqual([]);
  console.log(
    'Reuse tab, create board, move, focus, remembered board, Trash restore and mobile settings passed'
  );
} finally {
  await ctx.close();
}
