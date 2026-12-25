// Exercise the packaged extension against synthetic cells and local production assets.
const { chromium } = require('@playwright/test');
const fs = require('node:fs');
const path = require('node:path');
const JSZip = require('jszip');
const assert = require('node:assert/strict');
(async () => {
  const root = fs.mkdtempSync(path.resolve('.wrangler/tables-test-'));
  const ext = path.join(root, 'toolsome-tables');
  const archive = await JSZip.loadAsync(
    fs.readFileSync('public/downloads/toolsome-tables-extension.zip')
  );
  for (const e of Object.values(archive.files)) {
    if (e.dir) continue;
    const dest = path.resolve(root, e.name);
    assert(dest.startsWith(ext + path.sep));
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.writeFileSync(dest, await e.async('nodebuffer'));
  }
  const ctx = await chromium.launchPersistentContext('', {
    channel: 'chromium',
    headless: true,
    args: ['--disable-extensions-except=' + ext, '--load-extension=' + ext]
  });
  try {
    const sw =
      ctx.serviceWorkers()[0] ||
      (await ctx.waitForEvent('serviceworker', { timeout: 12000 }));
    const id = new URL(sw.url()).hostname;
    await ctx.route('https://toolso.me/**', (r) => {
      const u = new URL(r.request().url());
      const file =
        u.pathname === '/tables'
          ? 'dist/tables/index.html'
          : 'dist' + u.pathname;
      return fs.existsSync(file) && fs.statSync(file).isFile()
        ? r.fulfill({ path: file })
        : r.abort();
    });
    const p = await ctx.newPage();
    await p.goto('chrome-extension://' + id + '/popup.html');
    const grid = await p.evaluate(() => {
      const div = document.createElement('div');
      div.innerHTML =
        '<table><tr><th>ID</th><th>Qty</th></tr><tr><td rowspan="2">0004</td><td>7</td></tr><tr><td>8</td></tr></table>';
      document.body.append(div);
      return capture()[0].grid;
    });
    assert.deepEqual(grid, [
      ['ID', 'Qty'],
      ['0004', '7'],
      ['0004', '8']
    ]);
    const opened = ctx.waitForEvent('page', { timeout: 10000 });
    await p.evaluate((grid) => chrome.runtime.sendMessage({ grid }), grid);
    const w = await opened;
    await w
      .getByText('Import table', { exact: true })
      .waitFor({ timeout: 15000 });
    await w.getByRole('button', { name: 'Import', exact: true }).click();
    await w
      .getByText('0004', { exact: true })
      .first()
      .waitFor({ timeout: 6000 });
    assert.equal(w.url(), 'https://toolso.me/tables');
    console.log(
      'PASS packaged capture function, merged rows, service worker, tab handoff and clean URL'
    );
  } finally {
    await ctx.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
