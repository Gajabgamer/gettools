import { chromium, expect } from '@playwright/test';
const b = await chromium.launch({ channel: 'chromium' });
try {
  const p = await b.newPage({
    viewport: { width: 360, height: 780 },
    isMobile: true,
    hasTouch: true
  });
  p.setDefaultTimeout(10000);
  const btn = (name) => p.getByRole('button', { name, exact: true });
  await p.goto('http://localhost:8794/extensions/desk?app=1#notes', {
    waitUntil: 'domcontentloaded'
  });
  await btn('New note').click();
  await p.getByLabel('Note title', { exact: true }).fill('Photo');
  await p
    .locator('.nf input[type=file]')
    .setInputFiles('build/sticky-floating.png');
  await expect(p.locator('.nf img')).toBeVisible();
  await btn('Save note').click();
  await expect(p.locator('.dn-body')).toHaveCount(1);
  await p.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await p.reload({ waitUntil: 'domcontentloaded' });
  await expect(p.locator('.dn-body')).toHaveCount(1);
  await p.context().setOffline(true);
  await p.reload({ waitUntil: 'domcontentloaded' });
  await btn('Edit note').click();
  await expect(p.locator('.nf img')).toBeVisible();
  await p.waitForTimeout(400);
  await p.screenshot({ path: 'build/sticky-local-image.png' });
  await btn('Note options').click();
  p.once('dialog', (d) => d.accept());
  await btn('Delete note').click();
  await expect(p.locator('.dn-body')).toHaveCount(0);
  await btn('Trash').click();
  await btn('Restore').click();
  await expect(p.locator('.dn-body')).toHaveCount(0);
  await btn('All').click();
  await btn('Edit note').click();
  await expect(p.locator('.nf img')).toBeVisible();
  console.log(
    'Mobile Desk attachment-only note passed offline reopen, menu delete and restore'
  );
} finally {
  await b.close();
}
