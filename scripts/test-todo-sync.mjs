// Run with npm run build, npm run build:extensions -- --to-do and wrangler dev --local --port 8794.
import { chromium, expect } from '@playwright/test';
import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile, readFile, mkdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import JSZip from 'jszip';

const base = 'http://localhost:8794';
const desk = base + '/extensions/desk';
const temp = await mkdtemp(path.join(tmpdir(), 'todo-roundtrip-'));
const dir = path.join(temp, 'ext');
const button = (page, name) => page.getByRole('button', { name, exact: true });
const state = (worker) =>
  worker.evaluate(async () => (await chrome.storage.local.get('board')).board);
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
    await readFile('build/toolsome-to-do-extension.zip'),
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
  laptop.setDefaultTimeout(8000);
  const worker =
    laptop.serviceWorkers()[0] || (await laptop.waitForEvent('serviceworker'));
  const ext = worker.url().replace('background.js', '');
  assert.equal(ext, 'chrome-extension://dncfopkafgdjhifbnmabcnkhdcgmcalb/');
  const popup = laptop.pages()[0];
  await popup.setViewportSize({ width: 405, height: 600 });
  popup.on('pageerror', (e) => console.error(e.message));
  await popup.goto(ext + 'popup.html');
  async function enter(page, label, title) {
    const input = page.getByLabel(label, { exact: true });
    await input.fill(title);
    await input.press('Enter');
    await expect(input).toHaveValue('');
  }
  await enter(popup, 'Add a task', 'Only on laptop');
  await enter(popup, 'Add a task', 'Pack for hike');
  await button(popup, 'Pack for hike').click();
  await enter(popup, 'Add a subtask', 'Water');
  await enter(popup, 'Add a subtask', 'Map');
  await button(popup, 'Subtask options for Map').click();
  await button(popup, 'Move subtask up').click();
  await expect(popup.locator('.td-step').first()).toContainText('Map');
  await button(popup, 'Subtask options for Map').click();
  await button(popup, 'Focus on Map').click();
  await popup.getByLabel('Timer mode').selectOption('stopwatch');
  await button(popup, 'Start').click();
  await expect(popup.getByRole('timer')).not.toHaveText('00:00');
  await popup.getByLabel('Add a task').fill('Draft text');
  await popup.reload();
  await expect(popup.getByLabel('Add a task')).toHaveValue('Draft text');
  await expect(popup.getByRole('timer')).not.toHaveText('00:00');
  await button(popup, 'Pause').click();
  await button(popup, 'Resume').click();
  await popup.getByText('Pack for hike', { exact: true }).first().click();
  await popup.locator('main').screenshot({ path: 'build/todo-popup.png' });
  await button(popup, 'Stop').click();
  await expect
    .poll(
      async () =>
        (await state(worker)).items.find((t) => t.title === 'Pack for hike')
          .steps[0].spent
    )
    .toBeGreaterThan(0);
  const packMenu = button(popup, 'Options for Pack for hike');
  if (await packMenu.isVisible()) await packMenu.click();
  await button(popup, 'Focus on Pack for hike').click();
  await button(popup, 'Start').click();
  await expect(popup.getByRole('timer')).toBeVisible();
  console.log(
    'Passed local capture, reorder, draft, timer recovery, pause, resume and time tracking'
  );
  const sync = await laptop.newPage();
  await sync.goto(ext + 'popup.html#sync');
  const opened = laptop.waitForEvent('page');
  await button(sync, 'Sign in with Desk').click();
  const page = await opened;
  const passkey = await authenticator(page);
  page.on('pageerror', (e) => console.error(e.message));
  await button(page, 'Create a Desk').click();
  await button(page, 'Create passkey').click();
  await button(page, 'Connect').click();
  await expect(sync.locator('.options label')).toHaveCount(2, {
    timeout: 10000
  });
  await expect(sync.locator('.options input:checked')).toHaveCount(0);
  await expect(page.locator('.td-task')).toHaveCount(0);
  await sync.getByText('Pack for hike', { exact: true }).click();
  await button(sync, 'Save sync choices').click();
  await expect
    .poll(
      async () => (await state(worker)).items.filter((t) => t.rev > 0).length,
      { timeout: 10000 }
    )
    .toBe(1);
  await button(page, 'Refresh tasks').click();
  await expect(page.locator('.td-task')).toHaveCount(1);
  await expect(page.getByText('Only on laptop')).toHaveCount(0);
  await expect(page.getByRole('timer')).toBeVisible();
  const { desk: session } = await state(worker);
  const headers = {
    'Content-Type': 'application/json',
    'X-Desk': '1',
    Authorization: 'Bearer ' + session.token
  };
  for (const [path, origin, expected] of [
    ['notes', ext.slice(0, -1), 403],
    ['notes', 'chrome-extension://nbmaahjadljjfedhbpgjkonehinpgppj', 401],
    ['tasks', 'chrome-extension://nbmaahjadljjfedhbpgjkonehinpgppj', 403]
  ]) {
    const resp = await fetch(base + '/api/' + path, {
      method: 'POST',
      headers: { ...headers, Origin: origin },
      body: JSON.stringify({ action: 'pull' })
    });
    assert.equal(resp.status, expected);
  }
  console.log(
    'Passed passkey pairing, selective sync and product access isolation'
  );
  browser = await chromium.launch({ headless: true, channel: 'chromium' });
  const phone = await browser.newPage({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true
  });
  phone.setDefaultTimeout(8000);
  await authenticator(phone, await passkey());
  await phone.goto(desk + '#tasks');
  await button(phone, 'Sign in').click();
  await button(phone, 'Pause').click();
  await expect(button(phone, 'Resume')).toBeVisible();
  await phone.locator('.td-task .td-title').first().click();
  await phone.getByRole('checkbox', { name: 'Water' }).click();
  await expect(phone.getByRole('checkbox', { name: 'Water' })).toHaveAttribute(
    'aria-checked',
    'true'
  );
  await phone.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  await phone.screenshot({ path: 'build/todo-phone.png', fullPage: true });
  for (const width of [320, 360, 390, 768]) {
    await phone.setViewportSize({ width, height: 844 });
    assert(
      await phone.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth
      ),
      'overflow at ' + width
    );
  }
  await enter(phone, 'Add a task', 'Check forecast');
  await button(popup, 'Sync now').click();
  await expect(button(popup, 'Resume')).toBeVisible();
  await expect(
    popup.getByText('Check forecast', { exact: true })
  ).toBeVisible();
  await expect(popup.getByText('1/2', { exact: true })).toBeVisible();
  await button(popup, 'Stop').click();
  await expect
    .poll(async () => (await state(worker)).items.some((t) => t.cloud?.op))
    .toBe(false);
  await button(phone, 'Refresh tasks').click();
  await expect(phone.getByRole('timer')).toHaveCount(0);
  await phone.getByRole('link', { name: 'Notes', exact: true }).click();
  await expect(phone.locator('.dn-empty')).toBeVisible();
  await phone.getByRole('link', { name: 'To-Do', exact: true }).click();
  await expect(phone.locator('.td-task')).toHaveCount(2);
  console.log(
    'Passed phone passkey sign-in, two-way timer and step changes, new task and Desk switch'
  );
  await worker.evaluate(() => {
    globalThis.fetchOnline = globalThis.fetch;
    globalThis.fetch = async () => {
      throw new TypeError('offline');
    };
  });
  const forecast = popup
    .locator('.td-task')
    .filter({ hasText: 'Check forecast' });
  if (await button(forecast, 'Options for Check forecast').isVisible())
    await button(forecast, 'Options for Check forecast').click();
  await button(forecast, 'Star').click();
  await expect
    .poll(async () => (await state(worker)).status)
    .toBe('Waiting to sync');
  await worker.evaluate(() => {
    globalThis.fetch = globalThis.fetchOnline;
  });
  await button(popup, 'Sync now').click();
  await expect
    .poll(async () => (await state(worker)).items.some((t) => t.cloud?.op))
    .toBe(false);
  await button(phone, 'Refresh tasks').click();
  await expect(
    phone
      .locator('.td-task')
      .filter({ hasText: 'Check forecast' })
      .locator('.td-star[aria-pressed=true]:visible,.td-flag:visible')
  ).toBeVisible();
  if (await button(forecast, 'Options for Check forecast').isVisible())
    await button(forecast, 'Options for Check forecast').click();
  await button(forecast, 'Trash').click();
  await button(popup, 'Task view').click();
  await popup.getByRole('menuitemradio', { name: 'Trash' }).click();
  popup.once('dialog', (dialog) => dialog.accept());
  await button(forecast, 'Delete forever').click();
  await expect
    .poll(async () =>
      (await state(worker)).items.some((t) => t.title === 'Check forecast')
    )
    .toBe(false);
  await button(phone, 'Refresh tasks').click();
  await expect(phone.locator('.td-task')).toHaveCount(1);
  await button(phone, 'Task view').click();
  await phone.getByRole('menuitemradio', { name: 'Trash' }).click();
  await expect(phone.locator('.td-task')).toHaveCount(0);
  console.log('Passed offline retry and permanent deletion with pending edits');
  await button(page, 'Devices').click();
  await page
    .locator('.dn-device')
    .filter({ hasText: 'To-Do extension' })
    .getByText('Disconnect')
    .click();
  await expect(
    page.locator('.dn-device').filter({ hasText: 'To-Do extension' })
  ).toHaveCount(0);
  await button(popup, 'Sync now').click();
  await expect
    .poll(async () => (await state(worker)).items.map((t) => t.title))
    .toEqual(['Only on laptop']);
  console.log('Passed device revocation and local task preservation');
} finally {
  await browser?.close();
  await laptop?.close();
  await rm(temp, { recursive: true, force: true, maxRetries: 4 });
}
