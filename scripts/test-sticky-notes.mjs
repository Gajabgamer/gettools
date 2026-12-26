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
  await expect(async () => {
    await worker.evaluate(() => chrome.action.openPopup());
  }).toPass({ timeout: 4000 });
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
    "document.querySelector('.edit').click(); document.querySelector('#detach').click(); document.querySelector('#del').click()"
  );
  await expect.poll(async () => (await notes()).length).toBe(2);
  await run("document.querySelector('#undo button').click()");
  await expect
    .poll(async () =>
      (await notes()).some((n) => !n.link && n.text === 'Trail map Friday')
    )
    .toBe(true);
  assert(!JSON.stringify(await notes()).includes('?route='));
  await run('window.close()');
  await closed();
  const extensionUrl = worker.url().replace('background.js', '');
  const editor = await context.newPage();
  await editor.setViewportSize({ width: 390, height: 600 });
  await editor.goto(extensionUrl + 'popup.html');
  assert.deepEqual(
    await editor.evaluate(() =>
      [
        '- Passport\\n- Charger\\n- Boarding pass',
        'Remember to never delete this file',
        'https://sample.test/secret',
        '你好，明天开会',
        'I need to call the dentist tomorrow'
      ].map((s) => noteTools.quickTitle(s.replaceAll('\\n', '\n')))
    ),
    [
      'Passport · Charger · Boarding pass',
      'Never delete this file',
      'Quick note',
      '你好，明天开会',
      'Call the dentist'
    ]
  );
  await editor.locator('#new').click();
  await editor
    .locator('#editor')
    .fill('Hey, just a reminder to send Maya the revised logo before Friday.');
  await expect(editor.locator('#title')).toHaveAttribute(
    'placeholder',
    'Send Maya the revised logo'
  );
  await editor.locator('#title').fill('Design review');
  await editor.locator('#title').press('Enter');
  await editor.locator('#style').click();
  await editor.getByText('Handwritten', { exact: true }).click();
  await editor.getByText('Large', { exact: true }).click();
  await editor.getByText('Apply', { exact: true }).click();
  await expect
    .poll(async () =>
      (await notes()).some(
        (n) =>
          n.title === 'Design review' && n.font === 'hand' && n.size === 'large'
      )
    )
    .toBe(true);
  await editor.reload();
  await expect(editor.locator('#title')).toHaveValue('Design review');
  await editor.screenshot({ path: 'build/sticky-popup.png' });
  await editor.locator('#style').click();
  await editor.screenshot({ path: 'build/sticky-style.png' });
  await editor.keyboard.press('Escape');
  await editor.evaluate(() => {
    Object.defineProperty(navigator, 'share', {
      value: async (data) => {
        window.payload = {
          text: data.text,
          bytes: data.files?.[0]?.size,
          type: data.files?.[0]?.type
        };
      }
    });
    Object.defineProperty(navigator, 'canShare', { value: () => true });
  });
  async function preview() {
    await editor.locator('#more').click();
    await editor.getByText('Share note', { exact: true }).click();
    await editor.locator('canvas').waitFor();
  }
  await preview();
  await editor.getByText('Share image', { exact: true }).waitFor();
  await editor.screenshot({ path: 'build/sticky-share.png' });
  await editor.getByText('Share image', { exact: true }).click();
  assert(
    await editor.evaluate(
      () => window.payload.type === 'image/png' && window.payload.bytes > 3000
    )
  );
  await preview();
  await editor.getByText('Share text', { exact: true }).click();
  assert.equal(
    await editor.evaluate(() => window.payload.text),
    'Design review\n\nHey, just a reminder to send Maya the revised logo before Friday.'
  );
  await editor.goto(extensionUrl + 'sync.html');
  await editor.locator('#remember').check();
  await editor.screenshot({ path: 'build/sticky-settings.png' });
  await editor.close();
  await page.goto(site + '/guide');
  run = await popup();
  await run(
    "document.querySelector('#new').click();" +
      text('Bring water') +
      ";document.querySelector('[data-kind=element]').click()"
  );
  await closed();
  await page.locator('#map').click();
  await expect
    .poll(async () => (await notes()).some((n) => n.href === site + '/guide'))
    .toBe(true);
  await page.goto(site + '/elsewhere');
  run = await popup();
  const opened = context.waitForEvent('page');
  await run(
    "document.querySelector('#all').click();Array.from(document.querySelectorAll('.item')).find(b=>b.textContent.includes('Open map')).click()"
  );
  const dest = await opened;
  await expect(dest).toHaveURL(site + '/guide');
  await expect
    .poll(() => dest.evaluate(() => document.activeElement.tagName))
    .toBe('DIV');
  await dest.screenshot({ path: 'build/sticky-return.png' });
  await closed();
  await dest.bringToFront();
  session = await context.newCDPSession(dest);
  run = await popup();
  await run(
    "document.querySelector('#more').click();Array.from(document.querySelectorAll('dialog button')).find(b=>b.textContent==='Show on next visit').click()"
  );
  await expect
    .poll(
      async () =>
        (await notes()).includes(true) &&
        (await worker.evaluate(async () =>
          Object.keys(await chrome.storage.local.get(null)).some((k) =>
            k.startsWith('visit:')
          )
        ))
    )
    .toBe(true);
  await run('window.close()');
  await closed();
  await dest.reload();
  await expect
    .poll(() => dest.evaluate(() => document.activeElement.tagName))
    .toBe('DIV');
  await expect
    .poll(() =>
      worker.evaluate(async () =>
        Object.keys(await chrome.storage.local.get(null)).some((k) =>
          k.startsWith('visit:')
        )
      )
    )
    .toBe(false);
  await dest.reload();
  await expect
    .poll(() =>
      dest.evaluate(() => document.elementFromPoint(265, 155)?.tagName)
    )
    .toBe('DIV');
  assert.equal(
    await dest.evaluate(() => document.activeElement.tagName),
    'BODY'
  );
  const placed = (await notes()).find((n) => n.text === 'Bring water');
  const share = await context.newPage();
  await share.addInitScript(() => {
    Object.defineProperty(navigator, 'share', {
      value: async (data) => {
        window.shared = data.text;
        throw new DOMException('cancel', 'AbortError');
      }
    });
  });
  await share.goto(extensionUrl + 'share.html#' + placed.id);
  await share.getByText('Share text', { exact: true }).click();
  assert.equal(await share.evaluate(() => window.shared), 'Bring water');
  await share.getByLabel(/Include website/).check();
  await expect(share.getByText('Save image', { exact: true })).toBeVisible({
    timeout: 15000
  });
  await share.getByText('Share text', { exact: true }).click();
  assert.equal(
    await share.evaluate(() => window.shared),
    'Bring water\n\n' + site
  );
  await share.goto(extensionUrl + 'sync.html');
  const download = share.waitForEvent('download');
  await share.locator('#export').click();
  const exported = await readFile(await (await download).path(), 'utf8');
  assert(!exported.includes('/guide') && !exported.includes('"suggestion"'));
  assert(exported.includes('Design review'));
  console.log('No automatic disclosure of return path or placement name');
  console.log('Next visit reminder expanded once');
  console.log(
    'Automatic name, rename, style persistence, private PNG and text, return to an element passed'
  );
  console.log(
    'Sticky Notes passed: ZIP, popup, restart, pins, placement, editing, drag, marker, route matching, search, detach, delete and undo.'
  );
} finally {
  await context?.close();
  await rm(root, { recursive: true, force: true, maxRetries: 3 });
}
