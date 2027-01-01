import { chromium } from 'playwright';
import { execFileSync } from 'node:child_process';
import { mkdtemp, mkdir, writeFile, readFile } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import JSZip from 'jszip';
import assert from 'node:assert/strict';

// Only replace files under a fresh test profile in ignored build output.
const test = await mkdtemp(join(process.cwd(), 'build', 'upgrade-'));
const location = join(test, 'extension');
const zip = 'toolsome-online-clipboard-extension.zip';
const old = execFileSync('git', ['show', '31a17a9:public/downloads/' + zip]);
const current = await readFile('public/downloads/' + zip);
async function install(bytes) {
  const archive = await JSZip.loadAsync(bytes);
  for (const file of Object.values(archive.files)) {
    if (file.dir) continue;
    const path = join(
      location,
      file.name.replace(/^toolsome-online-clipboard\//, '')
    );
    await mkdir(dirname(path), { recursive: true });
    await writeFile(path, await file.async('nodebuffer'));
  }
}
await install(old);
const launch = () =>
  chromium.launchPersistentContext(join(test, 'profile'), {
    channel: 'chromium',
    headless: true,
    args: [
      '--disable-extensions-except=' + location,
      '--load-extension=' + location
    ]
  });
let session = await launch();
try {
  const worker =
    session.serviceWorkers()[0] ||
    (await session.waitForEvent('serviceworker', { timeout: 10000 }));
  await session.route('https://**/*', (route) => route.abort());
  const popup = new URL('popup.html', worker.url()).href;
  const page = await session.newPage();
  await page.goto(popup);
  assert.equal(
    await page.evaluate(() => chrome.runtime.getManifest().version),
    '1.1.1'
  );
  await page.evaluate(() =>
    chrome.storage.local.set({ reviewMarker: 'upgrade' })
  );
  await session.close();
  await install(current);
  session = await launch();
  await session.route('https://**/*', (route) => route.abort());
  const after = await session.newPage();
  await after.goto(popup);
  assert.equal(
    await after.evaluate(() => chrome.runtime.getManifest().version),
    '1.2.0'
  );
  assert.equal(
    await after.evaluate(
      async () => (await chrome.storage.local.get('reviewMarker')).reviewMarker
    ),
    'upgrade'
  );
  console.log(
    'Existing unpacked folder upgraded from 1.1.1 at the same ID. Local state preserved after browser restart.'
  );
} finally {
  await session.close();
}
