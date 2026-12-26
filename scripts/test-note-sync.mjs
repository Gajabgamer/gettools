// Run with npm run build, npm run build:extensions -- --sticky-notes and wrangler dev --local --port 8794.
import { chromium, expect } from '@playwright/test';
import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile, readFile, mkdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import JSZip from 'jszip';

const base = 'http://localhost:8794';
const desk = base + '/extensions/desk';
const temp = await mkdtemp(path.join(tmpdir(), 'notes-roundtrip-'));
const dir = path.join(temp, 'ext');
const button = (page, name) => page.getByRole('button', { name, exact: true });
const localNotes = async (w) =>
  w.evaluate(async () =>
    Object.values(await chrome.storage.local.get(null)).filter((n) => n?.id)
  );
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
    await readFile('build/toolsome-sticky-notes-extension.zip'),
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
      buf = JSON.stringify(manifest);
    } else if (/sync(-ui)?\.js$/.test(file.name))
      buf = buf.toString().replaceAll('https://toolso.me', base);
    await writeFile(dst, buf);
  }
  laptop = await chromium.launchPersistentContext(path.join(temp, 'profile'), {
    channel: 'chromium',
    headless: true,
    args: ['--disable-extensions-except=' + dir, '--load-extension=' + dir]
  });
  laptop.setDefaultTimeout(8000);
  const worker =
    laptop.serviceWorkers()[0] || (await laptop.waitForEvent('serviceworker'));
  const ext = worker.url().replace('background.js', '');
  assert.equal(ext, 'chrome-extension://nbmaahjadljjfedhbpgjkonehinpgppj/');
  const popup = laptop.pages()[0];
  await popup.goto(ext + 'popup.html');
  for (const item of ['Trail map', 'Packing list', 'Only on laptop']) {
    await button(popup, 'New').click();
    await popup.locator('#editor').fill(item);
  }
  await expect.poll(async () => (await localNotes(worker)).length).toBe(3);
  const sync = await laptop.newPage();
  await sync.goto(ext + 'sync.html');
  const opened = laptop.waitForEvent('page');
  await sync.locator('#connect').click();
  const page = await opened;
  const passkey = await authenticator(page);
  await button(page, 'Create a Desk').click();
  await button(page, 'Create passkey').click();
  await button(page, 'Connect').click();
  await expect(sync.locator('#items label')).toHaveCount(3, { timeout: 8000 });
  await expect(sync.locator('#items input:checked')).toHaveCount(0);
  await expect(page.locator('.dn-grid article')).toHaveCount(0);
  await sync.getByText('Trail map', { exact: true }).click();
  await sync.getByText('Packing list', { exact: true }).click();
  await sync.locator('#apply').click();
  await expect
    .poll(
      async () =>
        (await localNotes(worker)).filter((n) => n.cloud?.rev > 0).length,
      { timeout: 10000 }
    )
    .toBe(2);
  await button(page, 'Refresh notes').click();
  await expect(page.locator('.dn-grid article')).toHaveCount(2);
  await expect(page.getByText('Only on laptop')).toHaveCount(0);
  console.log('Passed pairing, no silent import and 2-of-3 selection');
  browser = await chromium.launch({ headless: true, channel: 'chromium' });
  const phone = await browser.newPage({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true
  });
  phone.setDefaultTimeout(8000);
  await authenticator(phone, await passkey());
  await phone.goto(desk);
  await button(phone, 'Sign in').click();
  await phone.getByText('Trail map', { exact: true }).click();
  await phone
    .getByLabel('Note', { exact: true })
    .fill('Trail map updated on phone');
  await phone.getByLabel('Note title', { exact: true }).fill('Trail guide');
  await button(phone, 'Text style').click();
  await button(phone, 'Handwritten').click();
  await button(phone, 'Apply').click();
  await button(phone, 'Note options').click();
  await button(phone, 'Share note').click();
  await phone.locator('canvas').waitFor();
  await phone.screenshot({ path: 'build/sticky-desk-share.png' });
  await button(phone, 'Close').click();
  await phone.screenshot({ path: 'build/sticky-desk-edit.png' });
  await button(phone, 'Mint').click();
  await button(phone, 'Save note').click();
  await phone
    .getByText('Trail map updated on phone', { exact: true })
    .waitFor();
  await sync.locator('#refresh').click();
  const has = async (text) =>
    (await localNotes(worker)).some((n) => n.text === text && n.tone === 1);
  await expect.poll(() => has('Trail map updated on phone')).toBe(true);
  await phone.waitForTimeout(400);
  assert(
    await phone.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth
    )
  );
  await phone.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  await phone.screenshot({ path: 'build/notes-phone.png', fullPage: true });
  await expect(popup.locator('#notes')).toContainText('Trail guide');
  assert(
    (await localNotes(worker)).some(
      (n) => n.title === 'Trail guide' && n.font === 'hand'
    )
  );
  await popup
    .locator('#notes button')
    .filter({ hasText: 'Trail guide' })
    .click();
  // Simulate a network outage in this isolated extension process only.
  await worker.evaluate(() => {
    globalThis.fetchOnline = globalThis.fetch;
    globalThis.fetch = async () => {
      throw new TypeError('offline');
    };
  });
  await popup.locator('#editor').fill('Offline edit');
  await expect(sync.locator('#progress')).toContainText('Waiting to sync');
  assert(
    (await localNotes(worker)).some(
      (n) => n.text === 'Offline edit' && n.cloud.op
    )
  );
  await worker.evaluate(() => {
    globalThis.fetch = globalThis.fetchOnline;
  });
  await sync.locator('#refresh').click();
  await expect
    .poll(async () =>
      (await localNotes(worker)).some(
        (n) => n.text === 'Offline edit' && !n.cloud.op
      )
    )
    .toBe(true);
  console.log('Passed open popup update and offline retry');
  await button(page, 'Refresh notes').click();
  await page.getByText('Offline edit', { exact: true }).waitFor();
  await page.screenshot({ path: 'build/notes-desktop.png' });
  await page.getByText('Packing list', { exact: true }).click();
  await page.getByLabel('Note', { exact: true }).fill('Laptop edit');
  await phone.getByText('Packing list', { exact: true }).click();
  await phone.getByLabel('Note', { exact: true }).fill('Phone edit');
  await button(phone, 'Save note').click();
  await phone.getByText('Phone edit', { exact: true }).waitFor();
  await button(page, 'Save note').click();
  await button(page, 'Save as a copy').click();
  await page.getByText('Laptop edit', { exact: true }).waitFor();
  await page.getByText('Phone edit', { exact: true }).waitFor();
  await page
    .locator('.dn-grid article')
    .filter({ hasText: 'Laptop edit' })
    .getByLabel('Move to trash everywhere')
    .click();
  await button(page, 'Trash').click();
  await button(page, 'Restore').click();
  await expect(page.locator('.dn-grid article')).toHaveCount(0);
  console.log(
    'Passed phone sign-in, edit back to extension, conflicting edits, trash and restore'
  );
  const other = await browser.newPage();
  other.setDefaultTimeout(8000);
  await authenticator(other);
  await other.goto(desk);
  await button(other, 'Create a Desk').click();
  await button(other, 'Create passkey').click();
  await other.locator('.dn-empty').waitFor();
  const account = await worker.evaluate(
    async () => (await chrome.storage.local.get('desk')).desk.account
  );
  const rejected = await other.evaluate(
    async (account) =>
      (
        await fetch('/api/notes', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Desk': '1' },
          body: JSON.stringify({ action: 'pull', account })
        })
      ).status,
    account
  );
  assert.equal(rejected, 401);
  await button(page, 'Devices').click();
  await page
    .locator('.dn-device')
    .filter({ hasText: 'Sticky Notes extension' })
    .getByText('Disconnect')
    .click();
  await expect(
    page.getByText('Sticky Notes extension', { exact: true })
  ).toHaveCount(0);
  await sync.locator('#refresh').click();
  await expect
    .poll(async () => (await localNotes(worker)).map((n) => n.text))
    .toEqual(['Only on laptop']);
  console.log(
    'Passed account isolation, remote disconnection and guest preservation'
  );
} finally {
  await browser?.close();
  await laptop?.close();
  await rm(temp, { recursive: true, force: true, maxRetries: 4 });
}
