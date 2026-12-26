// Test a packaged build without opening a user's browser or changing system settings.
import { chromium, expect } from '@playwright/test';
import { mkdtemp, readFile, mkdir, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import JSZip from 'jszip';
const dir = await mkdtemp(path.join(tmpdir(), 'desk-timer-'));
const ext = path.join(dir, 'extension');
let context;
try {
  const zip = await JSZip.loadAsync(
    await readFile(process.argv[2] || 'build/toolsome-timer-extension.zip'),
    { checkCRC32: true }
  );
  for (const file of Object.values(zip.files)) {
    if (file.dir) continue;
    const dest = path.resolve(ext, file.name.split('/').slice(1).join('/'));
    assert(dest.startsWith(ext + path.sep));
    await mkdir(path.dirname(dest), { recursive: true });
    let buf = await file.async('nodebuffer');
    if (file.name.endsWith('manifest.json') && process.env.TIMER_ALERTS) {
      const manifest = JSON.parse(buf);
      manifest.permissions.push('notifications');
      delete manifest.optional_permissions;
      buf = JSON.stringify(manifest);
    }
    await writeFile(dest, buf);
  }
  context = await chromium.launchPersistentContext(path.join(dir, 'profile'), {
    channel: 'chromium',
    headless: true,
    args: ['--disable-extensions-except=' + ext, '--load-extension=' + ext]
  });
  context.setDefaultTimeout(8000);
  const worker =
    context.serviceWorkers()[0] ||
    (await context.waitForEvent('serviceworker'));
  const url = worker.url().replace('background.js', 'popup.html');
  const p = await context.newPage();
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  await p.setViewportSize({ width: 360, height: 598 });
  const button = (name) => p.getByRole('button', { name, exact: true });
  const click = (name) => button(name).click();
  await p.goto(url);
  await expect(button('Start')).toBeEnabled();
  await expect(p.getByRole('timer')).toHaveText('25:00');
  const capture = async (name) => {
    await p.evaluate(() => document.fonts.ready);
    await p.locator('#root').screenshot({
      path: 'build/timer-' + name + '.png',
      animations: 'disabled'
    });
  };
  await capture('light');
  await click('Start');
  await expect(button('Pause')).toBeVisible();
  await p.reload();
  await click('Pause');
  await p.emulateMedia({ colorScheme: 'dark' });
  await capture('paused');
  await click('Resume');
  await click('Stopwatch');
  await click('Switch');
  await expect(button('Start')).toBeVisible();
  await click('Start');
  await click('Record lap');
  await expect(p.getByText('Lap 1')).toBeVisible();
  await click('Reset timer');
  await click('Reset');
  await click('Countdown');
  await click('Adjust');
  await p.getByLabel('Countdown minutes').fill('0');
  await p
    .getByLabel('Countdown seconds')
    .fill(process.env.TIMER_ALERTS ? '34' : '3');
  await click('Save');
  await click('Alerts off');
  await click('Silent');
  await click('Use floating banner');
  const opened = context.waitForEvent('page');
  await click('Test alert');
  const banner = await opened;
  await expect(banner.getByRole('alert')).toHaveText('Timer test');
  await banner.screenshot({ path: 'build/timer-floating.png' });
  await banner.close();
  await p.getByRole('button', { name: 'Floating banner On' }).click();
  await click('Bell');
  await click('Preview');
  if (process.env.TIMER_ALERTS) {
    await p.getByText('Enable alerts').click();
    await click('Test alert');
    await expect
      .poll(() =>
        worker.evaluate(
          async () => Object.keys(await chrome.notifications.getAll()).length
        )
      )
      .toBe(1);
    await click('Test alert');
    await expect
      .poll(() =>
        worker.evaluate(
          async () => Object.keys(await chrome.notifications.getAll()).length
        )
      )
      .toBe(2);
  }
  await capture('alerts');
  await click('Close settings');
  await click('Start');
  await expect(button('Pause')).toBeVisible();
  await p.close();
  await expect
    .poll(() => worker.evaluate(async () => chrome.action.getBadgeText({})), {
      timeout: 48000,
      intervals: [1000, 2500]
    })
    .toBe('Done');
  const result = await worker.evaluate(async () => [
    await chrome.storage.local.get(['timer', 'alertError', 'notified']),
    await chrome.notifications?.getAll()
  ]);
  assert(result[0].timer.finished);
  assert.equal(result[0].timer.id, result[0].notified);
  assert(!result[0].alertError, result[0].alertError);
  if (process.env.TIMER_ALERTS)
    assert(Object.keys(result[1]).includes('timer-' + result[0].timer.id));
  const again = await context.newPage();
  await again.goto(url);
  await expect(again.getByRole('button', { name: 'Repeat' })).toBeVisible();
  assert.deepEqual(errors, []);
  console.log(
    'ZIP passed: start, pause, restore, switch, lap, tone preview, countdown, closed popup, badge and reopen. Notification checked:',
    !!process.env.TIMER_ALERTS
  );
} finally {
  await context?.close();
  await rm(dir, { recursive: true, force: true });
}
