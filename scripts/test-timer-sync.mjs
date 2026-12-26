// Run with npm run build, npm run build:extensions -- --timer and wrangler dev --local --port 8794.
import { chromium, expect } from '@playwright/test';
import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile, readFile, mkdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import JSZip from 'jszip';

const base = 'http://localhost:' + (process.env.TIMER_PORT || 8794);
const desk = base + '/extensions/desk';
const temp = await mkdtemp(path.join(tmpdir(), 'timer-roundtrip-'));
const dir = path.join(temp, 'ext');
const button = (page, name) => page.getByRole('button', { name, exact: true });
async function authenticator(page, credential) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('WebAuthn.enable');
  const { authenticatorId } = await cdp.send(
    'WebAuthn.addVirtualAuthenticator',
    {
      options: {
        protocol: 'ctap2',
        transport: 'internal',
        hasResidentKey: true,
        hasUserVerification: true,
        isUserVerified: true,
        automaticPresenceSimulation: true
      }
    }
  );
  if (credential)
    await cdp.send('WebAuthn.addCredential', { authenticatorId, credential });
  return async () =>
    (await cdp.send('WebAuthn.getCredentials', { authenticatorId }))
      .credentials[0];
}
let laptop, browser;
try {
  const zip = await JSZip.loadAsync(
    await readFile(
      process.argv[2] || 'public/downloads/toolsome-timer-extension.zip'
    ),
    { checkCRC32: true }
  );
  for (const file of Object.values(zip.files)) {
    if (file.dir) continue;
    const dst = path.resolve(dir, file.name.split('/').slice(1).join('/'));
    assert(dst.startsWith(dir + path.sep));
    await mkdir(path.dirname(dst), { recursive: true });
    let buf = await file.async('nodebuffer');
    if (file.name.endsWith('manifest.json')) {
      const manifest = JSON.parse(buf);
      // Only this temporary test copy has the local Worker origin pre-granted.
      manifest.externally_connectable.matches = manifest.host_permissions = [
        'http://localhost/*'
      ];
      delete manifest.optional_host_permissions;
      buf = JSON.stringify(manifest);
    } else if (/\.js$/.test(file.name))
      buf = buf
        .toString()
        .replaceAll('https://toolso.me/*', 'http://localhost/*')
        .replaceAll('https://toolso.me', base);
    await writeFile(dst, buf);
  }
  laptop = await chromium.launchPersistentContext(path.join(temp, 'profile'), {
    channel: 'chromium',
    headless: true,
    args: ['--disable-extensions-except=' + dir, '--load-extension=' + dir]
  });
  laptop.setDefaultTimeout(30000);
  const worker =
    laptop.serviceWorkers()[0] || (await laptop.waitForEvent('serviceworker'));
  const ext = worker.url().replace('background.js', '');
  assert.equal(ext, 'chrome-extension://aajanfncjccimdmljdkdnciicmiplpda/');
  const popup = laptop.pages()[0];
  await popup.setViewportSize({ width: 405, height: 600 });
  popup.on('pageerror', (e) => console.error(e.message));
  await popup.goto(ext + 'popup.html');

  const click = (p, name) => button(p, name).click();
  await click(popup, 'Timer settings');
  const opened = laptop.waitForEvent('page');
  await click(popup, 'Connect to Desk');

  const page = await opened;
  page.setDefaultTimeout(30000);
  const passkey = await authenticator(page);
  await click(page, 'Create a Desk');
  await click(page, 'Create passkey');
  await click(page, 'Allow Timer');
  await expect(
    page.getByText('Timer connected.', { exact: false })
  ).toBeVisible();
  await expect(button(popup, 'Disconnect Desk')).toBeVisible({
    timeout: 13000
  });
  await click(popup, 'Close settings');
  await click(popup, 'Start');
  await expect(button(popup, 'Pause')).toBeVisible();
  const auth = await worker.evaluate(
    async () => (await chrome.storage.local.get('auth')).auth
  );
  for (const [product, origin, status] of [
    ['tasks', ext.slice(0, -1), 403],
    ['notes', 'chrome-extension://nbmaahjadljjfedhbpgjkonehinpgppj', 401],
    ['tasks', 'chrome-extension://dncfopkafgdjhifbnmabcnkhdcgmcalb', 401]
  ]) {
    const r = await fetch(base + '/api/' + product, {
      method: 'POST',
      headers: {
        Origin: origin,
        Authorization: 'Bearer ' + auth.token,
        'X-Desk': '1',
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ action: 'pull' })
    });
    assert.equal(r.status, status);
  }
  console.log(
    'Passkey approval, scoped extension credential and shared start passed'
  );
  browser = await chromium.launch({ headless: true, channel: 'chromium' });
  const phone = await browser.newPage({
    viewport: { width: 390, height: 820 },
    hasTouch: true,
    isMobile: true
  });
  await authenticator(phone, await passkey());
  phone.setDefaultTimeout(18000);
  await phone.goto(desk + '#timer');
  await click(phone, 'Sign in');
  await click(phone, 'Open synced timer');
  await click(phone, 'Pause');
  await expect(button(phone, 'Resume')).toBeVisible();
  await expect(button(popup, 'Resume')).toBeVisible({ timeout: 13000 });
  await click(phone, 'Move alerts here');
  await expect(button(phone, 'Move alerts here')).toHaveCount(0);
  await click(phone, 'Resume');
  await expect(button(popup, 'Pause')).toBeVisible({ timeout: 13000 });
  await click(phone, 'Reset timer');
  await click(phone, 'Reset');
  await expect(button(phone, 'Start')).toBeVisible();
  console.log('Phone pause, alert transfer, resume and reset passed');
  await click(popup, 'Timer settings');
  await click(popup, 'Disconnect Desk');
  await expect(button(popup, 'Connect to Desk')).toBeVisible();
  console.log('Passed disconnect');
} finally {
  await browser?.close();
  await laptop?.close();
  await rm(temp, { recursive: true, force: true, maxRetries: 4 });
}
