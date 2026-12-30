import { chromium, expect } from '@playwright/test';
import assert from 'node:assert/strict';
const origin = 'http://localhost:' + (process.env.STICKY_TEST_PORT || 8798);
const browser = await chromium.launch({ channel: 'chromium' });
const app = /\/assets\/workspace-[a-f0-9]{16}\.js(?:\?.*)?$/;
try {
  const p = await browser.newPage({ colorScheme: 'dark' });
  const ready = p.getByRole('button', { name: 'New note', exact: true });
  const url = origin + '/board#device';
  let requests = [];
  const boot = async () => p.goto(url, { waitUntil: 'domcontentloaded' });
  await p.route(app, (route) => {
    requests.push(route.request().url());
    return new URL(route.request().url()).searchParams.has('retry')
      ? route.continue()
      : route.abort();
  });
  await boot();
  await expect(ready).toBeVisible({ timeout: 10000 });
  assert.equal(
    requests.filter((url) => new URL(url).searchParams.has('retry')).length,
    1
  );
  console.log('Failed initial download recovered automatically');
  await p.unroute(app);
  requests = [];
  await p.route(app, (route) => {
    requests.push(route.request().url());
    return route.abort();
  });
  await p.reload({ waitUntil: 'domcontentloaded' });
  await expect(p.getByRole('status')).toContainText('Couldn’t open Board');
  assert.equal(
    requests.filter((url) => new URL(url).searchParams.has('retry')).length,
    1
  );
  const retry = p.getByRole('button', { name: 'Try again' });
  await expect(retry).toBeVisible();
  await p.unroute(app);
  await retry.click();
  await expect(ready).toBeVisible();
  await expect(p).toHaveURL(/\/board\/inbox#device$/);
  console.log(
    'Repeated failure stopped and manual retry preserved device mode'
  );
  let release;
  const hold = new Promise((r) => (release = r));
  await p.route(app, async (route) => {
    await hold;
    await route.continue();
  });
  await p.reload({ waitUntil: 'domcontentloaded' });
  await expect(p.getByRole('status')).toContainText('taking longer', {
    timeout: 16000
  });
  await expect(retry).toBeVisible();
  release();
  await expect(ready).toBeVisible();
  console.log('Stalled download offered recovery and late completion worked');
  const bootScript = /\/assets\/workspace-start-[a-f0-9]{16}\.js$/;
  await p.route(bootScript, (r) => r.abort());
  await p.reload({ waitUntil: 'domcontentloaded' });
  const retryLink = p.getByRole('link', { name: 'Try again' });
  await expect(retryLink).toBeVisible({ timeout: 16000 });
  await p.unroute(bootScript);
  await retryLink.click();
  await expect(ready).toBeVisible({ timeout: 9000 });
  console.log('Recovery link worked even when the loader script was missing');
  const offline = await browser.newPage();
  await offline.goto(origin + '/extensions/desk?app=1#notes', {
    waitUntil: 'domcontentloaded'
  });
  const note = offline.getByRole('button', { name: 'New note', exact: true });
  await expect(note).toBeVisible();
  await expect
    .poll(() => offline.evaluate(() => !!navigator.serviceWorker.controller), {
      timeout: 20000
    })
    .toBe(true);
  await offline.context().setOffline(true);
  await offline.reload({ waitUntil: 'domcontentloaded' });
  await expect(note).toBeVisible();
  await offline
    .getByRole('navigation', { name: 'Desk tools' })
    .getByRole('link', { name: 'Boards', exact: true })
    .click();
  await expect(offline.getByText(/Reconnect to open Boards/)).toBeVisible();
  await expect(offline).toHaveURL(/extensions\/desk/);
  console.log(
    'Offline Desk starts from cached assets and explains board access.'
  );
} finally {
  await browser.close();
}
