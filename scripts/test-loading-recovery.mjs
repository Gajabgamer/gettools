import { chromium, expect } from '@playwright/test';
import assert from 'node:assert/strict';
const origin = 'http://localhost:' + (process.env.STICKY_TEST_PORT || 8799);
const browser = await chromium.launch({ channel: 'chromium' });
const page = await browser.newPage({
  viewport: { width: 1280, height: 820 },
  serviceWorkers: 'block'
});
const visit = (path) =>
  page.goto(origin + path, { waitUntil: 'domcontentloaded' });
const intercept = (pattern) => {
  let release;
  const gate = new Promise((resolve) => (release = resolve));
  return {
    release,
    ready: page.route(pattern, async (route) => {
      await gate;
      await route.continue();
    })
  };
};
try {
  await page.route('**/*', (r) =>
    r.request().url().startsWith(origin) ? r.continue() : r.abort()
  );
  // Interrupt the HTML stream after each centered placeholder. Already
  // painted blocks must keep their position as the next child arrives.
  const streaming = await browser.newPage();
  for (const width of [390, 1280]) {
    await streaming.setViewportSize({ width, height: 816 });
    const html = await (
      await page.request.get(origin + '/image-generic/change-opacity')
    ).text();
    const shell = html.match(
      /<div class="gt-boot[\s\S]*?(?=<div class="gt-start-error)/
    )[0];
    const styles = html.match(/<style>[\s\S]*?<\/style>/g).join('');
    await streaming.setContent('<!DOCTYPE html>' + styles + shell);
    for (const selector of ['.gt-tool-header', '.gt-drop']) {
      const before = await streaming.locator(selector).evaluate((el) => {
        const last = el.lastElementChild;
        last.remove();
        const first = el.firstElementChild;
        const start = first.getBoundingClientRect().top;
        el.append(last);
        return [start, first.getBoundingClientRect().top];
      });
      assert.equal(before[0], before[1], selector + ' shifted while streaming');
    }
  }
  await streaming.close();
  console.log(
    'Tool headers and upload placeholders stayed fixed during partial rendering'
  );
  const hold = intercept(/\/assets\/main-[\w-]+\.js/);
  await hold.ready;
  const initial = visit('/');
  await expect(page.locator('.gt-boot')).toBeVisible();
  await page.waitForTimeout(300);
  await page.screenshot({ path: 'build/ux-boot.png' });
  hold.release();
  await initial;
  await expect(
    page.getByRole('heading', { name: 'All Tools', exact: true })
  ).toBeVisible();
  const peer = page.locator('main article a[href^="/"]').first();
  const path = await peer.getAttribute('href');
  const delayed = intercept(/\/assets\/.*\.js$/);
  await delayed.ready;
  await peer.click();
  await expect(page.locator('.gt-progress')).toBeAttached();
  await expect(page.locator('main .gt-pending')).toBeVisible({ timeout: 4500 });
  await page.waitForTimeout(320);
  await page.screenshot({ path: 'build/ux-delay.png' });
  delayed.release();
  await expect(page.locator('.gt-pending,.gt-progress')).toHaveCount(0, {
    timeout: 15000
  });
  await expect(page.locator('main h1').first()).toBeVisible();
  console.log('Delayed navigation settled', path);
  await visit('/online-clipboard');
  await page.getByRole('button', { name: 'Retrieve', exact: true }).click();
  const field = page.getByPlaceholder('e.g. 543210');
  await field.fill('543210');
  const but = page
    .getByRole('button', { name: 'Retrieve', exact: true })
    .last();
  const width = (await but.boundingBox()).width;
  let release;
  const holdFetch = new Promise((resolve) => (release = resolve));
  await page.route('**/api/clip/543210', async (r) => {
    await holdFetch;
    await r.fulfill({ status: 404, json: { error: 'Clip not found' } });
  });
  await but.click();
  await expect(but).toBeDisabled();
  await expect(but).toHaveAttribute('data-gt-busy', '');
  await expect(page.locator('.gt-progress')).toBeAttached();
  assert.equal((await but.boundingBox()).width, width);
  release();
  await expect(but).toBeEnabled();
  await expect(page.locator('.gt-progress')).toHaveCount(0);
  console.log('Clipboard wait kept width', width);
  await page.route('**/api/blog', (r) => r.fulfill({ status: 503, json: {} }));
  await visit('/blog');
  const retry = page.getByRole('button', { name: 'Try Again', exact: true });
  await expect(retry).toBeVisible();
  await page.unroute('**/api/blog');
  await retry.click();
  await expect(retry).toHaveCount(0);
  await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible();
  console.log('Blog retry recovered');
  await page.route(/\/assets\/main-[\w-]+\.js/, (r) => r.abort());
  await visit('/guides');
  await expect(page.locator('.gt-start-error')).toBeVisible();
  await expect(page.locator('.gt-static-seo h1')).toBeVisible();
  await page.unroute(/\/assets\/main-[\w-]+\.js/);
  await page.locator('.gt-start-error a').click();
  await expect(page.locator('.gt-settle')).toBeVisible();
  console.log('Entry download failure left readable HTML and a working retry');
  await page.route(/\/assets\/.*\.js$/, (r) => r.abort());
  await page.locator('footer a[href="/blog"]').first().click();
  await expect(retry).toBeVisible();
  await expect(page.locator('footer')).toBeVisible();
  await expect(page.locator('.gt-feedback strong')).toBeInViewport();
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
  await page.screenshot({ path: 'build/ux-route-error.png' });
  await page.unroute(/\/assets\/.*\.js$/);
  await retry.click();
  await expect(page.locator('.gt-settle')).toBeVisible({ timeout: 12000 });
  await expect(retry).toHaveCount(0);
  console.log('Route failure and retry recovered');
  await page.route(/\/assets\/monaco-[\w-]+\.js$/, (r) => r.abort());
  await visit('/json/validateJson');
  const input = page.getByRole('textbox', { name: 'Code input' });
  await expect(input).toBeVisible({ timeout: 10000 });
  await input.fill('{"test":true}');
  await expect(input).toHaveValue('{"test":true}');
  await expect(page.locator('.gt-progress')).toHaveCount(0);
  console.log('Missing editor chunk kept plain text editable');
  const basic = await browser.newPage({ javaScriptEnabled: false });
  await basic.route('**/*', (r) =>
    r.request().url().startsWith(origin) ? r.continue() : r.abort()
  );
  await basic.goto(origin + '/guides');
  await expect(basic.locator('.gt-boot')).toBeHidden();
  await expect(basic.locator('main h1')).toBeVisible();
  await expect(basic.locator('main a').first()).toBeVisible();
  console.log('JavaScript disabled left guide headings and links accessible');
} catch (e) {
  console.log(
    'At',
    page.url(),
    (await page.locator('body').innerText()).slice(0, 350)
  );
  await page.screenshot({ path: 'build/ux-failed.png' });
  throw e;
} finally {
  await browser.close();
}
