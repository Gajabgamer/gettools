import { chromium, expect } from '@playwright/test';
const b = await chromium.launch({ channel: 'chromium' }),
  p = await b.newPage({ viewport: { width: 1230, height: 812 } });
p.setDefaultTimeout(6600);
const btn = (name, root = p) => root.getByRole('button', { name, exact: true });
try {
  await p.goto(
    'http://localhost:' +
      (process.env.STICKY_TEST_PORT || 8799) +
      '/board#device',
    { waitUntil: 'domcontentloaded' }
  );
  await btn('Create first sticky note').click();
  await p.getByLabel('Note title', { exact: true }).fill('Image reference');
  await p
    .locator('.nf input[type=file]')
    .setInputFiles('public/images/desk/app-512.png');
  await p.waitForTimeout(420);
  await btn('Save note').click();
  const card = p.locator('article[data-note-id]'),
    img = card.locator('.ns-view img');
  await expect(img).toBeVisible();
  await p.locator('.MuiDialog-root').waitFor({ state: 'detached' });
  const rect = await card.boundingBox(),
    a = await card.locator('.nw-grab').boundingBox();
  await p.mouse.move(a.x + 18, a.y + 18);
  await p.mouse.down();
  await p.mouse.move(a.x + 150, a.y + 30, { steps: 7 });
  await p.mouse.up();
  await expect(btn('Undo move')).toBeVisible();
  const w = await img.evaluate((i) => i.width);
  await img.hover();
  await btn('Zoom in', card).click();
  await expect.poll(() => img.evaluate((i) => i.width)).toBeGreaterThan(w);
  await btn('Zoom in', p.locator('.nw-zoom')).click();
  await btn('Undo board zoom').click();
  await btn('Undo image zoom').click();
  await expect.poll(() => img.evaluate((i) => i.width)).toBe(w);
  await btn('Undo move').click();
  await expect
    .poll(async () => Math.round((await card.boundingBox()).x))
    .toBe(Math.round(rect.x));
  await btn('Redo move').click();
  await btn('Redo image zoom').click();
  await btn('Redo board zoom').click();
  await expect.poll(() => img.evaluate((i) => i.width)).toBeGreaterThan(w);
  await btn('Card options').click();
  await p.getByText('Place attachment on board', { exact: true }).click();
  await btn('app-512.png').click();
  await expect(p.locator('.dj-media img')).toBeVisible();
  await expect(img).toBeVisible();
  console.log(
    'Move, image zoom and board zoom undo and redo in order. Placing the attachment preserves the original.'
  );
} finally {
  await b.close();
}
