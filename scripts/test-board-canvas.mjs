import { chromium, expect } from '@playwright/test';
import assert from 'node:assert/strict';
const browser = await chromium.launch({ channel: 'chromium' });
const viewport = { width: 1280, height: 810 };
const page = await browser.newPage({ viewport });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.setDefaultTimeout(12000);
const button = (name) => page.getByRole('button', { name, exact: true });
const base = 'http://localhost:' + (process.env.STICKY_TEST_PORT || 8798);
const cards = page.locator('article[data-note-id]');
const add = async (title, text, tone) => {
  await button('New note').click();
  await button(tone + ' note').click();
  await page.getByLabel('Note title', { exact: true }).fill(title);
  await page.getByLabel('Note', { exact: true }).fill(text);
  await button('Save note').click();
  await expect(button('Save note')).toHaveCount(0);
  return cards.filter({ hasText: title });
};
const drag = async (x, y, u, v) => {
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(u, v, { steps: 8 });
  await page.mouse.up();
};
const place = async (card, x, y) => {
  await expect(page.locator('.MuiDialog-root')).toHaveCount(0);
  const handle = card.locator('.nw-grab');
  const a = await handle.boundingBox(),
    b = await card.boundingBox();
  await drag(a.x + 35, a.y + 15, x + a.x + 35 - b.x, y + a.y + 15 - b.y);
};
const snap = async (name) => {
  await page.mouse.move(116, 101);
  await page.screenshot({
    path: 'build/board-' + name + '.png',
    animations: 'disabled'
  });
};
try {
  await page.goto(base + '/extensions/desk?app=1#notes', {
    waitUntil: 'domcontentloaded'
  });
  await button('Open Board').click();
  await expect(page).toHaveURL(/\/board\/inbox#device$/);
  await expect(button('Create first sticky note')).toBeVisible();
  await snap('start');
  await button('My board').click();
  await page.getByRole('menuitem', { name: 'New board' }).click();
  await page.getByLabel('Name', { exact: true }).fill('Weekend hike');
  await button('Save').click();
  await expect(button('Weekend hike')).toBeVisible();
  const a = await add(
    'North Ridge',
    '3 km loop · Easy\nStart at the east gate.\nMeet by the trail map at 8.',
    'Honey'
  );
  await place(a, 144, 140);
  const b = await add(
    'Packing list',
    '[ ] Water bottle\n[ ] Sunscreen\n[ ] Trail mix\n[ ] First aid kit',
    'Mint'
  );
  await place(b, 504, 140);
  const c = await add(
    'Getting there',
    'Catch the 7:15 train.\nThe trailhead is ten minutes from the station.',
    'Sky'
  );
  await place(c, 144, 456);
  const d = await add(
    'Photo stops',
    'Look for the old bridge and the bend in the river.',
    'Rose'
  );
  await place(d, 864, 456);
  for (const [first, last] of [
    [c, a],
    [a, b],
    [b, d]
  ]) {
    await button('Connector (C)').click();
    await first.locator('.nw-grab').click();
    await last.locator('.nw-grab').click();
    await button('Save').click();
  }
  await expect(page.locator('.MuiDialog-root')).toHaveCount(0);
  await drag(112, 110, 810, 401);
  await expect(page.locator('article[data-selected=true]')).toHaveCount(2);
  await button('Group').click();
  await expect(button('Ungroup')).toBeVisible();
  await button('Frame selection').click();
  await button('Style frame').click();
  await page.getByLabel('Frame name', { exact: true }).fill('Before we leave');
  await button('Apply').click();
  await expect(page.locator('.MuiDialog-root')).toHaveCount(0);
  await page.mouse.click(840, 680);
  await button('Minimap').click();
  await snap('hike');
  await expect(page.locator('.nw-lines g')).toHaveCount(3);
  await page.mouse.wheel(0, 100);
  await expect(page.locator('.nw-percent')).not.toHaveText('100%');
  await button('Fit all notes').click();
  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(cards).toHaveCount(4);
  await expect(page.locator('[data-object=frame]')).toContainText(
    'Before we leave'
  );
  await button('Find on board').click();
  await page.getByLabel('Search this board').fill('Sunscreen');
  await page.locator('.bw-search>button').click();
  await expect(b).toHaveAttribute('data-selected', 'true');
  const focus = await b.getAttribute('data-note-id');
  await page.goto(page.url() + '&note=' + focus, {
    waitUntil: 'domcontentloaded'
  });
  await expect(b).toHaveAttribute('data-selected', 'true');
  for (const [width, height] of [
    [390, 780],
    [320, 600],
    [667, 375],
    [1024, 768]
  ]) {
    await page.setViewportSize({ width, height });
    await button('Fit all notes').click();
    const dock = await page.locator('.bw-dock').boundingBox();
    assert(
      dock.x >= 0 &&
        dock.x + dock.width <= width &&
        dock.y >= 0 &&
        dock.y + dock.height <= height
    );
    const controls = await page
      .locator('.bw-float,.nw-zoom')
      .evaluateAll((els) =>
        els.map((el) => el.getBoundingClientRect().toJSON())
      );
    for (const [i, x] of controls.entries())
      for (const y of controls.slice(i + 1))
        assert(
          x.right <= y.left ||
            x.left >= y.right ||
            x.top >= y.bottom ||
            x.bottom <= y.top,
          JSON.stringify([width, x, y])
        );
    if (width === 390) await snap('phone');
  }
  await page.getByRole('link', { name: 'All boards' }).click();
  await expect(page.locator('.dj-tiles')).toContainText('Weekend hike');
  assert.deepEqual(errors, []);
  console.log(
    'Passed Desk navigation, cards, connectors, marquee, group, frame, search, zoom, reload, mobile layout and gallery.'
  );
} catch (err) {
  await snap('failed');
  throw err;
} finally {
  await browser.close();
}
