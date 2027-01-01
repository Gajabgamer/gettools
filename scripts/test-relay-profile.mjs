import { chromium } from 'playwright';
import { resolve } from 'node:path';
import assert from 'node:assert/strict';

const base = 'http://localhost:8806/relay/app';
const ext = resolve('build/relay/toolsome-online-clipboard');
const context = await chromium.launchPersistentContext('', {
  headless: true,
  channel: 'chromium',
  args: ['--load-extension=' + ext, '--disable-extensions-except=' + ext]
});
const browser = await chromium.launch({ channel: 'chromium', headless: true });
const phone = await browser.newPage({
  isMobile: true,
  hasTouch: true,
  viewport: { width: 390, height: 840 }
});
const app = await context.newPage(),
  popup = await context.newPage(),
  errors = [];
const visible = (p, text) =>
  p.getByText(text, { exact: false }).first().waitFor();
for (const page of [app, popup, phone]) {
  page.setDefaultTimeout(10000);
  page.on('pageerror', (e) => {
    errors.push(e.message);
    console.error(e.message);
  });
  page.on('console', (m) => {
    if (m.type() === 'error') console.log(m.text().slice(0, 100));
  });
}
try {
  const sw =
    context.serviceWorkers()[0] ||
    (await context.waitForEvent('serviceworker'));
  const url = new URL('popup.html', sw.url()).href;
  await popup.goto(url);
  const previous = await browser.newPage();
  await previous.goto(base);
  const old = await previous.evaluate(async () => {
    const token = randomID();
    const { keyString } = await ClipCrypto.generateClipKey();
    const { id, ticket } = await relay({ token }, 'create', {
      name: 'Desktop'
    });
    const old = { id, key: keyString, token, name: 'Previous phone' };
    const mobile = { id, token: randomID() };
    await relay(mobile, 'claim', { ticket, name: 'Previous phone' });
    await relay(old, 'approve');
    await relay(mobile, 'approve');
    return old;
  });
  await previous.close();
  await app.goto(base);
  await app.evaluate((device) => {
    localStorage.setItem('relay:devices', JSON.stringify([device]));
    localStorage.setItem('relay:destination', JSON.stringify(device.id));
  }, old);
  await app.reload();
  await visible(popup, 'Send to Previous phone');
  await app.click('#settings');
  await app.click('[title="Remove Previous phone"]');
  await app.getByRole('button', { name: 'Disconnect', exact: true }).click();
  await visible(app, 'Pair your phone');
  await app.reload();
  assert.equal(
    await app.evaluate(() => localStorage.getItem('relay:devices')),
    null
  );
  console.log(
    'Previous standalone pairing migrated and stayed disconnected after removal.'
  );

  await app.click('#settings');
  await visible(app, 'Synced with the Relay extension');
  assert.equal(
    await app.evaluate(() => document.querySelectorAll('#sendTab svg').length),
    1
  );
  await app.click('#sendTab');
  await app.click('#pair');
  await app.locator('#pairing .primary').click();
  await app.locator('img.qr').waitFor();
  assert.equal(
    await app.evaluate(() => sessionStorage.getItem('relay:pending')),
    null
  );
  const invite = await sw.evaluate(async (base) => {
    const entry = Object.entries(await chrome.storage.session.get(null)).find(
      ([key]) => key.startsWith('pending:')
    );
    const p = entry[1];
    return base + '#pair=' + [p.id, p.ticket, p.key].join('.');
  }, base);
  assert(invite.startsWith(base + '#pair='));
  await phone.goto(invite);
  await phone.getByRole('button', { name: 'Review connection' }).click();
  await visible(phone, 'Confirm pairing');
  await visible(app, 'Confirm pairing');
  await app.getByRole('button', { name: 'Confirm pairing' }).click();
  await phone.getByRole('button', { name: 'Confirm pairing' }).click();
  await visible(app, 'Connected to');
  await visible(popup, 'Send to My phone');
  assert.equal(
    await app.evaluate(() => localStorage.getItem('relay:devices')),
    null
  );
  assert.equal(await app.evaluate(async () => (await pairs()).length), 0);
  console.log(
    'Web pairing appeared in the open popup without exposing extension credentials to the page.'
  );
  await popup.fill('#text', 'Profile test');
  await popup.click('#send');
  await visible(popup, 'Sent to My phone');
  await app.click('#inboxTab');
  await app.locator('#recent summary').click();
  await app.locator('#history').getByText('To My phone').waitFor();
  await phone.click('#inboxTab');
  await phone.click('#incoming button');
  await visible(phone, 'Profile test');
  await phone.click('#sendTab');
  await phone.fill('#text', 'Phone reply');
  await phone
    .locator('#fileInput')
    .setInputFiles({
      name: 'notes.txt',
      mimeType: 'text/plain',
      buffer: Buffer.from('from phone')
    });
  await phone.click('#send');
  await visible(phone, 'Sent to');
  await popup.click('#inboxTab');
  await popup.locator('#incoming button').waitFor();
  await app.locator('#incoming button').click();
  await visible(app, 'Phone reply');
  const download = app.waitForEvent('download');
  await app.getByRole('button', { name: 'Save', exact: true }).click();
  assert.equal((await download).suggestedFilename(), 'notes.txt');
  await popup.getByText('Opened', { exact: false }).first().waitFor();
  console.log('Send, inbox, reply and read status passed.');
  await app.click('#settings');
  await app.click('[title="Rename My phone"]');
  await app.fill('.deviceDialog input', 'Travel phone');
  await app.getByRole('button', { name: 'Save', exact: true }).click();
  await popup.click('#sendTab');
  await visible(popup, 'Send to Travel phone');
  await popup.click('#destination');
  await popup.locator('#options button').first().click();
  await app.click('#sendTab');
  await visible(app, 'One-time transfer');
  const chooser = app.waitForEvent('filechooser');
  await app.click('#attach');
  await (await chooser).setFiles([]);
  await app.fill('#text', 'Temporary transfer');
  await app.click('#send');
  await app.locator('.pin').waitFor();
  await popup.click('#inboxTab');
  await popup.locator('#recent summary').click();
  await popup.locator('#history').getByText('Temporary transfer').waitFor();
  await popup.click('#history [title="Delete"]');
  await app.click('#inboxTab');
  await app
    .locator('#history')
    .getByText('Temporary transfer')
    .waitFor({ state: 'detached' });
  console.log('Name, recipient choice, recent sends and deletion passed.');
  await popup.click('#settings');
  await popup.click('[title="Remove Travel phone"]');
  await popup.getByRole('button', { name: 'Disconnect', exact: true }).click();
  await app.click('#settings');
  await visible(app, 'Pair your phone');
  await app.reload();
  await app.click('#settings');
  await visible(app, 'Pair your phone');
  assert.deepEqual(errors, []);
  console.log('Unpairing survived refresh.');
  await popup.click('#sendTab');
  await popup.click('#pair');
  await popup.locator('#pairing .primary').click();
  await popup.locator('img.qr').waitFor();
  const p = await popup.evaluate(() => currentPair);
  await phone.goto('about:blank');
  await phone.goto(base + '#pair=' + [p.id, p.ticket, p.key].join('.'));
  await phone.getByRole('button', { name: 'Review connection' }).click();
  await popup.getByRole('button', { name: 'Confirm pairing' }).click();
  await phone.getByRole('button', { name: 'Confirm pairing' }).click();
  await visible(popup, 'Connected to');
  await app.click('#sendTab');
  await visible(app, 'Send to My phone');
  await app.click('#settings');
  await app.click('[title="Remove My phone"]');
  await app.getByRole('button', { name: 'Disconnect', exact: true }).click();
  await popup.click('#settings');
  await visible(popup, 'Pair your phone');
  assert.deepEqual(errors, []);
  console.log(
    'Popup pairing visible on web, connected downloads and file chooser passed.'
  );
} catch (e) {
  for (const p of [app, popup, phone])
    console.log(
      (
        await p
          .locator('body')
          .innerText({ timeout: 1000 })
          .catch(() => '')
      ).slice(0, 220)
    );
  throw e;
} finally {
  await browser.close();
  await context.close();
}
