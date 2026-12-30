import { chromium, expect } from '@playwright/test';
import assert from 'node:assert/strict';
const browser = await chromium.launch({ channel: 'chromium' });
const p = await browser.newPage({ viewport: { width: 1200, height: 780 } });
const base = 'http://localhost:' + (process.env.STICKY_TEST_PORT || 8799);
p.setDefaultTimeout(9000);
const button = (name) => p.getByRole('button', { name, exact: true });
const errors = [];
p.on('pageerror', (e) => errors.push(e.message));
const drag = async (x, y, a, b) => {
  await p.mouse.move(x, y);
  await p.mouse.down();
  await p.mouse.move(a, b, { steps: 10 });
  await p.mouse.up();
};
const snap = async (name) =>
  p.screenshot({ path: 'build/dj-' + name + '.png', animations: 'disabled' });
try {
  await p.goto(base + '/board#device', { waitUntil: 'domcontentloaded' });
  await button('Frame (F)').click();
  await drag(114, 160, 512, 450);
  await button('Style frame').click();
  await p.getByLabel('Frame name', { exact: true }).fill('Reference');
  await snap('style');
  await button('Apply').click();
  await p.locator('[data-object=frame] .bw-label').dblclick();
  await p.getByLabel('Rename frame').fill('Ideas');
  await p.keyboard.press('Enter');
  await expect(p.locator('[data-object=frame]')).toContainText('Ideas');
  await button('Text (T)').click();
  await p.getByLabel('Text', { exact: true }).fill('hello');
  await button('Apply').click();
  const text = p.locator('[data-object=text]'),
    toolbar = p.getByRole('toolbar', { name: 'Selection actions' });
  for (const [x, y] of [
    [944, 535],
    [92, 103],
    [920, 100],
    [100, 615]
  ]) {
    const box = await text.boundingBox();
    await drag(
      box.x + box.width / 2,
      box.y + box.height / 2,
      x + box.width / 2,
      y + box.height / 2
    );
    await expect(toolbar).toBeVisible();
    const t = await toolbar.boundingBox(),
      b = await text.boundingBox();
    assert(
      t.x >= 11 && t.x + t.width <= 1189 && t.y >= 11 && t.y + t.height <= 769,
      JSON.stringify(t)
    );
    assert(
      t.y + t.height <= b.y - 8 ||
        t.y >= b.y + b.height + 8 ||
        t.x + t.width <= b.x - 8 ||
        t.x >= b.x + b.width + 8,
      JSON.stringify({ t, b })
    );
    if (y === 535) {
      assert(t.x > 880);
      await snap('anchor');
    }
  }
  await p.mouse.click(730, 530);
  await expect(toolbar).toHaveCount(0);
  await button('Share').click();
  await snap('share');
  await p.keyboard.press('Escape');
  await p
    .locator('.bw-dock input[type=file]')
    .setInputFiles('public/images/desk/app-192.png');
  const img = p.locator('.dj-media img');
  await expect(img).toBeVisible();
  await button('Crop image').click();
  await p.getByLabel('Left', { exact: true }).fill('12');
  await button('Apply').click();
  await expect(img).toHaveCSS('position', 'absolute');
  await p.mouse.move(730, 530);
  await p.mouse.wheel(0, 100);
  await p.mouse.wheel(0, 100);
  await expect(p.locator('.nw-percent')).not.toHaveText('100%');
  await button('Undo board zoom').click();
  await expect(p.locator('.nw-percent')).toHaveText('100%');
  await p.keyboard.press('Control+z');
  await expect(img).toHaveJSProperty('width', 192);
  await p.keyboard.press('Control+Shift+z');
  await p.mouse.click(751, 571);
  await p.evaluate(() => {
    const d = new DataTransfer();
    d.setData('text/plain', 'https://example.org/guide');
    document.dispatchEvent(
      new ClipboardEvent('paste', {
        clipboardData: d,
        bubbles: true,
        cancelable: true
      })
    );
  });
  await expect(p.locator('article.dj-media')).toHaveCount(2);
  await expect(p.locator('.nl-card')).toContainText('example.org');
  await snap('media');
  await p.reload({ waitUntil: 'domcontentloaded' });
  await expect(img).toBeVisible();
  await expect(p.locator('article[data-note-id]')).toHaveCount(0);
  assert.deepEqual(errors, []);
  console.log(
    'Passed frame style and inline rename, four-corner anchoring, dismissal, media, crop, zoom burst undo, redo, bookmark and reload'
  );
} catch (e) {
  console.log(errors);
  await snap('objects-failed');
  throw e;
} finally {
  await browser.close();
}
