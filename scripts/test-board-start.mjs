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
    return requests.length === 1 ? route.abort() : route.continue();
  });
  await boot();
  await expect(ready).toBeVisible({ timeout: 10000 });
  assert.equal(requests.length, 2);
  assert(new URL(requests[1]).searchParams.has('retry'));
  console.log('Failed initial download recovered automatically');
  await p.unroute(app);
  requests = [];
  await p.route(app, (route) => {
    requests.push(route.request().url());
    return route.abort();
  });
  await p.reload({ waitUntil: 'domcontentloaded' });
  await expect(p.getByRole('status')).toContainText('Couldn’t open Board');
  assert.equal(requests.length, 2);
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
  console.log('Offline Desk still starts from cached assets');
} finally {
  await browser.close();
}
