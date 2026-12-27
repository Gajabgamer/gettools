import path from 'node:path';
import { chromium, expect } from '@playwright/test';

const dir = path.resolve(process.argv[2] || 'build/toolsome-sticky-notes');
const ctx = await chromium.launchPersistentContext('', {
  headless: true,
  channel: 'chromium',
  args: ['--disable-extensions-except=' + dir, '--load-extension=' + dir]
});
ctx.setDefaultTimeout(9000);
const errors = [];
const p = ctx.pages()[0];
ctx.on('page', (w) => w.on('pageerror', (err) => errors.push(err.message)));
const names = ['Honey', 'Mint', 'Sky', 'Rose', 'Lilac', 'Peach'];
const pairs = [
  ['#ffd160', '#fff0b5'],
  ['#78d7a4', '#d5f5df'],
  ['#89bffd', '#daecff'],
  ['#fa9fb1', '#ffe0e6'],
  ['#b69aef', '#e8e1ff'],
  ['#ffa863', '#ffe0be']
];
async function color(locator) {
  return locator.evaluate((el) => {
    const ctx = document.createElement('canvas').getContext('2d');
    ctx.fillStyle = getComputedStyle(el).backgroundColor;
    ctx.fillRect(0, 0, 1, 1);
    return (
      '#' +
      Array.from(ctx.getImageData(0, 0, 1, 1).data)
        .slice(0, 3)
        .map((v) => v.toString(16).padStart(2, '0'))
        .join('')
    );
  });
}
async function check(parent, header, index) {
  await expect
    .poll(async () => [
      await color(parent.locator(header)),
      await color(parent)
    ])
    .toEqual(pairs[index]);
}
const btn = (page, name) => page.getByRole('button', { name, exact: true });
const shot = (obj, name) =>
  obj.screenshot({ path: 'build/tone-' + name + '.png' });
try {
  await p.goto(
    'chrome-extension://nbmaahjadljjfedhbpgjkonehinpgppj/popup.html'
  );
  await expect(p.locator('#new')).toBeEnabled();
  await p.locator('#title').fill('Trail map');
  await p.locator('#editor').fill('Save the map before we lose signal.');
  await p.locator('#title').press('Enter');
  await p.locator('#editor').blur();
  await p.setViewportSize({ width: 380, height: 560 });
  for (let i = 0; i < names.length; i++) {
    await btn(p, names[i]).click();
    await check(p.locator('#paper'), ':scope > .row:first-child', i);
  }
  await btn(p, 'Honey').click();
  await shot(p.locator('#paper'), 'toolbar');
  const opening = ctx.waitForEvent('page');
  await p.locator('#more').click();
  await p.getByText('Open in regular window', { exact: true }).click();
  const f = await opening;
  await f.setViewportSize({ width: 320, height: 211 });
  await expect(f.locator('#paper.reader .ns-text')).toBeVisible();
  await check(f.locator('#paper'), ':scope > .row:first-child', 0);
  await shot(f, 'trail');
  await f.setViewportSize({ width: 360, height: 510 });
  await f.emulateMedia({ colorScheme: 'dark' });
  await btn(f, 'Note settings').click();
  for (let i = 0; i < names.length; i++) {
    await f.locator('#ns-config').getByLabel(names[i]).click();
    expect(await color(f.locator('.sample-head'))).toBe(pairs[i][0]);
    expect(await color(f.locator('.sample'))).toBe(pairs[i][1]);
  }
  await shot(f, 'dark-settings');
  console.log('All six popup colors, floating Honey, and dark settings passed');
  if (process.env.DESK_TEST) {
    const web = await ctx.newPage();
    await web.setViewportSize({ width: 390, height: 800 });
    await web.goto('http://localhost:8794/extensions/sticky-notes', {
      waitUntil: 'domcontentloaded'
    });
    const demo = web.locator('.demo-paper');
    await expect(demo).toBeVisible();
    await shot(web.locator('.note-demo'), 'demo');
    for (let i = 0; i < names.length; i++) {
      await btn(demo, names[i]).click();
      await check(demo, ':scope > div', i);
    }
    expect(
      await demo.evaluate((el) => el.scrollWidth - el.clientWidth)
    ).toBeLessThanOrEqual(1);
    await web.setViewportSize({ width: 1120, height: 830 });
    await web.goto('http://localhost:8794/extensions/desk?app=1#notes', {
      waitUntil: 'domcontentloaded'
    });
    await btn(web, 'New note').click();
    await web
      .getByLabel('Note', { exact: true })
      .fill('Save the map before we lose signal.');
    await web.getByLabel('Note title', { exact: true }).fill('Trail map');
    const full = web.locator('.nw-paper');
    for (let i = 0; i < names.length; i++) {
      await btn(full, names[i]).click();
      await check(full, '.MuiDialogTitle-root', i);
    }
    await btn(full, 'Honey').click();
    await shot(full, 'desk-editor');
    await btn(web, 'Save note').click();
    const card = web.locator('.nw article').first();
    await expect(card).toBeVisible();
    await check(card, '.nw-head', 0);
    expect(
      await card.locator('.nw-head').evaluate((h) => h.offsetHeight)
    ).toBeLessThanOrEqual(46);
    expect(
      await card.locator('.ns-sheet').evaluate((s) => s.offsetHeight)
    ).toBeGreaterThan(110);
    await shot(card, 'desk');
    console.log(
      'All six mobile demo and Desk editor pairs, saved Honey card and mobile widths passed'
    );
  }
  expect(errors).toEqual([]);
} finally {
  await ctx.close();
}
