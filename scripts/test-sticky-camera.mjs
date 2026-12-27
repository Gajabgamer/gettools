import { chromium, expect } from '@playwright/test';
import assert from 'node:assert/strict';
const b = await chromium.launch({ channel: 'chromium' });
const p = await b.newPage({
  viewport: { width: 1160, height: 880 },
  hasTouch: true
});
const button = (name) => p.getByRole('button', { name, exact: true });
const canvas = p.locator('.nw-canvas');
const cards = p.locator('.nw article');
async function add(title) {
  await button('New note').click();
  await p.getByLabel('Note', { exact: true }).fill(title);
  await button('Save note').click();
  await expect(button('Save note')).toHaveCount(0);
  await p.waitForTimeout(200);
}
const matrix = () =>
  p.locator('.nw-canvas .dn-grid').evaluate((el) => {
    const m = new DOMMatrix(getComputedStyle(el).transform);
    return [m.e, m.f, m.a];
  });
p.setDefaultTimeout(7500);
try {
  await p.goto(
    'http://localhost:' +
      (process.env.STICKY_TEST_PORT || 8794) +
      '/extensions/desk?app=1#notes',
    {
      waitUntil: 'domcontentloaded'
    }
  );
  await add('Origin');
  await expect(cards).toHaveCount(1);
  const body = cards.locator('.dn-body');
  await expect(body.locator('.ns-sheet')).toHaveAttribute(
    'data-paper',
    'rules'
  );
  const before = await cards.boundingBox();
  await body.locator('.ns-text').click();
  const inline = cards.locator('.nw-writing textarea');
  await expect(inline).toHaveValue('Origin');
  await inline.fill('Edited on board');
  await cards.getByLabel('Add checklist item').click();
  await inline.pressSequentially('One step');
  await expect(inline).toHaveValue('Edited on board\n[ ] One step');
  await cards.screenshot({ path: 'build/compact-board.png' });
  await canvas.click({ position: { x: 8, y: 8 } });
  await expect(inline).toHaveCount(0);
  await expect(body).toContainText('Edited on board');
  assert.deepEqual(await cards.boundingBox(), before);
  await p.reload();
  await expect(body).toContainText('Edited on board');
  await body.locator('.ns-tick input').check();
  await expect(inline).toHaveCount(0);
  await expect(body.locator('.ns-tick input')).toBeChecked();
  console.log(
    'Inline editing, checklist, click-away, unchanged dimensions and persistence passed'
  );
  const c = await canvas.boundingBox();
  const at = { x: 422, y: 185 };
  const level = async (target) =>
    expect.poll(async () => (await matrix())[2]).toBeCloseTo(target, 4);
  await p.mouse.move(c.x + at.x, c.y + at.y);
  await p.mouse.wheel(0, -100);
  await level(1.2);
  const [x, y, z] = await matrix();
  assert(Math.abs(x + at.x * z - at.x) < 1, 'horizontal anchor');
  assert(Math.abs(y + at.y * z - at.y) < 1, 'vertical anchor');
  await p.mouse.wheel(0, 100);
  await level(1);
  await p.mouse.wheel(0, 100);
  await level(1 / 1.2);
  await p.mouse.wheel(0, -100);
  await level(1);
  const noteBounds = await body.boundingBox();
  await p.mouse.move(noteBounds.x + 25, noteBounds.y + 25);
  await p.mouse.wheel(0, -100);
  await level(1.2);
  await p.mouse.wheel(0, 100);
  await level(1);
  console.log(
    'Vertical wheel zoom in and out around the pointer passed on the board and a short note.'
  );
  const drag = async (x, y, dx, dy, button = 'left') => {
    await p.mouse.move(c.x + x, c.y + y);
    await p.mouse.down({ button });
    await p.mouse.move(c.x + x + dx, c.y + y + dy, { steps: 9 });
    await p.mouse.up({ button });
    await p.waitForTimeout(90);
  };
  await drag(335, 90, 230, 135);
  const m = await matrix();
  assert(m[0] > 220 && m[1] > 120, JSON.stringify(m));
  await drag(385, 185, 220, 125, 'middle');
  await p.mouse.move(c.x + 325, c.y + 165);
  await p.mouse.wheel(-60000, -61000);
  await p.waitForTimeout(400);
  const distant = await matrix();
  assert(distant[0] > 60000 && distant[1] > 61000, JSON.stringify(distant));
  await add('Far northwest');
  await expect(cards).toHaveCount(2);
  await expect(cards.filter({ hasText: 'Far northwest' })).toBeInViewport();
  await p.reload({ waitUntil: 'domcontentloaded' });
  await expect(cards).toHaveCount(2);
  assert.deepEqual(await matrix(), distant);
  const cdp = await p.context().newCDPSession(p);
  for (const [type, dx] of [
    ['touchStart', 0],
    ['touchMove', 30],
    ['touchMove', 60],
    ['touchEnd', 0]
  ]) {
    await cdp.send('Input.dispatchTouchEvent', {
      type,
      touchPoints:
        type === 'touchEnd'
          ? []
          : [
              { x: c.x + 360 - dx, y: c.y + 400, id: 1 },
              { x: c.x + 500 + dx, y: c.y + 400, id: 2 }
            ]
    });
    await p.waitForTimeout(120);
  }
  assert((await matrix())[2] > 1.4, 'pinch');
  await button('Fit all notes').click();
  await p.waitForTimeout(200);
  await expect(cards.first()).toBeInViewport();
  await expect(cards.last()).toBeInViewport();
  +(await p.locator('.nw-percent').click());
  await level(1);
  await add('Scroll inside this note\n' + 'More text\n'.repeat(30));
  const longBody = cards
    .filter({ hasText: 'Scroll inside this note' })
    .locator('.dn-body');
  await longBody.hover();
  await p.mouse.wheel(0, 100);
  await expect
    .poll(() => longBody.evaluate((el) => el.scrollTop))
    .toBeGreaterThan(0);
  await level(1);
  console.log('Long notes scroll without zooming the board.');
  console.log(
    'Passed unbounded drag, middle button, two-axis trackpad pan, negative coordinates beyond 50k, camera reload, touch pinch and fit.'
  );
} catch (e) {
  console.log(await matrix());
  await p.screenshot({ path: 'build/camera-debug.png' });
  throw e;
} finally {
  await b.close();
}
