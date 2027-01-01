import { chromium } from 'playwright';
import { resolve } from 'node:path';
import assert from 'node:assert/strict';
const names = [
  'online-clipboard',
  'quicksnap',
  'quickresize',
  'smarttab',
  'cleanread'
];
const paths = names.map((n) => resolve('build/relay/toolsome-' + n)).join(',');
const laptop = await chromium.launchPersistentContext('', {
  channel: 'chromium',
  headless: true,
  args: ['--disable-extensions-except=' + paths, '--load-extension=' + paths],
  viewport: { width: 1100, height: 720 }
});
const errors = [];
laptop.setDefaultTimeout(6500);
laptop.on('page', (page) =>
  page.on('pageerror', (e) => errors.push(e.message))
);
const directory = await laptop.newPage();
const ids = {};
let uploads = 0;
laptop.on('request', (req) => {
  if (req.url().includes('/api/clip') || req.url().includes('/api/relay'))
    uploads++;
});
try {
  await directory.goto('chrome://extensions/');
  await directory.locator('extensions-item').first().waitFor();
  for (const item of await directory.locator('extensions-item').all()) {
    const title = await item.locator('#name').textContent();
    for (const name of [
      'Relay',
      'QuickSnap',
      'QuickResize',
      'SmartTab',
      'CleanRead'
    ])
      if (title.includes(name)) ids[name] = await item.getAttribute('id');
  }
  assert.equal(Object.keys(ids).length, 5);
  const app = (name) => 'chrome-extension://' + ids[name] + '/';
  const toolbar = await laptop.newPage();
  await toolbar.goto(app('Relay') + 'popup.html');
  await toolbar.fill('#text', 'Unsaved message');
  const source = await laptop.newPage();
  await source.goto('http://localhost:8806/relay/app');
  await source.fill('#text', 'A local lecture slide');
  await source.bringToFront();
  const sw = laptop.serviceWorkers().find((s) => s.url().includes(ids.Relay));
  assert(sw);
  const capture = await sw.evaluate(async () =>
    Snap.capture().catch((e) => e.message)
  );
  console.log('Real capture:', capture.startsWith('data:') ? 'ok' : capture);
  const sample = capture.startsWith('data:')
    ? capture
    : 'data:image/png;base64,' + (await source.screenshot()).toString('base64');
  await toolbar.bringToFront();
  const blocked = await toolbar.evaluate(() =>
    Snap.capture().then(
      () => false,
      () => true
    )
  );
  assert.equal(blocked, true);
  const editorPromise = laptop.waitForEvent('page');
  await toolbar.evaluate(async (data) => {
    await openDraft({ snap: await (await fetch(data)).blob() });
  }, sample);
  const editor = await editorPromise;
  await editor.locator('canvas').waitFor();
  const drag = async (x, y, w, h) => {
    const c = await editor.locator('canvas').boundingBox();
    await editor.mouse.move(c.x + x * c.width, c.y + y * c.height);
    await editor.mouse.down();
    await editor.mouse.move(c.x + (x + w) * c.width, c.y + (y + h) * c.height, {
      steps: 5
    });
    await editor.mouse.up();
  };
  await drag(0.2, 0.1, 0.5, 0.5);
  assert.equal(await editor.locator('canvas').evaluate((c) => c.width), 550);
  await editor.click('#redact');
  await drag(0.1, 0.1, 0.3, 0.3);
  assert.equal(
    await editor
      .locator('canvas')
      .evaluate((c) => c.getContext('2d').getImageData(100, 90, 1, 1).data[0]),
    15
  );
  await editor.click('#arrow');
  await drag(0.1, 0.7, 0.8, 0.1);
  await editor.click('#undo');
  await editor.click('#smaller');
  await editor.click('#use');
  await editor.locator('.thumb').waitFor();
  assert.equal(await editor.inputValue('#text'), 'Unsaved message');
  await editor.click('[title="Edit"]');
  await editor.locator('canvas').waitFor();
  await editor.keyboard.press('Escape');
  assert.equal(await editor.locator('.thumb').count(), 1);
  assert.equal(uploads, 0);
  console.log(
    'crop, redaction, arrow, undo, resize, cancel, draft handoff passed'
  );
  await editor.click('#settings');
  for (const name of ['QuickSnap', 'QuickResize', 'SmartTab', 'CleanRead']) {
    const companion = await laptop.newPage();
    await companion.goto(
      app(name) + (name === 'QuickSnap' ? 'editor.html' : 'popup.html')
    );
    await companion.locator('#send-relay').waitFor();
    const secret = await editor.evaluate(async () => {
      const secret = randomID();
      await storage.set(
        'connector',
        { secret, until: Date.now() + 30000 },
        true
      );
      return secret;
    });
    if (name === 'QuickSnap') {
      const next = laptop.waitForEvent('page');
      await companion.click('#send-relay');
      await companion.fill('dialog input', ids.Relay + '.' + secret);
      await companion.click('dialog .primary');
      const draft = await next;
      await draft.getByText(/Draft from Toolsome QuickSnap/).waitFor();
      await draft.locator('.thumb').waitFor();
      await draft.close();
      await companion.close();
      console.log('QuickSnap connected through dialog and image draft opened');
      continue;
    }
    const payload = await companion.evaluate(
      async ({ id, secret, name }) => {
        const { grant } = await chrome.runtime.sendMessage(id, {
          action: 'link',
          secret,
          name
        });
        if (!grant) throw Error('Link rejected');
        const reuse = await chrome.runtime.sendMessage(id, {
          action: 'link',
          secret,
          name
        });
        if (reuse.grant) throw Error('Reused connector');
        await chrome.storage.local.set({ relayAccess: { id, grant } });
        return { id, grant };
      },
      { id: ids.Relay, secret, name }
    );
    const next = laptop.waitForEvent('page');
    await companion.evaluate(
      async ({ id, grant }) =>
        chrome.runtime.sendMessage(id, {
          action: 'draft',
          grant,
          text: 'https://example.org/'
        }),
      payload
    );
    const draft = await next;
    await draft.getByText('Draft from ' + name, { exact: false }).waitFor();
    await draft.close();
    await companion.close();
    console.log(name, 'connected, reviewed, one-use access passed');
  }
  assert.equal(uploads, 0);
  assert.deepEqual(errors, []);
} finally {
  await laptop.close();
}
