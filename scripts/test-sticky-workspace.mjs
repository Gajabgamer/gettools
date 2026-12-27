import { chromium, expect } from '@playwright/test';
import assert from 'node:assert/strict';
const browser = await chromium.launch({ channel: 'chromium' });
const p = await browser.newPage({ viewport: { width: 1120, height: 860 } });
p.setDefaultTimeout(6500);
const btn = (name, root = p) => root.getByRole('button', { name, exact: true });
const errors = [];
p.on('pageerror', (err) => errors.push(err.message));
const cards = p.locator('.nw article');
const card = (t) => cards.filter({ hasText: t });
const add = async (title, text) => {
  await btn('New note').click();
  await p.getByLabel('Note title', { exact: true }).fill(title);
  if (text) await p.getByLabel('Note', { exact: true }).fill(text);
};
const save = async () => {
  await btn('Save note').click();
  await expect(btn('Save note')).toHaveCount(0);
};
const snap = async (name) => {
  await p.waitForTimeout(400);
  await p.screenshot({ path: 'build/sticky-' + name + '.png' });
};
try {
  await p.goto('http://localhost:8794/extensions/desk?app=1#notes', {
    waitUntil: 'domcontentloaded'
  });
  await add('Keyboard shortcuts');
  const data = await p.evaluate(() => {
    const c = document.createElement('canvas');
    c.width = 840;
    c.height = 448;
    const g = c.getContext('2d');
    g.fillStyle = '#1d2540';
    g.fillRect(0, 0, c.width, c.height);
    g.fillStyle = '#acc7ff';
    g.font = 'bold 27px Arial';
    g.fillText('CHROME    /    QUICK REFERENCE', 44, 62);
    [
      'New tab',
      'Find in page',
      'Reopen closed tab',
      'Address bar',
      'Bookmark page'
    ].forEach((t, i) => {
      let y = 122 + 68 * i;
      g.font = '32px Arial';
      g.fillStyle = '#fff';
      g.fillText(t, 44, y);
      g.fillStyle = '#b8e8dd';
      g.font = 'bold 31px Consolas';
      g.fillText('Ctrl + ' + ['T', 'F', 'Shift + T', 'L', 'D'][i], 506, y);
    });
    return c.toDataURL().split(',')[1];
  });
  await p.locator('.nf input[type=file]').setInputFiles({
    name: 'Shortcuts.png',
    mimeType: 'image/png',
    buffer: Buffer.from(data, 'base64')
  });
  const img = p.locator('.nf .ns-view img');
  await expect(img).toBeVisible();
  assert((await img.boundingBox()).width > 300);
  await snap('reference');
  await img.dblclick();
  await expect(p.locator('.ns-expanded')).toBeVisible();
  await btn('Actual size', p.locator('.ns-expanded')).click();
  assert.equal((await p.locator('.ns-expanded img').boundingBox()).width, 840);
  await p.keyboard.press('Escape');
  await expect(img).toBeVisible();
  await save();
  await expect(card('Keyboard shortcuts').locator('img')).toBeVisible();
  await add(
    'Launch checklist',
    '[ ] Test shortcuts\n[ ] Capture a walkthrough\n[x] Prepare the guide'
  );
  await btn('Mint').click();
  await save();
  await expect(cards).toHaveCount(2);
  await card('Launch checklist')
    .locator('input[type=checkbox]')
    .first()
    .check();
  await expect(
    card('Launch checklist').locator('input[type=checkbox]').first()
  ).toBeChecked();
  await btn('Board').click();
  const grip = card('Launch checklist').locator('.nw-grab');
  const xy = await grip.boundingBox();
  await p.mouse.move(xy.x + 22, xy.y + 12);
  await p.mouse.down();
  await p.mouse.move(xy.x + 110, xy.y + 94, { steps: 8 });
  await p.mouse.up();
  await expect
    .poll(async () => (await grip.boundingBox()).y)
    .toBeGreaterThan(xy.y + 55);
  await btn('Undo layout').click();
  await expect.poll(async () => (await grip.boundingBox()).y).toBe(xy.y);
  await btn('Redo layout').click();
  await btn('Connect notes', card('Keyboard shortcuts')).click();
  await grip.click();
  await p.getByLabel('Label', { exact: true }).fill('Use');
  await btn('Save').click();
  await snap('board');
  await p.reload({ waitUntil: 'domcontentloaded' });
  await expect(cards).toHaveCount(2);
  await expect(
    card('Launch checklist').locator('input[type=checkbox]').first()
  ).toBeChecked();
  await expect(p.getByText('Use', { exact: true })).toBeVisible();
  await btn('Kanban').click();
  await btn('Board options').click();
  await p.getByText('Add column', { exact: true }).click();
  await p.getByLabel('Name', { exact: true }).fill('Review');
  await btn('Save').click();
  await expect(p.getByText('Review', { exact: true })).toBeVisible();
  await snap('kanban');
  await p.locator('.nw-name').click();
  await p.getByText('New board', { exact: true }).click();
  await p.getByLabel('Name', { exact: true }).fill('Research');
  await btn('Save').click();
  await expect(cards).toHaveCount(0);
  await p.locator('.nw-name').click();
  await p.getByText('My board', { exact: true }).click();
  await expect(cards).toHaveCount(2);
  await btn('Card options', card('Launch checklist')).click();
  p.once('dialog', (d) => d.accept());
  await p.getByText('Send to To-Do', { exact: true }).click();
  await expect(p.locator('.td-task')).toHaveCount(1);
  await expect(p.locator('.td-task')).toContainText('Capture a walkthrough');
  await p.evaluate(() => (location.hash = 'notes'));
  await btn('Card options', card('Launch checklist')).click();
  await p.getByText('Start focus timer', { exact: true }).click();
  await expect(p.locator('.tm-primary')).toContainText(/Pause/i);
  console.log('Passed checklist to To-Do and note to Timer');
  assert.deepEqual(errors, []);
  console.log(
    'Passed inline reference, zoom, checklist persistence, drag, undo, redo, connections, Kanban and board switching'
  );
} catch (e) {
  await snap('workspace-error');
  console.log(
    errors,
    p.url(),
    (await p.locator('body').innerText()).slice(-640)
  );
  throw e;
} finally {
  await browser.close();
}
