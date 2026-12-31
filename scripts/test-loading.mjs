import { chromium, expect } from '@playwright/test';
import { readFileSync, writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const origin = 'http://localhost:' + (process.env.STICKY_TEST_PORT || 8799);
const urls = Array.from(
  readFileSync('dist/sitemap.xml', 'utf8').matchAll(/<loc>(.*?)<\/loc>/g),
  (m) => new URL(m[1]).pathname
);
for (const path of urls) {
  const page = readFileSync(
    'dist' + path + (path === '/' ? '' : '/') + 'index.html',
    'utf8'
  );
  assert.match(page, /class="gt-boot/, path);
  assert.match(page, /class="gt-static-seo"/, path);
}
console.log('Public first paint and semantic HTML', urls.length);
const browser = await chromium.launch({
  channel: 'chromium',
  args: [
    '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1'
  ]
});
const results = [];
const sample = [
  '/',
  '/categories/audio',
  '/audio/trim',
  '/json/validateJson',
  '/guides',
  '/blog',
  urls.find((u) => u.startsWith('/blog/')),
  '/extensions',
  '/extensions/desk',
  '/extensions/sticky-notes',
  '/online-clipboard',
  '/tables',
  '/desk',
  '/online-whiteboard',
  '/desk/app#today',
  '/extensions/desk?app=1&space=device#boards',
  '/board/inbox#device',
  '/unknown-missing-page'
];
const all = process.argv.includes('--all');
const cases = process.env.UX_PATHS
  ? process.env.UX_PATHS.split(',')
  : all
    ? [...new Set([...urls, ...sample])]
    : sample;
async function audit(width, paths) {
  const context = await browser.newContext({
    viewport: { width, height: 816 },
    colorScheme: width > 600 ? 'light' : 'dark',
    serviceWorkers: 'block',
    reducedMotion: width > 600 ? 'no-preference' : 'reduce'
  });
  const page = await context.newPage();
  let errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));

  await page.addInitScript(() => {
    window.shifts = [];
    new PerformanceObserver((entries) => {
      for (const e of entries.getEntries())
        if (!e.hadRecentInput)
          window.shifts.push([
            e.value,
            e.sources.map(
              (s) =>
                s.node?.nodeName +
                '.' +
                s.node?.className?.toString().slice(0, 65)
            )
          ]);
    }).observe({ type: 'layout-shift', buffered: true });
  });
  for (const path of paths) {
    errors = [];
    try {
      const r = await page.goto(origin + path, {
        waitUntil: 'domcontentloaded',
        timeout: 18000
      });
      const missing = path === '/unknown-missing-page';
      assert.equal(r.status(), missing ? 404 : 200);
      await page.waitForFunction(
        () =>
          !document.querySelector(
            '.gt-boot,#desk-loading,.gt-pending,.gt-progress'
          ) && document.querySelector('main'),
        undefined,
        { timeout: 17000 }
      );
      if (path === '/csv/tsv-to-json')
        await expect(page.locator('.monaco-editor').first()).toBeVisible();
      await page.waitForTimeout(600);
      if (path === '/') {
        const title = 'Toolsome (Toolso.me) – Free Online Tools for Images, PDF & More';
        await expect(page).toHaveTitle(title);
        await expect(page.locator('meta[property="og:title"]')).toHaveAttribute(
          'content', title
        );
      }
      if (missing) {
        await expect(
          page.getByRole('heading', { name: 'Page not found' })
        ).toBeVisible();
        await expect(page.locator('footer')).toBeVisible();
        await expect(
          page.getByRole('link', { name: 'Back to Home' })
        ).toHaveAttribute('href', '/');
      }
      const state = await page.evaluate(() => ({
        shifts: window.shifts,
        overflow: document.documentElement.scrollWidth - innerWidth,
        error: document.querySelector('.gt-feedback[role=alert]')?.innerText,
        content: document.body.innerText.length
      }));
      const cls = +state.shifts.reduce((v, [n]) => v + n, 0).toFixed(6);
      if (!all && [0, 2, 7, 13, 15].includes(sample.indexOf(path)))
        await page.screenshot({
          path: 'build/ux-' + width + '-' + sample.indexOf(path) + '.png'
        });
      results.push({ width, path, cls, errors, ...state });
      if (results.length % 25 === 0) console.log('Checked', results.length);
      if (
        cls ||
        state.overflow > 1 ||
        state.error ||
        errors.length ||
        !state.content
      )
        console.log(
          width,
          path,
          cls,
          state.overflow,
          errors[0] || state.error || state.shifts[0]?.[1]?.slice(0, 2)
        );
    } catch (e) {
      results.push({ width, path, failure: e.message.slice(0, 200), errors });
      console.log('FAIL', width, path, e.message.slice(0, 96), errors[0]);
    }
  }
  await context.close();
}
try {
  const lanes = all ? 2 : 1;
  await Promise.all(
    [1280, 390].flatMap((width) =>
      Array.from({ length: lanes }, (_, lane) =>
        audit(
          width,
          cases.filter((_, i) => i % lanes === lane)
        )
      )
    )
  );
  const failures = results.filter(
    (r) =>
      r.failure || r.error || r.errors.length || r.overflow > 1 || !r.content
  );
  console.log(
    'Routes x viewports',
    results.length,
    'failures',
    failures.length,
    'nonzero shifts',
    results.filter((r) => r.cls > 0).length
  );
  assert.equal(failures.length, 0);
  assert.deepEqual(
    results.filter((r) => r.cls > 0).map((r) => [r.width, r.path, r.cls]),
    []
  );
} finally {
  writeFileSync(
    'build/ux-metrics' + (all ? '-all' : '') + '.json',
    JSON.stringify(results, null, 2)
  );
  await browser.close();
}
