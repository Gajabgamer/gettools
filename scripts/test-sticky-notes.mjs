// npm run build:extensions -- --sticky-notes && node scripts/test-sticky-notes.mjs
import { chromium, expect } from '@playwright/test';
import { mkdtemp, rm, readFile, writeFile, mkdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import JSZip from 'jszip';

const root = await mkdtemp(path.join(tmpdir(), 'toolso-sticky-'));
const ext = path.join(root, 'toolsome-sticky-notes');
const profile = path.join(root, 'profile');
const site = 'https://sample.test';
const url = site + '/trail?route=one';
let context, page, worker, session;
async function start() {
  context = await chromium.launchPersistentContext(profile, {
    channel: 'chromium',
    headless: true,
    viewport: { width: 950, height: 600 },
    args: ['--disable-extensions-except=' + ext, '--load-extension=' + ext]
  });
  context.setDefaultTimeout(5000);
  worker =
    context.serviceWorkers()[0] ||
    (await context.waitForEvent('serviceworker'));
  page = context.pages()[0];
  await context.route(site + '/**', (r) =>
    r.fulfill({
      contentType: 'text/html',
      body: '<button style="position:absolute;top:140px;left:120px;width:120px;height:48px" id="map" onclick="this.remove()">Open map</button>'
    })
  );
  await page.goto(url);
  session = await context.newCDPSession(page);
}

// Toolbar popups are separate browser targets, outside context.pages().
async function popup() {
  await worker.evaluate(() => chrome.action.openPopup());
  const targets = await session.send('Target.getTargets');
  const target = targets.targetInfos.find((t) => t.url.endsWith('/popup.html'));
  const { sessionId } = await session.send('Target.attachToTarget', {
    targetId: target.targetId
  });
  let seq = 0;
  const run = async (expression) => {
    const id = ++seq;
    const result = new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        session.off('Target.receivedMessageFromTarget', receive);
        reject(Error('Popup command timed out'));
      }, 4000);
      function receive(event) {
        const message = JSON.parse(event.message);
        if (event.sessionId !== sessionId || message.id !== id) return;
        clearTimeout(timeout);
        session.off('Target.receivedMessageFromTarget', receive);
        if (message.result?.exceptionDetails || message.error)
          reject(Error(JSON.stringify(message)));
        else resolve(message.result.result.value);
      }
      session.on('Target.receivedMessageFromTarget', receive);
    });
    await session.send('Target.sendMessageToTarget', {
      sessionId,
      message: JSON.stringify({
        id,
        method: 'Runtime.evaluate',
        params: { expression, awaitPromise: true, returnByValue: true }
      })
    });
    return result;
  };
  await expect.poll(() => run('document.activeElement?.id')).toBe('editor');
  return run;
}
async function closed() {
  await expect
    .poll(() =>
      worker.evaluate(
        async () =>
          (await chrome.runtime.getContexts({ contextTypes: ['POPUP'] })).length
      )
    )
    .toBe(0);
}
const notes = () =>
  worker.evaluate(async () =>
    Object.values(await chrome.storage.local.get(null))
  );
const text = (value) =>
  'editor.value=' +
  JSON.stringify(value) +
  ";editor.dispatchEvent(new Event('input'))";

try {
  const zip = await JSZip.loadAsync(
    await readFile('build/toolsome-sticky-notes-extension.zip'),
    { checkCRC32: true }
  );
  await mkdir(path.join(ext, 'icons'), { recursive: true });
  for (const file of Object.values(zip.files)) {
    if (file.dir) continue;
    const dst = path.resolve(root, file.name);
    assert(dst.startsWith(ext + path.sep));
    await writeFile(dst, await file.async('nodebuffer'));
  }
  const file = path.join(ext, 'manifest.json');
  const manifest = JSON.parse(await readFile(file, 'utf8'));
  assert(!manifest.host_permissions && !manifest.content_scripts);
  assert.deepEqual(manifest.permissions, [
    'activeTab',
    'scripting',
    'storage',
    'contextMenus',
    'alarms'
  ]);
  await start();
  let run = await popup();
  await run(
    text('Trail map') + ";document.querySelector('#pin').click();window.close()"
  );
  await closed();
  await expect.poll(async () => (await notes())[0]?.pinned).toBe(true);
  await context.close();

  // chrome.action.openPopup() does not grant activeTab. Only this temporary
  // unpacked copy gets permanent access to our intercepted test origin.
  manifest.host_permissions = [site + '/*'];
  await writeFile(file, JSON.stringify(manifest));
  await start();
  run = await popup();
  assert.equal(await run('editor.value'), 'Trail map');
  await run("document.querySelector('[data-kind=element]').click()");
  await closed();
  await page.locator('#map').click();
  await expect(page.locator('#map')).toBeVisible();
  await expect.poll(async () => (await notes())[0]?.link?.kind).toBe('element');
  await expect
    .poll(() => page.evaluate(() => document.activeElement.tagName))
    .toBe('DIV');
  await page.keyboard.press('End');
  await page.keyboard.type(' Friday');
  await expect
    .poll(async () => (await notes())[0].text)
    .toBe('Trail map Friday');
  await page.keyboard.press('Escape');
  await page.reload();
  // The marker at the right edge of the target opens the same note.
  const marker = () =>
    page.evaluate(() => document.elementFromPoint(265, 155)?.tagName);
  await expect.poll(marker).toBe('DIV');
  await page.mouse.click(265, 155);
  await page.mouse.move(352, 158);
  await page.mouse.down();
  await page.mouse.move(412, 214, { steps: 5 });
  await page.mouse.up();
  await expect
    .poll(async () => (await notes())[0].link.position?.x)
    .toBeGreaterThan(130);
  await page.evaluate(() => history.pushState({}, '', '?route=two'));
  run = await popup();
  assert.equal(
    await run("document.querySelector('#here span').textContent"),
    '0'
  );
  await run(
    text('Site note') + ";document.querySelector('[data-kind=site]').click()"
  );
  await closed();
  await expect
    .poll(async () => (await notes()).some((n) => n.link?.kind === 'site'))
    .toBe(true);
  await page.goto(url);
  run = await popup();
  assert.equal(
    await run("document.querySelector('#here span').textContent"),
    '2'
  );
  await run(
    "document.querySelector('#new').click();" +
      text('Page note') +
      ";document.querySelector('[data-kind=page]').click()"
  );
  await closed();
  await expect
    .poll(async () => (await notes()).some((n) => n.link?.kind === 'page'))
    .toBe(true);
  await page.goto(url + '#next');
  run = await popup();
  assert.equal(await run('editor.value'), 'Site note');
  assert.equal(
    await run("document.querySelector('#here span').textContent"),
    '1'
  );
  await run(
    "document.querySelector('#find').click();query.value='Friday';query.dispatchEvent(new Event('input'))"
  );
  assert.equal(await run("document.querySelectorAll('.item').length"), 1);
  await run(
    "document.querySelector('.item').click(); document.querySelector('#detach').click(); document.querySelector('#del').click()"
  );
  await expect.poll(async () => (await notes()).length).toBe(2);
  await run("document.querySelector('#undo button').click()");
  await expect
    .poll(async () =>
      (await notes()).some((n) => !n.link && n.text === 'Trail map Friday')
    )
    .toBe(true);
  assert(!JSON.stringify(await notes()).includes('?route='));
  console.log(
    'Sticky Notes passed: ZIP, popup, restart, pins, placement, editing, drag, marker, route matching, search, detach, delete and undo.'
  );
} finally {
  await context?.close();
  await rm(root, { recursive: true, force: true, maxRetries: 3 });
}
