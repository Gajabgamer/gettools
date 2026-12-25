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
    const content = fs.readFileSync('worker/' + file, 'utf8');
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
  const worker = await unstable_dev(dir + '/index.js', {
    config: 'wrangler.jsonc',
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
