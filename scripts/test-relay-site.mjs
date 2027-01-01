import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import JSZip from 'jszip';
const base = 'http://localhost:8806';
const browser = await chromium.launch({ channel: 'chromium', headless: true });
try {
  const download = await fetch(
    base + '/downloads/toolsome-online-clipboard-extension.zip'
  );
  const archive = await JSZip.loadAsync(await download.arrayBuffer());
  const manifest = JSON.parse(
    await archive
      .file('toolsome-online-clipboard/manifest.json')
      .async('string')
  );
  assert.equal(manifest.version, '1.2.1');
  assert.deepEqual(manifest.host_permissions, ['http://localhost/*']);
  for (const width of [320, 390, 1440]) {
    const c = await browser.newContext({
      viewport: { width, height: 850 },
      colorScheme: width === 320 ? 'dark' : 'light',
      isMobile: width < 500
    });
    const page = await c.newPage();
    page.setDefaultTimeout(12000);
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.route('**/*', (route) =>
      route.request().url().startsWith(base) ? route.continue() : route.abort()
    );
    await page.goto(base + '/extensions/online-clipboard');
    await page.getByRole('link', { name: 'Open web clipboard' }).click();
    await page.getByRole('link', { name: 'Relay · My devices' }).click();
    await page.waitForURL(base + '/relay/app');
    await page.waitForFunction(() => document.fonts.status === 'loaded');
    await page.screenshot({ path: 'build/relay/browser-' + width + '.png' });
    for (const id of ['sendTab', 'inboxTab', 'settings', 'newPair']) {
      await page.click('#' + id);
      assert.ok(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth
        )
      );
    }
    await page.click('#sendTab');
    await page.fill('#text', 'Testing one-time clipboard');
    await page.click('#send');
    await page.locator('.pin').waitFor();
    const link = await page.evaluate(
      async () => (await storage.get('recentClips', true))[0].shareLink
    );
    assert.ok(link.startsWith(base + '/online-clipboard?code='));
    await page.goto(link);
    await page.waitForFunction(() =>
      Array.from(document.querySelectorAll('textarea,input')).some(
        (n) => n.value === 'Testing one-time clipboard'
      )
    );
    await page.getByRole('link', { name: 'Pair this device in Relay' }).click();
    await page.getByRole('button', { name: 'Create pairing QR' }).waitFor();
    assert.deepEqual(errors, []);
    await c.close();
    console.log(
      width + 'px navigation, one-time retrieval and return to pairing passed'
    );
  }
} finally {
  await browser.close();
}
