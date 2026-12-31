// Run against a local production build on wrangler dev --local --port 8794.
import { chromium, expect } from '@playwright/test';
import assert from 'node:assert/strict';
const base = 'http://localhost:'+(process.env.STICKY_TEST_PORT||8794);
const desk = base + '/extensions/desk';
const app = base + '/desk/app#tasks';
const button = (page, name) => page.getByRole('button', { name, exact: true });
const link = (page, name) => page.getByRole('link', { name, exact: true });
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

const browser = await chromium.launch({ headless: true, channel: 'chromium' });
try {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true
  });
  context.setDefaultTimeout(12000);
  const phone = await context.newPage();
  const key = await authenticator(phone);
  const changes = [];
  phone.on('request', (req) => {
    if (
      req.method() === 'POST' &&
      req.url().startsWith(base + '/api/') &&
      req.postDataJSON()?.action === 'save'
    )
      changes.push(req.url());
  });
  const first = await phone.goto(app);
  assert.equal(first.status(), 200);
  assert.match(first.headers()['content-security-policy'], /script-src 'self'/);
  await button(phone, 'Desk options').click();
  await expect(phone.getByText('Ready for offline use')).toBeVisible();
  await phone.keyboard.press('Escape');
  await phone.waitForFunction(() => navigator.serviceWorker.controller);
  const manifest = await (
    await context.request.get(base + '/extensions/desk.webmanifest')
  ).json();
  assert.equal(new URL(manifest.start_url, base).href, base+'/desk/app#today');
  assert.equal(manifest.scope, '/desk/');
  assert.equal(manifest.display, 'standalone');
  assert.equal(
    await phone.evaluate(
      async () =>
        !!(await navigator.serviceWorker.getRegistration('/extensions/to-do'))
    ),
    false
  );
  const newTask = async (title) => {
    const field = phone.getByLabel('Add a task', { exact: true });
    await field.fill(title);
    await field.press('Enter');
    await expect(field).toHaveValue('');
  };
  await context.setOffline(true);
  await phone.reload();
  const views = button(phone, 'Task view');
  const option = (name) =>
    phone.getByRole('menuitemradio', { name, exact: true });
  await views.tap();
  await expect(option('All tasks')).toHaveAttribute('aria-checked', 'true');
  await option('Today').tap();
  await expect(views).toHaveText('Today');
  await views.tap();
  await option('All tasks').tap();
  await button(phone, 'Filter by list').tap();
  await option('Work').tap();
  await expect(button(phone, 'Filter by list')).toHaveText('Work');
  await button(phone, 'Filter by list').tap();
  await option('All lists').tap();
  await newTask('Keep locally');
  await newTask('Trip');
  const trip = phone.locator('.td-task').filter({ hasText: 'Prepare trip' });
  await button(
    phone.locator('.td-task').filter({ hasText: 'Trip' }),
    'Edit task'
  ).tap();
  await phone.getByLabel('Task title').fill('Prepare trip');
  await button(phone, 'Due date').tap();
  await button(phone, 'Today').tap();
  await button(phone, 'Choose list').tap();
  await phone.getByRole('option', { name: 'Work' }).tap();
  await button(phone, 'Save task').tap();
  await expect(trip).toContainText('Work');
  const options = button(trip, 'Options for Prepare trip');
  if (await options.isVisible()) await options.tap();
  await button(trip, 'Add subtask').tap();
  await expect(phone.getByLabel('Add a subtask')).toBeFocused();
  const step = phone.getByLabel('Add a subtask');
  await step.fill('Pack lunch');
  await step.press('Enter');
  await button(phone, 'Subtask options for Pack lunch').click();
  await button(phone, 'Focus on Pack lunch').click();
  await button(phone, 'Start').click();
  await expect(phone.getByRole('timer')).toBeVisible();
  await phone.reload();
  await button(phone, 'Pause').click();
  await button(phone, 'Resume').click();
  await button(phone, 'Stop').click();
  await expect(phone.getByRole('timer')).toHaveCount(0);
  await link(phone, 'Notes').click();
  await button(phone, 'New note').click();
  await phone.getByLabel('Note', { exact: true }).fill('A local note');
  await button(phone, 'Save note').click();
  await expect(phone.locator('.dn-body')).toHaveText('A local note');
  await phone.reload();
  await expect(phone.locator('.dn-body')).toHaveText('A local note');
  await context.setOffline(false);
  await button(phone, 'Sign in to sync').click();
  await button(phone, 'Create a Desk').click();
  await button(phone, 'Create passkey').click();
  await expect(phone.getByText('No notes yet',{exact:true})).toBeVisible();
  assert.equal(changes.length, 0);
  console.log(
    'Passed offline launch, timer and note recovery, no implicit uploads'
  );
  await button(phone, 'Switch to this device').click();
  await button(phone, 'Copy to Desk').click();
  await phone.getByRole('checkbox', { name: 'A local note' }).check();
  await button(phone, 'Copy selected (1)').click();
  await expect(phone.getByRole('status')).toContainText('Copied 1');
  await button(phone, 'Close').click();
  await link(phone, 'To-Do').click();
  await button(phone, 'Copy to Desk').click();
  const modal = phone.getByRole('dialog');
  await expect(modal.getByRole('checkbox', { checked: true })).toHaveCount(0);
  await modal.getByRole('checkbox', { name: 'Prepare trip' }).check();
  await button(modal, 'Copy selected (1)').click();
  await expect(modal.getByRole('status')).toContainText('Copied 1');
  await button(modal, 'Close').click();
  await button(phone, 'Switch to synced Desk').click();
  await expect(phone.locator('.td-task')).toHaveCount(1);
  await expect(phone.getByText('Keep locally', { exact: true })).toHaveCount(0);
  assert.equal(changes.length, 2);
  const other = await browser.newPage();
  await authenticator(other, await key());
  await other.goto(desk + '#tasks');
  await button(other, 'Sign in').click();
  await other.getByText('Prepare trip', { exact: true }).click();
  const checkbox = other.getByRole('checkbox', { name: 'Pack lunch' });
  await checkbox.click();
  await expect(checkbox).toHaveAttribute('aria-checked', 'true');
  await link(other, 'Notes').click();
  await expect(other.locator('.dn-body')).toHaveText('A local note');
  await button(phone, 'Desk options').click();
  await button(phone, 'Refresh tasks').click();
  await expect(phone.getByText('1/1', { exact: true })).toBeVisible();
  const gallery = base + '/desk/app?space=sync#boards';
  async function manage(page, op) {
    await button(page, 'Manage Project roadmap').click();
    await page.getByRole('menuitem', { name: op, exact: true }).click();
  }
  await link(phone, 'Boards').click();
  await button(phone, 'New board').click();
  await button(phone, 'Project roadmap').click();
  await button(phone, 'Save').click();
  await expect(phone.locator('.nw-canvas')).toContainText('Define the problem');
  await phone.goto(gallery);
  await manage(phone, 'Pin board');
  await expect(phone.locator('.dj-board-pin')).toBeVisible();
  await other.goto(gallery);
  await expect(other.locator('.dj-board-pin')).toBeVisible();
  await manage(other, 'Duplicate');
  await button(other.getByRole('dialog'), 'Duplicate').click();
  await expect(other.locator('.dj-tiles a')).toHaveCount(3);
  await phone.reload();
  await expect(phone.locator('.dj-tiles a')).toHaveCount(3);
  await manage(phone, 'Move to Trash');
  await button(phone.getByRole('dialog'), 'Move to Trash').click();
  await expect(phone.locator('.dj-tiles a')).toHaveCount(2);
  await other.reload();
  await expect(other.locator('.dj-tiles a')).toHaveCount(2);
  await button(other.locator('.dj-board-library'), 'Trash').click();
  await manage(other, 'Restore board');
  await expect(other.locator('.dj-tiles a')).toHaveCount(3);
  await phone.reload();
  await expect(phone.locator('.dj-tiles a')).toHaveCount(3);
  console.log('Passed two-browser synced board pin, duplicate, trash and restore');
  await link(phone, 'To-Do').click();
  await button(phone, 'Desk options').click();
  await button(phone, 'Sign out').click();
  await expect(button(phone, 'Sign in')).toBeVisible();
  await button(phone, 'Switch to this device').click();
  await expect(phone.locator('.td-task')).toHaveCount(2);
  await expect(phone.getByText('0/1', { exact: true })).toBeVisible();
  const urls = await phone.evaluate(async () =>
    (
      await Promise.all(
        (await caches.keys()).map(async (k) =>
          (await (await caches.open(k)).keys()).map(
            (r) => new URL(r.url).pathname
          )
        )
      )
    ).flat()
  );
  assert(
    urls.length > 5 &&
      urls.every((path) =>
        /^\/(?:assets\/|images\/desk\/|extensions\/(?:desk\.webmanifest|install-desk\.js)$)/.test(
          path
        )
      )
  );
  console.log(
    'Passed selective copying, two-way Desk sync, sign-out isolation and public cache checks'
  );
} finally {
  await browser.close();
}
