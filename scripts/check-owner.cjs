// Run after npm run build with Wrangler 4 and Playwright Chromium installed.
// node scripts/check-owner.cjs [path to the wrangler package]
const { unstable_dev } = require(process.argv[2] || 'wrangler');
const { chromium } = require('@playwright/test');
const assert = require('node:assert/strict'),
  fs = require('node:fs'),
  crypto = require('node:crypto');
(async () => {
  const code = crypto.randomUUID(),
    base = 'http://localhost:8766',
    api = base + '/admin/analytics/api';
  // The local copy uses the localhost relying party. Production always requires the exact HTTPS origin.
  fs.mkdirSync('./.wrangler', { recursive: true });
  const dir = fs.mkdtempSync('./.wrangler/test-owner-');
  for (const file of fs.readdirSync('worker')) {
    const content = fs
      .readFileSync('worker/' + file, 'utf8')
      .replace('../src/data/covers.json', '../../src/data/covers.json')
      .replace("url.origin === 'https://toolso.me'", "url.port === '8766'")
      .replace(
        "await fetch('https://api.indexnow.org/indexnow',",
        "await (async(_,opts)=>{const payload=JSON.parse(opts.body);return new Response('',{status:payload.urlList.length===2?202:400})})('local',"
      )
      .replace(
        'await env.AI.run(',
        "await (async()=>({response:'Test suggestion'}))("
      );
    if (file === 'studio.js') {
      assert(
        !content.includes('https://api.indexnow.org/'),
        'IndexNow must be mocked in local tests'
      );
      assert(
        !content.includes('env.AI.run('),
        'AI must be mocked in local tests'
      );
    }
    fs.writeFileSync(
      dir + '/' + file,
      file === 'owner.js'
        ? content
            .replace("const rpID = 'toolso.me';", "const rpID = 'localhost';")
            .replace(
              "const origin = 'https://' + rpID;",
              "const origin = '" + base + "';"
            )
            .replace('if (url.origin !== origin)', "if (url.port !== '8766')")
        : content
    );
  }
  const localConfig = JSON.parse(fs.readFileSync('wrangler.jsonc', 'utf8'));
  delete localConfig.ai;
  localConfig.assets.directory = '../../dist';
  fs.writeFileSync(dir + '/wrangler.json', JSON.stringify(localConfig));
  const worker = await unstable_dev(dir + '/index.js', {
    config: dir + '/wrangler.json',
    local: true,
    persist: false,
    vars: {
      OWNER_SETUP_HASH: crypto.createHash('sha256').update(code).digest('hex')
    },
    experimental: { disableExperimentalWarning: true },
    port: 8766
  });
  const b = await chromium.launch(
    process.env.TEST_CHROME ? { channel: 'chrome' } : {}
  );
  try {
    const call = async (action, origin = base) =>
      fetch(api, {
        method: 'POST',
        headers: { origin, 'content-type': 'application/json' },
        body: JSON.stringify({ action })
      });
    assert.equal((await call('report')).status, 401);
    assert.equal((await call('begin')).status, 403);
    assert.equal((await call('status', 'https://example.com')).status, 403);
    const p = await b.newPage({ viewport: { width: 1366, height: 880 } });
    p.setDefaultTimeout(7000);
    p.on('pageerror', (e) => console.log(e.message));
    p.on('console', (e) => {
      if (e.type() === 'error') console.log(e.text().slice(0, 160));
    });
    const c = await p.context().newCDPSession(p);
    await c.send('WebAuthn.enable');
    await c.send('WebAuthn.addVirtualAuthenticator', {
      options: {
        protocol: 'ctap2',
        transport: 'internal',
        hasResidentKey: true,
        hasUserVerification: true,
        isUserVerified: true,
        automaticPresenceSimulation: true
      }
    });
    const res = await p.goto(base + '/admin/analytics');
    assert.equal(res.status(), 200);
    await p.getByLabel('One-time setup code').fill(code);
    await p.getByText('Create owner passkey').click();
    await p.getByText('No filtered downloads in this period').waitFor();
    console.log('PASS empty report, private registration');
    for (const slug of ['devlens', 'smarttab', 'online-clipboard']) {
      const result = await worker.fetch(
        '/downloads/toolsome-' +
          slug +
          '-extension.zip?via=hub&source=group_1&click=' +
          crypto.randomUUID(),
        { headers: { 'user-agent': 'Mozilla/5.0' } }
      );
      await result.arrayBuffer();
    }
    await p.waitForTimeout(400);
    await p.getByLabel('Refresh').click();
    await p.getByText('Group 1', { exact: true }).waitFor();
    const [download] = await Promise.all([
      p.waitForEvent('download'),
      p.getByText('CSV', { exact: true }).click()
    ]);
    assert.match(fs.readFileSync(await download.path(), 'utf8'), /group_1/);
    await p.getByText('Weekly', { exact: true }).click();
    await p.getByText('Monthly', { exact: true }).click();
    await p.getByText('DevLens', { exact: true }).click();
    await p.getByText('Clear filters').click();
    await p.getByText('Daily', { exact: true }).click();
    await p.getByLabel('Change theme').click();
    await p.setViewportSize({ width: 360, height: 820 });
    await p.waitForTimeout(300);
    assert(
      await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)
    );

    await p.getByLabel('Sign out').click();
    await p.getByText('Sign in with passkey').waitFor();
    assert.equal(
      (
        await p.request.post(api, {
          headers: { origin: base },
          data: { action: 'report' }
        })
      ).status(),
      401
    );
    await p.getByText('Sign in with passkey').click();
    await p.getByText('Group 1', { exact: true }).waitFor();
    assert.equal((await call('report')).status, 401);
    const studio = base + '/admin/studio/api';
    const request = async (action, input = {}) =>
      p.request.post(studio, {
        headers: { origin: base },
        data: { action, ...input }
      });
    assert.equal(
      (
        await fetch(studio, {
          method: 'POST',
          headers: { origin: base, 'content-type': 'application/json' },
          body: JSON.stringify({ action: 'studio.list' })
        })
      ).status,
      403
    );
    assert.equal(
      (
        await p.request.post(api, {
          headers: { origin: base },
          data: { action: 'studio.list' }
        })
      ).status(),
      403
    );
    await p.goto(base + '/admin/studio');
    await p.getByText('Private drafts · 0').waitFor();
    await p.getByText('Build an outline').click();
    await p
      .getByLabel('Search and article summary')
      .fill('A sample story for local tests.');
    await p
      .getByLabel('Markdown', { exact: true })
      .fill(
        'A private paragraph.\n\n## Testing the reader\n\nAn example with **emphasis** and [a tool](/online-clipboard).'
      );
    await p
      .locator('input[type=file]')
      .setInputFiles('public/images/journal/photos.jpg');
    await p.waitForFunction(
      () => !!document.querySelector('img[src^="data:image/webp"]')
    );
    await p.getByLabel('Describe your cover').fill('Sample upload');
    assert(
      await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)
    );
    await p.getByText('Save draft').click();
    await p.getByText('Private drafts · 1').waitFor();
    const slug = 'how-to-keep-leading-zeros-when-opening-a-csv';
    assert(!(await (await fetch(base + '/api/blog')).text()).includes(slug));
    assert.equal(
      (await fetch(base + '/blog-covers/' + slug + '.webp')).status,
      404
    );
    assert.equal(
      (
        await request('studio.save', { slug, title: 'Conflicting version' })
      ).status(),
      409
    );
    await p.setViewportSize({ width: 1366, height: 880 });
    if (process.env.STUDIO_SHOTS)
      await p.screenshot({ path: '../studio-desktop.png', fullPage: true });
    p.on('dialog', (d) => d.accept());
    await p.getByRole('button', { name: 'Publish', exact: true }).click();
    await p.getByText('View live').waitFor();
    const page = await fetch(base + '/blog/' + slug);
    const html = await page.text();
    assert.equal(page.status, 200);
    assert(
      html.includes('<article><p>A private paragraph.</p>') &&
        html.includes(
          'rel="canonical" data-react-helmet="true" href="https://toolso.me/blog/' +
            slug +
            '"'
        )
    );
    assert((await (await fetch(base + '/sitemap.xml')).text()).includes(slug));
    assert.equal(
      (await fetch(base + '/blog-covers/' + slug + '.webp')).headers.get(
        'content-type'
      ),
      'image/webp'
    );
    const receipt = await (await request('studio.index', { slug })).json();
    assert.equal(receipt.submitted, 2, JSON.stringify(receipt));
    assert.equal(
      (await (await request('studio.assist', { idea: 'Sample' })).json())
        .suggestion,
      'Test suggestion'
    );
    await p.goto(base + '/blog/' + slug);
    await p.locator('article.gt-prose').waitFor();
    assert(
      await p.getByText('Testing the reader', { exact: true }).first().count()
    );
    console.log(
      'PASS private studio, cover, conflicts, publishing, SSR, sitemap, mock AI and mock IndexNow'
    );
    console.log(
      'PASS sign in, logout, another visitor denied, filters, populated report, mobile'
    );
  } finally {
    await b.close();
    await worker.stop();
    for (const file of fs.readdirSync(dir)) fs.unlinkSync(dir + '/' + file);
    fs.rmdirSync(dir);
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
