import { chromium, expect } from '@playwright/test';
const browser = await chromium.launch({ channel: 'chromium' });
const host = 'http://localhost:' + (process.env.STICKY_TEST_PORT || 8799);
const errors = [];
let page;
try {
  for (const width of [1280, 390]) {
    const p = (page = await browser.newPage({
      viewport: { width, height: 800 },
      colorScheme: width === 1280 ? 'light' : 'dark',
      hasTouch: width === 390,
      permissions: ['clipboard-read', 'clipboard-write']
    }));
    p.setDefaultTimeout(7200);
    p.on('pageerror', (e) => errors.push(String(e)));
    const btn = (name, root = p) =>
      root.getByRole('button', { name, exact: true });
    const dialog = p.getByRole('dialog');
    const menu = (name) => p.getByRole('menuitem', { name, exact: true });
    const library = p.locator('.dj-board-library');
    const gallery = host + '/desk/app?space=device#boards';
    const tiles = p.locator('.dj-tiles');
    const snap = async (name) => {
      await p.waitForTimeout(350);
      await p.screenshot({
        path: 'build/library-' + name + width + '.png',
        animations: 'disabled'
      });
      expect(
        await p.evaluate(
          () => document.documentElement.scrollWidth - innerWidth
        )
      ).toBeLessThan(2);
    };
    const goto = async (path) =>
      p.goto(path, { waitUntil: 'domcontentloaded' });
    const action = async (name, op) => {
      await btn('Manage ' + name).click();
      await menu(op).click();
    };
    const fill = async (name, op) => {
      await dialog.getByLabel('Board name').fill(name);
      await btn(op, dialog).click();
      await expect(dialog).not.toBeVisible();
    };
    await goto(host + '/desk');
    await p.locator('.site-end').waitFor();
    await p.locator('.site-end').scrollIntoViewIfNeeded();
    await p.evaluate(() =>
      window.scrollTo({ top: document.body.scrollHeight, behavior: 'instant' })
    );
    await snap('footer');
    await expect(p.locator('footer.site-end nav')).toHaveCount(3);
    await goto(host + '/board#device&template=roadmap');
    await btn('Save', dialog).click();
    const canvas = p.locator('.nw-canvas');
    await expect(canvas).toContainText('Define the problem');
    const original = p.url();
    await p.locator('.bw-dock input[type=file]').setInputFiles('public/images/desk/app-192.png');
    await expect(p.locator('.dj-media img')).toBeVisible();
    await btn('Draw (P)').click();
    await p.mouse.move(width - 160, 130);
    await p.mouse.down();
    await p.mouse.move(width - 66, 180, { steps: 8 });
    await p.mouse.up();
    await expect(p.locator('.ink-shape')).toHaveCount(1);
    await p.waitForTimeout(400);
    await p.getByRole('link', { name: 'All boards' }).click();
    await btn('Manage My board').click();
    await expect(menu('Move to Trash')).toHaveCount(0);
    await p.keyboard.press('Escape');
    await action('Project roadmap', 'Rename');
    await fill('Roadmap', 'Save');
    await action('Roadmap', 'Duplicate');
    await fill('Sprint two', 'Duplicate');
    await expect(tiles.locator('a')).toHaveCount(3);
    await action('Sprint two', 'Pin board');
    await expect(tiles.locator('a').first()).toContainText('Sprint two');
    await p.reload({ waitUntil: 'domcontentloaded' });
    await expect(tiles.locator('a').first()).toContainText('Sprint two');
    if (width > 800)
      await expect(p.locator('.dj-recent a[title="Sprint two"]')).toBeVisible();
    await snap('cards');
    await btn('Pinned', library).click();
    await expect(tiles.locator('a')).toHaveCount(1);
    await btn('All', library).click();
    await btn('Manage Sprint two').click();
    await snap('actions');
    await menu('Copy board link').click();
    const link = await p.evaluate(() => navigator.clipboard.readText());
    expect(link).toContain('/board/');
    expect(link).not.toBe(original);
    await tiles.locator('a').first().click();
    await expect(p).toHaveURL(link);
    await expect(canvas).toContainText('Define the problem');
    await expect(p.locator('.ink-shape')).toHaveCount(1);
    await goto(gallery);
    await action('Sprint two', 'Unpin board');
    await expect(tiles.locator('.dj-board-pin')).toHaveCount(0);
    await action('Roadmap', 'Move to Trash');
    await btn('Cancel', dialog).click();
    await action('Roadmap', 'Move to Trash');
    await btn('Move to Trash', dialog).click();
    await expect(tiles).not.toContainText('Roadmap');
    if (width > 800)
      await expect(p.locator('.dj-recent a[title="Roadmap"]')).toHaveCount(0);
    await goto(original);
    await btn('Open Boards trash').click();
    await action('Roadmap', 'Restore board');
    await expect(tiles.locator('a')).toHaveCount(3);
    await action('Roadmap', 'Move to Trash');
    await btn('Move to Trash', dialog).click();
    await expect(tiles).not.toContainText('Roadmap');
    await btn('Trash', library).click();
    await action('Roadmap', 'Delete forever');
    await btn('Delete forever', dialog).click();
    await expect(tiles).not.toContainText('Roadmap');
    await goto(original);
    await expect(
      p.getByText('Board unavailable', { exact: true })
    ).toBeVisible();
    await goto(link);
    await expect(canvas).toContainText('Define the problem');
    await expect(p.locator('.ink-shape')).toHaveCount(1);
    await expect(p.locator('.dj-media img')).toBeVisible();
    await goto(host + '/desk/app?space=device#notes');
    await expect(p.locator('.dj-library')).toContainText('Define the problem');
    await expect(
      p.locator('article').filter({ hasText: 'Define the problem' })
    ).toHaveCount(2);
    console.log('Passed footer and board management at', width);
    await p.close();
  }
  expect(errors).toEqual([]);
} catch (e) {
  console.log(
    errors,
    page?.url(),
    await page
      ?.locator('body')
      .innerText()
      .then((s) => s.slice(0, 460))
  );
  await page?.screenshot({ path: 'build/library-failed.png' });
  throw e;
} finally {
  await browser.close();
}
