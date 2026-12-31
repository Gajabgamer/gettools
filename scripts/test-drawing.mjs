import JSZip from 'jszip';
import { readFileSync } from 'node:fs';
import { chromium, expect } from '@playwright/test';
const browser = await chromium.launch({ channel: 'chromium' });
const p = await browser.newPage({
  viewport: { width: 1152, height: 760 },
  hasTouch: true
});
const base = 'http://localhost:' + (process.env.STICKY_TEST_PORT || 8799);
const ink = p.locator('.ink-shape');
const button = (name) => p.getByRole('button', { name, exact: true });
const errors = [];
p.on('pageerror', (e) => errors.push(e.message));
p.setDefaultTimeout(5500);
try {
  for (const route of [
    '/desk',
    '/online-whiteboard',
    '/desk/app',
    '/board',
    '/board/inbox',
    '/board/share',
    '/boards'
  ]) {
    const r = await p.request.get(base + route);
    expect(r.status(), route).toBe(200);
    const body = await r.text(),
      priv = route != '/desk' && route != '/online-whiteboard';
    expect(body.includes('content="noindex'), route).toBe(priv);
    if (priv) expect(r.headers()['cache-control']).toContain('no-store');
  }
  console.log('Public indexing and private app headers passed');
  await p.goto(base + '/board#device', { waitUntil: 'domcontentloaded' });
  await button('Draw (P)').click();
  const cdp = await p.context().newCDPSession(p);
  const touch = (type, ...touchPoints) =>
    cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
  await touch('touchStart', { x: 500, y: 300 });
  await touch('touchMove', { x: 620, y: 300 });
  await touch('touchEnd');
  await expect(ink).toHaveCount(1);
  await touch('touchStart', { x: 420, y: 300 }, { x: 605, y: 300 });
  await touch('touchMove', { x: 400, y: 300 }, { x: 645, y: 300 });
  await touch('touchEnd');
  await expect(ink).toHaveCount(1);
  console.log('Touch and pinch passed');
  const pen = (type, x, force) =>
    cdp.send('Input.dispatchMouseEvent', {
      type,
      x,
      y: 265,
      button: 'left',
      buttons: type === 'mouseReleased' ? 0 : 1,
      force,
      pointerType: 'pen'
    });
  await pen('mousePressed', 510, 0.2);
  await pen('mouseMoved', 570, 0.4);
  await pen('mouseMoved', 650, 0.8);
  await pen('mouseReleased', 680, 0);
  await expect(ink).toHaveCount(2);
  expect(await ink.last().locator('path').count()).toBeGreaterThan(1);
  await button('Close drawing tools').click();
  const b = await ink.last().boundingBox();
  const stroke = ink.last();
  await expect(stroke).toHaveCSS('box-shadow', 'none');
  await expect(stroke).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  await expect(stroke).toHaveCSS('outline-style', 'none');
  await p.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  await expect(p.locator('.ink-shape:hover')).toHaveCSS('box-shadow', 'none');
  await p.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
  await expect(stroke).toHaveCSS('outline-style', 'solid');
  await expect(stroke).toHaveCSS('box-shadow', 'none');
  console.log('Transparent strokes, hover and selection outline passed');
  await button('Edit drawing').click();
  await p.getByTitle('Rotate', { exact: true }).click();
  await expect
    .poll(async () => (await ink.last().boundingBox()).height)
    .toBeGreaterThan(115);
  await p.getByTitle('Duplicate', { exact: true }).click();
  await expect(ink).toHaveCount(3);
  await p.keyboard.press('Escape');
  await p.keyboard.press('e');
  await button('Whole stroke').click();
  const k = await ink.last().boundingBox();
  await p.mouse.click(k.x + k.width / 2, k.y + 14);
  await expect(ink).toHaveCount(2);
  await p.keyboard.press('Control+z');
  await expect(ink).toHaveCount(3);
  console.log(
    'Pen pressure, selection, rotation, duplication, whole stroke eraser and undo passed'
  );
  await p.keyboard.press('v');
  const menu = async (name) => {
    await button('Board options').click();
    await p.getByRole('menuitem', { name, exact: true }).click();
  };
  await menu('Download board as PNG');
  await expect(p.getByAltText('PNG preview')).toBeVisible();
  const [png] = await Promise.all([
    p.waitForEvent('download', { timeout: 7000 }),
    button('Download PNG').click()
  ]);
  expect(
    readFileSync(await png.path())
      .subarray(1, 4)
      .toString()
  ).toBe('PNG');
  await menu('Save board archive');
  const [zip] = await Promise.all([
    p.waitForEvent('download', { timeout: 7000 }),
    button('Download ZIP').click()
  ]);
  const file = await JSZip.loadAsync(readFileSync(await zip.path()));
  const data = JSON.parse(await file.file('board.json').async('string'));
  expect(Object.values(data.nodes).filter((r) => r.ink)).toHaveLength(3);
  const url = p.url();
  await menu('Restore board archive');
  await p
    .getByLabel('Board archive', { exact: true })
    .setInputFiles({
      name: 'Notes.board.zip',
      mimeType: 'application/zip',
      buffer: readFileSync(await zip.path())
    });
  await button('Restore copy').click();
  await expect(p).not.toHaveURL(url);
  await expect(ink).toHaveCount(3);
  console.log('PNG, archive, restore to a new board passed');
  expect(errors).toEqual([]);
} catch (e) {
  console.log(errors);
  await p.screenshot({ path: 'build/ws-draw-fail.png' });
  throw e;
} finally {
  await browser.close();
}
