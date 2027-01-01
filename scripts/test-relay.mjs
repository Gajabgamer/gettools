import { chromium } from 'playwright';
import { resolve } from 'node:path';
import assert from 'node:assert/strict';
const site = 'http://localhost:8806/relay/app';
const ext = resolve('build/relay/toolsome-online-clipboard'),
  snap = resolve('build/relay/toolsome-quicksnap');
const laptop = await chromium.launchPersistentContext('', {
  channel: 'chromium',
  headless: true,
  args: [
    '--disable-extensions-except=' + ext + ',' + snap,
    '--load-extension=' + ext + ',' + snap
  ],
  viewport: { width: 1152, height: 740 }
});
const browser = await chromium.launch({ channel: 'chromium', headless: true });
const phone = await browser.newContext({
  viewport: { width: 390, height: 844 },
  isMobile: true,
  hasTouch: true
});
const client = await laptop.newPage(),
  mobile = await phone.newPage(),
  stranger = await browser.newPage();
const errors = [];
let extensionID;
function track(page) {
  page.setDefaultTimeout(7000);
  page.on('pageerror', (e) => {
    errors.push(e.message);
    console.error(e.message);
  });
  page.on('console', (m) => {
    if (m.type() === 'error') console.log(m.text().slice(0, 120));
  });
  page.on('response', (res) => {
    if (res.status() >= 400) console.log(res.status(), res.url().split('?')[0]);
  });
}
const click = (page, text) =>
  page.getByRole('button', { name: text, exact: true }).first().click();
const shown = (page, text) =>
  page.getByText(text, { exact: false }).first().waitFor();
const shot = (page, name) =>
  page.screenshot({ path: 'build/relay/' + name + '.png' });
try {
  [client, mobile, stranger].forEach(track);
  const sw =
    laptop.serviceWorkers()[0] ||
    (await laptop.waitForEvent('serviceworker', { timeout: 6000 }));
  extensionID = new URL(sw.url()).host;
  const popup = 'chrome-extension://' + extensionID + '/popup.html';
  await client.goto(popup);
  await client.waitForTimeout(400);
  await client.locator('main').screenshot({ path: 'build/relay/send.png' });
  await click(client, 'Pair device');
  await click(client, 'Create pairing QR');
  await shown(client, 'Scan with your');
  const invite = await client.evaluate(() => currentPair);
  const url =
    site + '#pair=' + [invite.id, invite.ticket, invite.key].join('.');
  await mobile.goto(url);
  await click(mobile, 'Review connection');
  await shown(mobile, 'Confirm pairing');
  await shot(mobile, 'confirm');
  await client.evaluate(() => checkPair(currentPair));
  assert.equal(
    await client.locator('.pin').textContent(),
    await mobile.locator('.pin').textContent()
  );
  await click(client, 'Confirm pairing');
  await shown(client, 'Waiting for confirmation');
  await stranger.goto(url);
  await click(stranger, 'Review connection');
  await shown(stranger, 'Invitation used');
  await click(mobile, 'Confirm pairing');
  await shown(mobile, 'Connected to');
  await shown(client, 'Connected to');
  console.log('mutual pairing and replay protection passed');
  await client.reload();
  await shown(client, 'Send to My phone');
  const authTests = await client.evaluate(async () => {
    const pair = (await pairs())[0];
    const id = randomID();
    const send = () =>
      sendPrivate(pair, id, 'Check duplicates', [], '15m', false);
    await Promise.all([send(), send()]);
    const { messages } = await relay(pair, 'status');
    const code = async (f) => {
      try {
        await f();
        return 200;
      } catch (e) {
        return e.status;
      }
    };
    const denied = await code(() => relay(pair, 'open', { id }));
    await relay(pair, 'cancel', { id });
    return [
      messages.length,
      denied,
      (await relay(pair, 'status')).messages.length,
      await code(send)
    ];
  });
  assert.deepEqual(authTests, [1, 403, 0, 409]);
  console.log('idempotent retries, sender exclusion and cancellation passed');
  await client.fill('#text', 'From my laptop');
  await client.locator('#fileInput').setInputFiles([
    {
      name: 'sample.pdf',
      mimeType: 'application/pdf',
      buffer: Buffer.alloc(450000, 12)
    }
  ]);
  await client.locator('main').screenshot({ path: 'build/relay/paired.png' });
  await phone.setOffline(true);
  await click(client, 'Send to My phone');
  await shown(client, 'Sent to My phone');
  await phone.setOffline(false);
  await mobile.reload();
  await mobile.click('#inboxTab');
  await shown(mobile, 'Open');
  const denied = await stranger.evaluate(async (id) => {
    try {
      await relay({ id, token: randomID() }, 'status');
    } catch (e) {
      return e.status;
    }
  }, invite.id);
  assert.equal(denied, 403);
  await shot(mobile, 'inbox');
  await click(mobile, 'Open');
  await shown(mobile, 'From my laptop');
  await shown(mobile, 'sample.pdf');
  console.log(
    'offline delivery, multi-chunk file and third party isolation passed'
  );
  await click(mobile, 'Send');
  await mobile.fill('#text', 'Reply from phone');
  await mobile.locator('#privacy summary').click();
  await mobile.check('#once');
  await mobile.click('#send');
  await shown(mobile, 'Sent to My computer');
  await client.click('#inboxTab');
  await shown(client, 'Open');
  await click(client, 'Open');
  await shown(client, 'Reply from phone');
  await click(client, 'Back to inbox');
  await shown(client, 'All caught up');
  console.log('reverse and single use delivery passed');
  await click(client, 'Send');
  await client.click('#destination');
  await click(client, 'One-time transfer');
  await client.fill('#text', 'My private note');
  await client.locator('#privacy summary').click();
  await client.check('#encrypt');
  await client.locator('#fileInput').setInputFiles([
    {
      name: 'report.pdf',
      mimeType: 'application/pdf',
      buffer: Buffer.alloc(520, 1)
    },
    { name: 'list.txt', mimeType: 'text/plain', buffer: Buffer.from('list') }
  ]);
  await client.click('#send');
  await shown(client, 'Scan or share');
  const link = await client.evaluate(
    async () => (await storage.get('recentClips', true))[0].shareLink
  );
  await mobile.click('#inboxTab');
  await mobile.fill('#code', link);
  await click(mobile, 'Retrieve');
  await shown(mobile, 'My private note');
  await shown(mobile, 'report.pdf');
  await shown(mobile, 'list.txt');
  await click(mobile, 'Delete now');
  await shown(mobile, 'Transfer deleted');
  console.log('encrypted one-time link and attachments passed');
  await client.click('#sendTab');
  await client.fill('#text', 'PIN test');
  await client.uncheck('#encrypt');
  await client.click('#send');
  await client.locator('.pin').waitFor();
  await mobile.fill('#code', await client.locator('.pin').textContent());
  await click(mobile, 'Retrieve');
  await shown(mobile, 'PIN test');
  await client.click('#sendTab');
  await client.fill('#text', 'Too many files');
  await client.locator('#fileInput').setInputFiles(
    Array.from({ length: 4 }, (_, i) => ({
      name: 'test' + i + '.txt',
      mimeType: 'text/plain',
      buffer: Buffer.from('x')
    }))
  );
  await shown(client, 'Choose up to 3 files');
  await client
    .locator('#fileInput')
    .setInputFiles([
      { name: 'bad.html', mimeType: 'text/html', buffer: Buffer.from('x') }
    ]);
  await shown(client, 'file type is blocked');
  await client.locator('#fileInput').setInputFiles([
    {
      name: 'big.pdf',
      mimeType: 'application/pdf',
      buffer: Buffer.alloc(5242881, 1)
    }
  ]);
  await shown(client, 'non-empty file up to 5 MB');
  await client.click('#settings');
  await client.locator('button[title="Rename My phone"]').click();
  await client.fill('.deviceDialog input', 'Spare phone');
  await click(client, 'Save');
  await client.locator('button[title="Remove Spare phone"]').click();
  await click(client, 'Disconnect');
  await shown(client, 'Pair your phone');
  await mobile.evaluate(() => refresh());
  await mobile.click('#sendTab');
  await shown(mobile, 'Choose a device');
  console.log('PIN and revocation passed');
  assert.deepEqual(errors, []);
} catch (e) {
  for (const p of [client, mobile, stranger])
    console.log(
      (
        await p
          .locator('body')
          .innerText()
          .catch(() => '')
      ).slice(0, 300)
    );
  throw e;
} finally {
  await laptop.close();
  await browser.close();
}
