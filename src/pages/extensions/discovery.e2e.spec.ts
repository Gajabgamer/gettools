import { expect, test } from '@playwright/test';
import pages from '../../data/extensionPages.json';
import meta from '../../data/extensionManifestMeta.json';

test.beforeEach(async ({ page }) => {
  await page.route('**/*', (route) => {
    const { hostname } = new URL(route.request().url());
    if (!['localhost', '127.0.0.1'].includes(hostname)) return route.abort();
    return route.continue();
  });
  await page.emulateMedia({ reducedMotion: 'reduce' });
});

test('the homepage promotion, Clipboard tool and search all reach the same extension', async ({
  page
}) => {
  await page.goto('/');
  const current = page.locator('.ext-story[aria-hidden=false]');
  await expect(current).toHaveAttribute('href', '/extensions/online-clipboard');
  await current.click();
  await expect(
    page.getByRole('link', { name: 'Download ZIP' })
  ).toHaveAttribute('href', meta['online-clipboard'].downloadUrl);
  await page.getByRole('link', { name: 'Open web clipboard' }).click();
  await expect(
    page.getByRole('link', { name: 'Get the extension' })
  ).toBeInViewport();
  await page.getByRole('link', { name: 'Get the extension' }).click();
  await expect(page).toHaveURL(/extensions\/online-clipboard$/);
  await page.getByRole('button', { name: 'Search tools' }).first().click();
  await page.getByRole('textbox').first().fill('quickresize');
  await page
    .getByRole('button', { name: /QuickResize extension/ })
    .first()
    .click();
  await expect(page).toHaveURL(/extensions\/quick-resize$/);
});

test('every new page shows its own ZIP and canonical URL on mobile', async ({
  page
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  for (const slug of Object.keys(pages) as (keyof typeof pages)[]) {
    const path = '/extensions/' + slug;
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
      pages[slug].heading
    );
    await expect(page.locator('link[rel="canonical"]').last()).toHaveAttribute(
      'href',
      'https://toolso.me' + path
    );
    await expect(
      page.getByRole('link', { name: 'Download ZIP' })
    ).toHaveAttribute('href', meta[slug].downloadUrl);
    expect(
      await page.evaluate(() => document.body.scrollWidth <= innerWidth)
    ).toBeTruthy();
  }
});

test('all five homepage stories stay the same height and reach the right destinations', async ({
  page
}) => {
  await page.goto('/');
  const stage = page.locator('.ext-feature');
  const current = stage.locator('.ext-story[aria-hidden=false]');
  const expected = [
    '/extensions/online-clipboard',
    '/extensions/sticky-notes',
    '/online-whiteboard',
    '/extensions/desk',
    '/extensions'
  ];
  await expect(current).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  for (const width of [1366, 390, 320]) {
    await page.setViewportSize({ width, height: 844 });
    const height = await stage.evaluate((el) => el.clientHeight);
    for (const destination of expected) {
      await expect(current).toHaveAttribute('href', destination);
      expect(await stage.evaluate((el) => el.clientHeight)).toBe(height);
      await current.focus();
      await page.keyboard.press('ArrowRight');
    }
  }
});
test('recommended extensions match the current tool', async ({ page }) => {
  test.setTimeout(85000);
  for (const [path, slug] of [
    ['image-generic/resize', 'quick-resize'],
    ['image-generic/image-to-text', 'quick-snap'],
    ['string/remove-duplicate-lines', 'plain-paste'],
    ['json/prettify', 'dev-lens'],
    ['online-whiteboard', 'sticky-notes'],
    ['desk', 'timer']
  ]) {
    await page.goto('/' + path);
    await expect(
      page.locator('a[href="/extensions/' + slug + '"]').first()
    ).toBeVisible();
  }
  await expect(
    page.locator('a[href="/extensions/to-do"]').first()
  ).toBeVisible();
});
