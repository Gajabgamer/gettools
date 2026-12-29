import { chromium, expect } from '@playwright/test';
import { readFile, mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import JSZip from 'jszip';
import assert from 'node:assert/strict';
const temp = await mkdtemp(path.join(os.tmpdir(), 'pocket-test-'));
const dirs = [];
let ctx;
try {
  for (const slug of ['sticky-notes', 'pocket']) {
    const dir = path.join(temp, 'toolsome-' + slug);
    dirs.push(dir);
    const zip = await JSZip.loadAsync(
      await readFile('build/toolsome-' + slug + '-extension.zip')
    );
    for (const entry of Object.values(zip.files)) {
      if (entry.dir) continue;
      const target = path.resolve(temp, entry.name);
      assert(target.startsWith(dir + path.sep));
      await mkdir(path.dirname(target), { recursive: true });
      await writeFile(target, await entry.async('nodebuffer'));
    }
  }
  ctx = await chromium.launchPersistentContext(path.join(temp, 'profile'), {
    headless: true,
    channel: 'chromium',
    args: [
      '--load-extension=' + dirs.join(','),
      '--disable-extensions-except=' + dirs.join(',')
    ]
  });
  ctx.setDefaultTimeout(6000);
  const sticky = ctx.pages()[0],
    pocket = await ctx.newPage();
  const url = 'chrome-extension://nbmaahjadljjfedhbpgjkonehinpgppj/';
  await sticky.goto(url + 'popup.html');
  await expect(sticky.locator('#new')).toBeEnabled();
  await sticky.locator('#editor').fill('Garden');
  await expect(sticky.locator('#notes')).toContainText('Garden');
  await sticky.locator('#editor').evaluate((el) => {
    const dt = new DataTransfer();
    dt.items.add(new File(['spring'], 'seed.txt', { type: 'text/plain' }));
    el.dispatchEvent(
      new ClipboardEvent('paste', {
        clipboardData: dt,
        bubbles: true,
        cancelable: true
      })
    );
  });
  await sticky.getByLabel('File options').click();
  await sticky.getByText('Send a copy to Pocket extension').click();
  await expect(sticky.locator('[role=status]')).toContainText('Copied');
  await pocket.goto(
    'chrome-extension://ldaapfcpmlkdainpkcojlkiifckhmbne/popup.html'
  );
  await pocket.setViewportSize({ width: 386, height: 420 });
  await expect(pocket.locator('.nf-item')).toContainText('seed.txt');
  await pocket.locator('textarea').fill('Use the blue planter');
  await pocket.getByText('Save', { exact: true }).click();
  await expect(pocket.locator('.nf-item')).toHaveCount(2);
  await pocket.screenshot({ path: 'build/pocket.png' });
  await pocket.locator('.nf-item').last().getByLabel('File options').click();
  await pocket.getByText('Send a copy to Sticky Notes').click();
  await expect(pocket.locator('[role=status]')).toContainText('Copied');
  await sticky.getByRole('button', { name: 'Pocket', exact: true }).click();
  await sticky
    .locator('dialog button')
    .filter({ hasText: 'blue planter' })
    .click();
  await expect(sticky.locator('.nf-item')).toHaveCount(2);
  await expect(sticky.locator('#editor')).toHaveValue('Garden');
  await sticky.locator('#more').click();
  await sticky.getByText('Delete note', { exact: true }).click();
  await expect(sticky.locator('#undo')).toBeVisible();
  await sticky.goto(url + 'sync.html');
  await expect(sticky.locator('#trash')).toContainText('Garden');
  const dl = sticky.waitForEvent('download');
  sticky.once('dialog', (d) => d.accept());
  await sticky.locator('#backup').click();
  const zip = await JSZip.loadAsync(await readFile(await (await dl).path()));
  assert(Object.keys(zip.files).some((f) => f.endsWith('/seed.txt')));
  await sticky.getByText('Restore', { exact: true }).click();
  await expect(sticky.locator('#trash')).toBeHidden();
  await sticky.goto(url + 'popup.html');
  await expect(sticky.locator('.nf-item')).toHaveCount(2);
  await sticky.locator('#more').click();
  await sticky.getByText('Delete note', { exact: true }).click();
  await expect(sticky.locator('#undo')).toBeVisible();
  await sticky.goto(url + 'sync.html');
  sticky.once('dialog', (d) => d.accept());
  await sticky.getByText('Delete forever').click();
  await expect(sticky.locator('#trash')).toBeHidden();
  await pocket.reload();
  await expect(pocket.locator('.nf-item')).toHaveCount(2);
  console.log(
    'Passed independent Pocket storage, two-way transfers, paste, local trash, backup, restore and final deletion'
  );
} finally {
  await ctx?.close();
  await rm(temp, { recursive: true, force: true, maxRetries: 3 });
}
