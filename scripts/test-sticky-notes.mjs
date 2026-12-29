// npm run build:extensions -- --sticky-notes && node scripts/test-sticky-notes.mjs
import { chromium, expect } from '@playwright/test';
import { mkdtemp, rm, readFile, writeFile, mkdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import JSZip from 'jszip';
import { PDFDocument } from 'pdf-lib';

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
    await readFile(
      process.env.STICKY_TEST_ZIP || 'build/toolsome-sticky-notes-extension.zip'
    ),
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
    'alarms',
    'notifications'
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
  await page.keyboard.type('ignored');
  assert.equal((await notes())[0].text, 'Trail map');
  await page.screenshot({ path: 'build/reader-web.png' });
  const count = context.pages().length;
  const unboundUrl =
    worker.url().replace(/[^/]+$/, 'inline.html#') +
    '00000000-0000-0000-0000-000000000000';
  await page.evaluate((url) => {
    const f = document.createElement('iframe');
    f.id = 'unbound';
    f.src = url;
    document.body.append(f);
  }, unboundUrl);
  await expect.poll(() => !!page.frame({ url: unboundUrl })).toBe(true);
  await page.waitForTimeout(250);
  const unbound = page.frame({ url: unboundUrl });
  await expect(unbound.locator('body')).toBeHidden();
  assert.equal(
    await unbound.evaluate(() => typeof globalThis.inlineNote),
    'undefined'
  );
  await page.locator('#unbound').evaluate((f) => f.remove());
  const editorFrame = () =>
    page.frames().find((f) => f.url().includes('/inline.html#'));
  async function expand(x, y) {
    await page.mouse.click(x, y);
    await expect.poll(() => !!editorFrame()).toBe(true);
    const frame = editorFrame();
    await expect(frame.locator('body')).toBeVisible();
    await page.waitForTimeout(250);
    assert.equal(context.pages().length, count);
    return frame;
  }
  const inCard = (x, y) =>
    page.evaluate(
      ([x, y]) => document.elementFromPoint(x, y)?.tagName === 'DIV',
      [x, y]
    );
  const restored = async () => {
    await expect.poll(() => !!editorFrame()).toBe(false);
    await page.waitForTimeout(160);
    assert.equal(await inCard(550, 290), true);
    assert.equal(await inCard(590, 190), false);
    assert.equal(await inCard(348, 323), false);
    assert.equal(context.pages().length, count);
  };
  page.on('pageerror', (err) => console.error(err.message));
  let privateEditor = await expand(328, 207);
  await expect(privateEditor.locator('#editor')).toBeVisible();
  assert.equal(await inCard(590, 190), true);
  assert.equal(await inCard(348, 323), true);
  await expect(privateEditor.locator('#editor')).toHaveValue('Trail map');
  await privateEditor.locator('#editor').fill('Trail map Friday');
  await expect
    .poll(async () => (await notes())[0].text)
    .toBe('Trail map Friday');
  await page.screenshot({ path: 'build/inline-write.png' });
  const dragGrip = async (x, y, toX, toY) => {
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(toX, toY, { steps: 6 });
    await page.mouse.up();
  };
  await privateEditor
    .locator('#editor')
    .evaluate((t) => t.setSelectionRange(2, 6));
  await dragGrip(306, 159, 386, 219);
  await expect.poll(async () => (await notes())[0].link.position?.x).toBe(248);
  await expect(privateEditor.locator('#editor')).toBeFocused();
  assert.deepEqual(
    await privateEditor
      .locator('#editor')
      .evaluate((t) => [t.selectionStart, t.selectionEnd]),
    [2, 6]
  );
  await page.screenshot({ path: 'build/inline-moved.png' });
  await page.mouse.click(76, 372);
  await expect.poll(() => !!editorFrame()).toBe(false);
  await expect.poll(() => inCard(630, 320)).toBe(true);
  privateEditor = await expand(405, 260);
  await dragGrip(386, 219, 306, 159);
  await expect.poll(async () => (await notes())[0].link.position?.x).toBe(168);
  console.log(
    'Editing grip moved the note and preserved the selection and restored size'
  );
  await page.mouse.click(75, 370);
  await restored();
  await page.screenshot({ path: 'build/inline-restored.png' });
  privateEditor = await expand(328, 207);
  // The frame is removed on activation. Drive the final click from its owner.
  const doneButton = privateEditor.getByRole('button', {
    name: 'Done',
    exact: true
  });
  await expect(doneButton).toBeVisible();
  const box = await doneButton.boundingBox();
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await restored();
  privateEditor = await expand(328, 207);
  await privateEditor.locator('#noteSettings').click();
  await privateEditor.getByText('Appearance', { exact: true }).click();
  await privateEditor.locator('#ns-config').getByLabel('Mint').click();
  await privateEditor.getByText('Grid', { exact: true }).click();
  await privateEditor.getByLabel('Opacity', { exact: true }).fill('72');
  await privateEditor
    .locator('#ns-config')
    .evaluate((el) => (el.scrollTop = 0));
  await page.waitForTimeout(180);
  await page.screenshot({ path: 'build/inline-settings.png' });
  // The enlarged settings frame is clamped eight pixels above the bottom edge.
  await dragGrip(306, 110, 356, 75);
  await expect.poll(async () => (await notes())[0].link.position?.x).toBe(218);
  await expect(
    privateEditor.getByLabel('Opacity', { exact: true })
  ).toHaveValue('72');
  await page.waitForTimeout(180);
  await page.screenshot({ path: 'build/inline-settings-drag.png' });
  await dragGrip(356, 75, 306, 110);
  await expect.poll(async () => (await notes())[0].link.position?.x).toBe(168);
  await privateEditor.getByText('Cancel', { exact: true }).click();
  await expect.poll(() => !!editorFrame()).toBe(false);
  await page.waitForTimeout(190);
  assert.equal((await notes())[0].tone, 0);
  privateEditor = await expand(328, 159);
  await dragGrip(306, 110, 306, 158);
  await expect.poll(async () => (await notes())[0].link.position?.y).toBe(0);
  await page.mouse.click(75, 370);
  await restored();
  privateEditor = await expand(497, 159);
  await privateEditor.getByText('Appearance', { exact: true }).click();
  await privateEditor.getByText('Placement', { exact: true }).click();
  await privateEditor
    .locator('.option')
    .filter({ hasText: 'Across this website' })
    .click();
  await expect(privateEditor.locator('dialog.nt-sheet')).toContainText(
    'Attach to all of'
  );
  await privateEditor
    .locator('dialog.nt-sheet')
    .getByText('Cancel', { exact: true })
    .click();
  await privateEditor.getByText('Appearance', { exact: true }).click();
  await privateEditor.getByLabel('Opacity', { exact: true }).fill('85');
  await privateEditor.locator('#ns-apply').click();
  await expect.poll(async () => (await notes())[0].design?.alpha).toBe(0.85);
  await restored();
  console.log(
    'Inline note editing, Read, outside click, gear and size restoration passed without a new page'
  );
  await page.bringToFront();
  await expect
    .poll(async () => (await notes())[0].text)
    .toBe('Trail map Friday');
  await page.keyboard.press('Escape');
  await page.reload();
  // A dragged marker reopens at its saved offset from the target.
  const marker = () =>
    page.evaluate(() => document.elementFromPoint(302, 155)?.tagName);
  await expect.poll(marker).toBe('DIV');
  await page.mouse.click(302, 155);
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
    "window.confirm=message=>message.includes('sample.test');" +
      text('Site note') +
      ";document.querySelector('[data-kind=site]').click()"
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
    "document.querySelector('.edit').click();document.querySelector('#more').click();Array.from(document.querySelectorAll('dialog button')).find(b=>b.textContent==='Delete note').click()"
  );
  await expect
    .poll(async () => (await notes()).filter((n) => n.id).length)
    .toBe(2);
  await run("document.querySelector('#undo button').click()");
  await expect
    .poll(async () =>
      (await notes()).some(
        (n) => n.link?.kind === 'element' && n.text === 'Trail map Friday'
      )
    )
    .toBe(true);
  assert(!JSON.stringify(await notes()).includes('?route='));
  const openedQuick = context.waitForEvent('page');
  await run("document.querySelector('#detach').click()");
  await expect
    .poll(async () =>
      (await notes()).some((n) => !n.link && n.text === 'Trail map Friday')
    )
    .toBe(true);
  assert.equal(context.pages().length, count);
  await run("document.querySelector('#noteSettings').click()");
  await expect
    .poll(() =>
      run("document.querySelector('#paper').classList.contains('studio')")
    )
    .toBe(true);
  assert.equal(context.pages().length, count);
  await run("document.querySelector('#ns-cancel').click()");
  await run("document.querySelector('#float').click()");
  const quick = await openedQuick;
  await expect(quick.locator('#editor')).toHaveValue('Trail map Friday');
  await expect
    .poll(async () =>
      (await notes()).some((n) => !n.link && n.text === 'Trail map Friday')
    )
    .toBe(true);
  await quick.setViewportSize({ width: 380, height: 314 });
  quick.on('pageerror', (e) => console.error(e.message));
  const id = quick.url().split('=')[1];
  await worker.evaluate((id) => openEditor(id), id);
  assert.equal(
    context.pages().filter((p) => p.url() === quick.url()).length,
    1
  );
  await expect(quick.locator('#editor')).toBeHidden();
  await expect(quick.locator('.palette')).toBeHidden();
  await expect(quick.locator('.ns-text')).toContainText('Trail map Friday');
  await quick.locator('.ns-text').click();
  await expect(quick.locator('#editor')).toBeVisible();
  await quick.locator('#paper').evaluate((el) => {
    const dt = new DataTransfer();
    dt.items.add(
      new File(['train times'], 'schedule.txt', { type: 'text/plain' })
    );
    el.dispatchEvent(
      new DragEvent('drop', {
        dataTransfer: dt,
        bubbles: true,
        cancelable: true
      })
    );
  });
  await expect(quick.locator('.nf-item')).toContainText('schedule.txt');
  await quick.locator('.nf input').setInputFiles({
    name: 'schedule.txt',
    mimeType: 'text/plain',
    buffer: Buffer.from('train times')
  });
  await expect(quick.locator('.nf [role=status]')).toHaveText(
    'This file is already here.'
  );
  await quick.getByLabel('File options').click();
  await quick.getByText('Save a copy to Pocket').click();
  await expect(quick.locator('.nf [role=status]')).toContainText(
    'Saved to Pocket'
  );
  await quick.reload();
  await expect(quick.locator('.nf-item')).toHaveCount(1);
  await quick.screenshot({ path: 'build/sticky-floating.png' });
  if (await quick.evaluate(() => !!window.documentPictureInPicture)) {
    await quick.locator('#more').click();
    await quick.getByText('Keep on top', { exact: true }).click();
    await expect
      .poll(() =>
        quick.evaluate(
          () =>
            !!documentPictureInPicture.window?.document.querySelector('#editor')
        )
      )
      .toBe(true);
    await page.bringToFront();
    await quick.evaluate(async () =>
      chrome.windows.update((await chrome.windows.getCurrent()).id, {
        state: 'minimized'
      })
    );
    assert(
      await quick.evaluate(
        () =>
          !!documentPictureInPicture.window?.document.querySelector('#editor')
      )
    );
    await quick.evaluate(() =>
      documentPictureInPicture.window.document.querySelector('#top').click()
    );
    await expect(quick.locator('.ns-text')).toBeVisible();
    console.log(
      'Keep on top opened and survived owner minimization in Chromium'
    );
  }
  await expect(quick.locator('#close')).toHaveCount(0);
  await quick.close();
  await page.bringToFront();
  await closed();
  run = await popup();
  const reopening = context.waitForEvent('page');
  await run(
    "document.querySelector('#all').click();Array.from(document.querySelectorAll('.item')).find(b=>b.textContent.includes('Trail map Friday')).click()"
  );
  await expect
    .poll(() =>
      run("document.querySelector('#editor').classList.contains('ns-hide')")
    )
    .toBe(true);
  assert.equal(await run("document.querySelector('#style').offsetWidth"), 0);
  await run('document.querySelector(\'[aria-label="Edit content"]\').click()');
  assert.equal(
    await run(
      "document.querySelector('#editor').classList.contains('ns-hide')"
    ),
    false
  );
  await run("document.querySelector('#query').click()");
  assert.equal(
    await run(
      "document.querySelector('#editor').classList.contains('ns-hide')"
    ),
    true
  );
  assert.equal(context.pages().length, count);
  await run("document.querySelector('#float').click()");
  const again = await reopening;
  await expect(again.locator('.nf-item')).toContainText('schedule.txt');
  await again.locator('#noteSettings').click();
  await again.getByText('Placement', { exact: true }).click();
  await expect(
    again.locator('.option').filter({ hasText: 'Quick' })
  ).toHaveAttribute('aria-pressed', 'true');
  again.on('dialog', (d) => d.accept());
  await again.locator('.option').filter({ hasText: 'Element' }).click();
  await page.bringToFront();
  await page.waitForTimeout(300);
  await page.keyboard.press('Escape');
  assert.equal((await notes()).find((n) => n.id === id).link, null);
  await again.locator('.option').filter({ hasText: 'Only this page' }).click();
  await expect
    .poll(async () => (await notes()).find((n) => n.id === id).link?.kind)
    .toBe('page');
  await expect.poll(() => again.isClosed()).toBe(true);
  await page.bringToFront();
  run = await popup();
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
  await editor.getByRole('button', { name: 'Apply', exact: true }).click();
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
    await editor.bringToFront();
    await editor.locator('#more').click();
    await editor.getByText('Share note', { exact: true }).click();
    await editor.locator('dialog[open] canvas').waitFor();
    await expect(editor.getByText('Share text', { exact: true })).toBeVisible({
      timeout: 15000
    });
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
  await expect(editor.locator('dialog[open]')).toHaveCount(0);
  await preview();
  await editor.getByText('Share text', { exact: true }).click();
  assert.equal(
    await editor.evaluate(() => window.payload.text),
    'Design review\n\nHey, just a reminder to send Maya the revised logo before Friday.'
  );
  await editor.goto(extensionUrl + 'sync.html#sites');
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
  await share.goto(extensionUrl + 'sync.html#backup');
  const download = share.waitForEvent('download');
  await share.locator('#export').click();
  const exported = await readFile(await (await download).path(), 'utf8');
  assert(!exported.includes('/guide') && !exported.includes('"suggestion"'));
  assert(exported.includes('Design review'));
  await dest.bringToFront();
  await dest.mouse.click(265, 155);
  await dest.mouse.click(522, 157);
  await dest.screenshot({ path: 'build/sticky-page-options.png' });
  const beforeShare = context.pages().length;
  for (let i = 0; i < 3; i++) await dest.keyboard.press('Tab');
  await dest.keyboard.press('Enter');
  const shareFrame = () =>
    dest.frames().find((f) => f.url().includes('/inline.html#'));
  await expect.poll(() => !!shareFrame()).toBe(true);
  await expect(shareFrame().getByText('Share a copy')).toBeVisible();
  await expect(shareFrame().getByText('Save image')).toBeVisible();
  assert.equal(context.pages().length, beforeShare);
  await shareFrame().locator('dialog button[aria-label="Close"]').click();
  await expect.poll(() => !!shareFrame()).toBe(false);
  console.log('Inline share preview passed');
  await dest.mouse.click(330, 207);
  await expect.poll(() => !!shareFrame()).toBe(true);
  const fileFrame = shareFrame();
  await expect(fileFrame.locator('#editor')).toBeVisible();
  await fileFrame.locator('.nf input[type=file]').setInputFiles({
    name: 'trail.txt',
    mimeType: 'text/plain',
    buffer: Buffer.from('Meet near the gate')
  });
  await expect(fileFrame.locator('.nf-item')).toContainText('trail.txt');
  await dest.mouse.click(72, 366);
  await expect.poll(() => !!shareFrame()).toBe(false);
  await dest.mouse.click(330, 207);
  await expect.poll(() => !!shareFrame()).toBe(true);
  await expect(shareFrame().locator('.nf-item')).toContainText('trail.txt');
  await shareFrame().getByRole('button', { name: 'Remove trail.txt' }).click();
  await shareFrame()
    .locator('dialog.nt-sheet')
    .getByText('Remove file', { exact: true })
    .click();
  await expect(shareFrame().locator('.nf-item')).toHaveCount(0);
  await dest.mouse.click(72, 366);
  await expect.poll(() => !!shareFrame()).toBe(false);
  console.log('Inline attachment persisted after closing and reopening');
  await dest.mouse.click(522, 157);
  dest.once('dialog', (d) => d.accept());
  for (let i = 0; i < 4; i++) await dest.keyboard.press('Tab');
  await dest.keyboard.press('Enter');
  await expect
    .poll(async () => (await notes()).some((n) => n.id === placed.id))
    .toBe(false);
  console.log('Page menu deletion passed');
  // Programmatic action.openPopup cannot grant activeTab. Use only the isolated
  // fixture profile and an intercepted test origin for the screenshot API.
  await context.close();
  manifest.host_permissions = ['<all_urls>'];
  await writeFile(file, JSON.stringify(manifest));
  await start();
  await page.bringToFront();
  await page.setContent(
    '<title>Field guide</title><main style="font:28px system-ui;background:#eaf6f2;padding:52px;border-radius:22px"><b style="color:#116753">FIELD GUIDE</b><h1>Walk the lake trail</h1>North shore · 4 km · 1 hour</main>'
  );
  await page.screenshot();
  await page.waitForTimeout(450);
  const captured = context.waitForEvent('page', { timeout: 9000 });
  captured.catch(() => {});
  await worker.evaluate(async () => {
    const [t] = await chrome.tabs.query({
      active: true,
      lastFocusedWindow: true
    });
    await takeSnapshot({
      tabId: t.id,
      key: (await pageFor(t.url)).key,
      kind: 'snapshot'
    });
  });
  const sheet = await captured;
  await expect(sheet.locator('.ns-view img')).toBeVisible();
  await expect(sheet.locator('.ns-sheet a').first()).toBeVisible();
  await sheet.screenshot({ path: 'build/sticky-snapshot.png' });
  await sheet.getByRole('button', { name: 'Actual size', exact: true }).click();
  assert(
    await sheet
      .locator('.ns-view img')
      .evaluate((img) => img.clientWidth === img.naturalWidth)
  );
  await sheet
    .getByRole('button', { name: 'Expand image', exact: true })
    .click();
  await expect(sheet.locator('dialog.ns-expanded')).toBeVisible();
  await sheet.keyboard.press('Escape');
  await expect(sheet.locator('dialog.ns-expanded')).toHaveCount(0);
  console.log('Page snapshot, viewer and source link passed');
  const doc = await PDFDocument.create();
  doc.addPage([200, 80]).drawText('Test page', { x: 15, y: 45 });
  await sheet.locator('.nf input[type=file]').setInputFiles({
    name: 'guide.pdf',
    mimeType: 'application/pdf',
    buffer: Buffer.from(await doc.save())
  });
  await expect(sheet.locator('.ns-foot')).toContainText('1 / 1', {
    timeout: 12000
  });
  await worker.evaluate(async () => {
    const n = fresh(crypto.randomUUID());
    n.text = 'Test reminder';
    n.design = { remind: Date.now() + 3600000, repeat: 'daily' };
    await setReminder(n);
    const a = await chrome.alarms.get(alarmId(n));
    if (a?.periodInMinutes !== 1440) throw Error('Reminder not scheduled');
    await setReminder(null, n);
    if (await chrome.alarms.get(alarmId(n)))
      throw Error('Reminder not cancelled');
  });
  console.log(
    'Packaged PDF viewer and creation and cancellation of repeating alarms passed'
  );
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
