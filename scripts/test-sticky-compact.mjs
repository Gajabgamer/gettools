import { chromium, expect } from '@playwright/test';
import path from 'node:path';
const dir = path.resolve(process.argv[2] || 'build/toolsome-sticky-notes');
const ctx = await chromium.launchPersistentContext('', {
  headless: true,
  channel: 'chromium',
  viewport: null,
  args: ['--disable-extensions-except=' + dir, '--load-extension=' + dir]
});
ctx.setDefaultTimeout(6500);
const p = ctx.pages()[0];
const error = [];
ctx.on('page', (w) => w.on('pageerror', (e) => error.push(e.message)));
try {
  await p.goto(
    'chrome-extension://nbmaahjadljjfedhbpgjkonehinpgppj/popup.html'
  );
  await expect(p.locator('#new')).toBeEnabled();
  const home = p.getByRole('link', { name: 'Toolso.me', exact: true });
  const gap = await home.evaluate((link) => {
    const prefix = document.createRange();
    prefix.selectNodeContents(link.firstChild);
    return (
      link.querySelector('span').getBoundingClientRect().left -
      prefix.getBoundingClientRect().right
    );
  });
  expect(Math.abs(gap)).toBeLessThan(1);
  await expect(home).toHaveAttribute('href', 'https://toolso.me/');
  await p.locator('header').screenshot({ path: 'build/sticky-wordmark.png' });
  const stubHome = (route) =>
    route.fulfill({ contentType: 'text/html', body: 'Toolso.me' });
  await ctx.route('https://toolso.me/', stubHome);
  const newTab = ctx.waitForEvent('page');
  await home.click();
  const site = await newTab;
  await expect(site).toHaveURL('https://toolso.me/');
  await site.close();
  await ctx.unroute('https://toolso.me/', stubHome);
  await p.bringToFront();
  await expect(p).toHaveURL(/\/popup\.html$/);
  await p.locator('#title').fill('Field notes');
  await p
    .locator('#editor')
    .fill('North trail\n[ ] Pack binoculars\n[x] Check the map');
  const opening = ctx.waitForEvent('page');
  await p.locator('#more').click();
  await p.getByText('Open in regular window', { exact: true }).click();
  const f = await opening;
  const el = (q) => f.locator(q),
    btn = (name) => f.getByRole('button', { name, exact: true });
  const bounds = () =>
    f.evaluate(async () => {
      const { width, height } = await chrome.windows.getCurrent();
      return [width, height];
    });
  const snap = async (name) => {
    await f.waitForTimeout(260);
    await f.screenshot({ path: 'build/compact-' + name + '.png' });
  };
  const read = () => expect(el('#paper.reader')).toBeVisible();
  const write = () => expect(el('#paper.writing #editor')).toBeVisible();
  await expect(el('.ns-tick input').first()).toBeVisible();
  const size = await bounds();
  await expect(el('.ns-sheet')).toHaveAttribute('data-paper', 'rules');
  await expect(el('.ns-sheet')).toHaveCSS(
    'background-image',
    /repeating-linear-gradient/
  );
  await snap('read');
  await el('.ns-tick input').first().check();
  await read();
  await el('.ns-text [data-at]')
    .first()
    .click({ position: { x: 11, y: 9 } });
  await write();
  const caret = await el('#editor').evaluate((e) => e.selectionStart);
  expect(caret).toBeLessThan(11);
  await expect.poll(bounds).toEqual([size[0], size[1] + 54]);
  const position = () =>
    f.evaluate(async () => (await chrome.windows.getCurrent()).left);
  const left = await position();
  const grip = el('#moveWindow');
  await expect(grip).toBeVisible();
  const gripBox = await grip.boundingBox();
  const dx = left > 80 ? -46 : 46;
  await f.mouse.move(gripBox.x + 14, gripBox.y + 14);
  await f.mouse.down();
  await f.mouse.move(gripBox.x + 14 + dx, gripBox.y + 14);
  await f.mouse.up();
  await expect.poll(position).not.toBe(left);
  const movedLeft = await position();
  expect(await el('#editor').evaluate((t) => t.selectionStart)).toBe(caret);
  await el('#editor').fill(
    'North trail\n[ ] Pack binoculars\n[x] Check the map\nMeet at sunrise'
  );
  await snap('write');
  await p.bringToFront();
  // Headless Chromium can keep every window focused. Deliver the same focus loss to the editor in that case.
  if (await f.evaluate(() => document.hasFocus())) {
    console.log('Simulating window blur in headless mode');
    await f.evaluate(() => {
      document.hasFocus = () => false;
      window.dispatchEvent(new Event('blur'));
    });
  }
  await read();
  await f.evaluate(() => {
    delete document.hasFocus;
  });
  await expect.poll(bounds).toEqual(size);
  expect(await position()).toBe(movedLeft);
  await f.bringToFront();
  await expect(el('.ns-text')).toContainText('Meet at sunrise');
  console.log(
    'Click to write, caret, checklist, blur, autosave and size restoration passed',
    size
  );
  await el('.ns-text [data-at]').first().click();
  await write();
  await f.evaluate(() => {
    const send = chrome.runtime.sendMessage;
    window.restoreWrites = () => (chrome.runtime.sendMessage = send);
    chrome.runtime.sendMessage = function (m, ...args) {
      if (m.type === 'patch' && m.patch?.text !== undefined) {
        window.failureTest = true;
        return Promise.resolve({ ok: false, error: 'Storage unavailable' });
      }
      return send.call(chrome.runtime, m, ...args);
    };
  });
  await el('#editor').fill('North trail\nMeet at sunrise');
  expect(await f.evaluate(() => window.failureTest)).toBe(true);
  await el('#editor').press('Escape');
  await expect(el('#retry-edit')).toBeVisible();
  await write();
  await f.evaluate(() => window.restoreWrites());
  await el('#retry-edit').click();
  await read();
  await expect(el('.ns-text')).toContainText('Meet at sunrise');
  console.log('Simulated local failure retained the draft and retry succeeded');
  await btn('Note settings').click();
  await expect
    .poll(bounds)
    .toEqual([Math.max(420, size[0]), Math.max(500, size[1])]);
  await expect(btn('Ruled')).toHaveAttribute('aria-pressed', 'true');
  await snap('ruled');
  await btn('Boring').click();
  await expect(el('.sample')).toHaveCSS('background-image', 'none');
  await btn('Save').click();
  await read();
  await expect(el('.ns-sheet')).toHaveCSS('background-image', 'none');
  await btn('Note settings').click();
  await expect(btn('Boring')).toHaveAttribute('aria-pressed', 'true');
  await btn('Ruled').click();
  await el('#ns-config').getByLabel('Mint').click();
  await btn('Grid').click();
  await f.getByLabel('Opacity', { exact: true }).fill('75');
  await el('#ns-config').evaluate((e) => (e.scrollTop = 0));
  await snap('appearance');
  await el('#ns-config')
    .getByLabel('Opacity', { exact: true })
    .scrollIntoViewIfNeeded();
  await btn('About Opacity').click();
  await expect(el('[role=tooltip]:visible')).toContainText('paper');
  await f.keyboard.press('Escape');
  await f.getByLabel('Use as default for new notes', { exact: true }).check();
  await btn('Behavior').click();
  await el('#ns-config').getByLabel('Pin note', { exact: true }).check();
  await btn('Accessibility').click();
  await f.getByLabel('High-contrast focus').check();
  await f.getByLabel('Reduce motion').check();
  await f.getByLabel('Larger controls').check();
  await el('[aria-label^="Change Edit"]').click();
  await f.keyboard.press('Alt+Shift+P');
  await expect(el('.key-status')).toContainText('Already used');
  await f.keyboard.press('Alt+Shift+J');
  await snap('keys');
  await el('[aria-label^="Clear Pin"]').click();
  await el('[aria-label^="Change Pin"]').click();
  await f.keyboard.press('Control+Alt+M');
  await btn('Save').click();
  await read();
  await expect.poll(bounds).toEqual(size);
  await expect(el('html')).toHaveClass(/access-focus/);
  const storage = await f.evaluate(() =>
    chrome.storage.local.get(['noteDefaults', 'stickyAccess'])
  );
  expect(storage.noteDefaults).toEqual({
    font: 'clean',
    size: 'regular',
    design: { align: 'left', alpha: 0.75, paper: 'grid' },
    tone: 1
  });
  expect(storage.stickyAccess.keys.edit).toBe('Alt+Shift+J');
  expect(storage.stickyAccess.keys.pin).toBe('Ctrl+Alt+M');
  await f.reload();
  await expect(el('.ns-text')).toContainText('Meet at sunrise');
  await f.keyboard.press('Alt+Shift+E');
  await read();
  await f.keyboard.press('Alt+Shift+J');
  await write();
  await f.keyboard.press('Alt+Shift+C');
  await expect(el('#editor')).toHaveValue(/\[ \] $/);
  await f.keyboard.press('Alt+Shift+J');
  await read();
  await btn('Note settings').click();
  await expect(btn('Accessibility')).toHaveAttribute('aria-pressed', 'true');
  await f.setViewportSize({ width: 360, height: 500 });
  await f.emulateMedia({ colorScheme: 'dark' });
  await snap('dark');
  for (const tab of ['Accessibility', 'Appearance', 'Placement', 'Behavior']) {
    await btn(tab).click();
    expect(
      await el('#ns-tabs').evaluate((e) => e.scrollWidth - e.clientWidth)
    ).toBeLessThanOrEqual(1);
    expect(
      await el('#ns-config').evaluate((e) => e.scrollWidth - e.clientWidth)
    ).toBeLessThanOrEqual(1);
  }
  await btn('Cancel').click();
  await p.bringToFront();
  await p.reload();
  await p.locator('#new').click();
  await p.locator('#editor').fill('Second note');
  await expect
    .poll(() =>
      p.evaluate(async () =>
        Object.values(await chrome.storage.local.get(null)).find(
          (n) => n?.text === 'Second note'
        )
      )
    )
    .toMatchObject({
      tone: 1,
      design: { alpha: 0.75, paper: 'grid' },
      pinned: false
    });
  console.log(
    'Appearance defaults, reminder isolation, persisted accessibility, duplicate checks, custom shortcut and 360px layout passed'
  );
  await f.bringToFront();
  await btn('Note settings').click();
  await btn('Appearance').click();
  await btn('Reset defaults').click();
  await expect(btn('Ruled')).toHaveAttribute('aria-pressed', 'true');
  await btn('Cancel').click();
  await read();
  await expect(f.locator('#paper')).toHaveAttribute('data-tone', '1');
  const kept = await f.evaluate(() => chrome.storage.local.get('noteDefaults'));
  expect(kept.noteDefaults.tone).toBe(1);
  await btn('Note settings').click();
  await btn('Accessibility').click();
  await btn('Reset shortcuts').click();
  await btn('Appearance').click();
  await btn('Reset defaults').click();
  await expect(f.locator('#ns-config .reset-message')).toBeVisible();
  await expect(f.locator('#ns-config [aria-label="Honey"]')).toHaveAttribute(
    'aria-pressed',
    'true'
  );
  await expect(btn('Ruled')).toHaveAttribute('aria-pressed', 'true');
  await expect(f.getByLabel('Opacity', { exact: true })).toHaveValue('100');
  await snap('defaults-reset');
  await expect(f.locator('#ns-config [aria-label="Honey"]')).toHaveAttribute(
    'aria-pressed',
    'true'
  );
  await btn('Save').click();
  await expect(f.locator('#paper')).toHaveAttribute('data-tone', '0');
  await expect(f.locator('.ns-sheet')).toHaveAttribute('data-paper', 'rules');
  await read();
  const reset = await f.evaluate(() =>
    chrome.storage.local.get(['noteDefaults', 'stickyAccess'])
  );
  expect(reset.stickyAccess.keys.edit).toBe('Alt+Shift+E');
  expect(reset.noteDefaults).toEqual({});
  await p.bringToFront();
  await p.reload();
  await p.locator('#new').click();
  await p.locator('#editor').fill('Factory default');
  await expect
    .poll(() =>
      p.evaluate(async () =>
        Object.values(await chrome.storage.local.get(null)).find(
          (n) => n?.text === 'Factory default'
        )
      )
    )
    .toMatchObject({ design: { paper: 'rules' } });
  console.log('Ruled default, Boring, custom defaults and reset passed');
  expect(error).toEqual([]);
} finally {
  console.log(error);
  await ctx.close();
}
