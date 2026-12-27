// Run with npm run build, npm run build:extensions -- --sticky-notes and wrangler dev --local --port 8794.
import { chromium, expect } from '@playwright/test';
import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile, readFile, mkdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import JSZip from 'jszip';

const base = 'http://localhost:' + (process.env.STICKY_TEST_PORT || 8794);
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
    await readFile(
      process.env.STICKY_TEST_ZIP || 'build/toolsome-sticky-notes-extension.zip'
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
  await sync.goto(ext + 'sync.html#sync');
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
  await sync.locator('#items').getByText('Trail map', { exact: true }).click();
  await sync
    .locator('#items')
    .getByText('Packing list', { exact: true })
    .click();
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
  // A click on text starts inline writing. Use Edit note for the title,
  // formatting and file management dialog.
  const fullEditor = (p, text) =>
    button(
      p.locator('.nw article').filter({ hasText: text }),
      'Edit note'
    ).click();
  await fullEditor(phone, 'Trail map');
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
  await popup.locator('#find').click();
  await button(popup, 'Edit Trail guide').click();
  await expect(popup.locator('#editor')).toHaveValue(
    'Trail map updated on phone'
  );
  await popup.locator('.nf input[type=file]').setInputFiles({
    name: 'ticket.txt',
    mimeType: 'text/plain',
    buffer: Buffer.from('Sync only this file')
  });
  await expect(popup.locator('.nf-list')).toContainText('On this device');
  await fullEditor(phone, 'Trail map updated on phone');
  await expect(phone.locator('.nf-item')).toHaveCount(0);
  await button(phone, 'Cancel').click();
  await button(popup, 'File options').click();
  popup.once('dialog', (d) => d.accept());
  await button(popup, 'Sync this file').click();
  await expect(popup.locator('.nf-list')).toContainText('Synced', {
    timeout: 10000
  });
  await fullEditor(phone, 'Trail map updated on phone');
  await expect(phone.locator('.nf-item')).toContainText('ticket.txt');
  await phone.waitForTimeout(400);
  await phone.screenshot({ path: 'build/sticky-files-phone.png' });
  await button(phone, 'File options').click();
  const dl = phone.waitForEvent('download');
  await button(phone, 'Download').click();
  assert.equal(
    await readFile(await (await dl).path(), 'utf8'),
    'Sync only this file'
  );
  await button(phone, 'Cancel').click();
  console.log(
    'Passed per-file consent, cross-device list and authenticated byte download'
  );
  // Simulate a network outage in this isolated extension process only.
  await worker.evaluate(() => {
    globalThis.fetchOnline = globalThis.fetch;
    globalThis.fetch = async () => {
      throw new TypeError('offline');
    };
  });
  await popup.locator('.nf input[type=file]').setInputFiles({
    name: 'offline.txt',
    mimeType: 'text/plain',
    buffer: Buffer.from('offline upload')
  });
  const offline = popup.locator('.nf-item').filter({ hasText: 'offline.txt' });
  await offline.getByLabel('File options').click();
  popup.once('dialog', (d) => d.accept());
  await button(popup, 'Sync this file').click();
  await expect(offline).toContainText('Upload pending');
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
  await popup.evaluate(() => window.dispatchEvent(new Event('online')));
  await expect(offline).toContainText('Synced');
  console.log('Passed open popup update and offline retry for text and files');
  await button(page, 'Refresh notes').click();
  await page.getByText('Offline edit', { exact: true }).waitFor();
  await page.screenshot({ path: 'build/notes-desktop.png' });
  await fullEditor(page, 'Packing list');
  await page.getByLabel('Note', { exact: true }).fill('Laptop edit');
  await fullEditor(phone, 'Packing list');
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
    .getByRole('button', { name: 'Move to trash everywhere', exact: true })
    .click();
  await page.getByRole('button', { name: /^Trash/ }).click();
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
  const post = async (p, who, action, params = {}, status = 200) => {
    const res = await p.evaluate(
      async (data) => {
        const r = await fetch('/api/notes', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Desk': '1' },
          body: JSON.stringify(data)
        });
        return [r.status, await r.json()];
      },
      { account: who, action, ...params }
    );
    assert.equal(res[0], status, action + ' got ' + res[0]);
    return res[1];
  };
  const guest = (await post(other, null, 'session')).account;
  const target = (await post(page, account, 'pull')).notes.find(
    (n) => n.text === 'Offline edit'
  );
  assert(target);
  const guestRequest = (action, params, status) =>
    post(other, guest, action, params, status);
  for (const role of ['read', 'edit']) {
    const { code: invite } = await post(page, account, 'boardInvite', {
      board: 'inbox',
      note: target.id,
      role,
      media: role === 'edit'
    });
    const [owner, grant, code] = invite.split('.');
    await guestRequest('boardJoin', { owner, grant, code: 'bad' }, 403);
    await guestRequest('boardJoin', { owner, grant, code });
    await guestRequest('boardJoin', { owner, grant, code }, 403);
    const result = await guestRequest('boardVisit', { grant });
    assert.deepEqual(
      result.notes.map((n) => n.id),
      [target.id]
    );
    assert(!('link' in result.notes[0]));
    const files = await guestRequest(
      'boardMedia',
      { grant, id: target.id },
      role === 'edit' ? 200 : 403
    );
    if (role === 'edit') {
      const fileId = files.files.find((f) => f.name === 'ticket.txt').id;
      const data = await guestRequest('boardMedia', {
        grant,
        id: target.id,
        fileId
      });
      assert.equal(
        Buffer.from(data.bytes, 'base64').toString(),
        'Sync only this file'
      );
    }
    const patch = {
      grant,
      id: target.id,
      base: target.rev,
      op: crypto.randomUUID()
    };
    await guestRequest(
      'boardEdit',
      { ...patch, patch: { deleted: true } },
      403
    );
    await guestRequest(
      'boardEdit',
      { ...patch, patch: { text: 'Collaborator edit' } },
      role === 'edit' ? 200 : 403
    );
    if (role === 'edit')
      assert.equal(
        (await post(page, account, 'pull')).notes.find(
          (n) => n.id === target.id
        ).text,
        'Collaborator edit'
      );
    await post(page, account, 'boardRevoke', { grant });
    await guestRequest('boardVisit', { grant }, 403);
  }
  console.log(
    'Passed one-use invites, access scope, file consent, guest edits and revocation'
  );
  const testBoard = await worker.evaluate(async () => {
    const { desk } = await chrome.storage.local.get('desk');
    const token = desk.token;
    const id = crypto.randomUUID(),
      board = crypto.randomUUID();
    await api(token, 'save', {
      id,
      base: 0,
      op: crypto.randomUUID(),
      patch: { text: 'Board membership' }
    });
    const moved = await api(token, 'boardMove', {
      id,
      board,
      name: 'Research'
    });
    const index = await api(token, 'boardIndex');
    const denied = await api(token, 'boardRead').then(
      () => false,
      (e) => e.status === 403 || e.status === 401
    );
    return {
      id,
      board,
      placed: moved.membership[id],
      found: index.membership[id],
      private: !index.grants && !index.joined && denied
    };
  });
  assert(testBoard.private);
  assert.equal(testBoard.placed, testBoard.board);
  assert.equal(testBoard.found, testBoard.board);
  await sync.locator('#refresh').click();
  await expect
    .poll(async () =>
      (await localNotes(worker)).some((n) => n.id === testBoard.id)
    )
    .toBeTruthy();
  await popup.locator('#query').fill('Board membership');
  await button(popup, 'Edit Board membership').click();
  popup.once('dialog', (d) => d.accept());
  await popup.locator('#more').click();
  await button(popup, 'Delete note').click();
  await sync.locator('[data-section=trash]').click();
  const trashRow = sync
    .locator('.bin-row')
    .filter({ hasText: 'Board membership' });
  await expect(trashRow).toContainText('Research');
  await expect
    .poll(
      async () =>
        (await localNotes(worker)).find((n) => n.id === testBoard.id)?.cloud?.op
    )
    .toBeUndefined();
  sync.once('dialog', (d) => d.accept());
  await button(trashRow, 'Delete forever').click();
  await expect(trashRow).toHaveCount(0, { timeout: 9000 });
  assert(
    !(await post(page, account, 'pull')).notes.some(
      (n) => n.id === testBoard.id
    )
  );
  await sync.locator('[data-section=sync]').click();
  console.log(
    'Passed scoped synced board membership and permanent removal via extension Trash.'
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
