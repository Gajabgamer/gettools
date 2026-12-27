import { chromium, expect } from '@playwright/test';
import JSZip from 'jszip';
import { readFile, mkdtemp, rm, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
const temp = await mkdtemp(path.join(os.tmpdir(), 'sticky-play-'));
const dir = path.join(temp, 'toolsome-sticky-notes');
const zip = await JSZip.loadAsync(
  await readFile('build/toolsome-sticky-notes-local.zip')
);
let ctx, server, pin, secureOrigin;
if (process.env.LOCAL_TLS) {
  const { execFileSync } = await import('node:child_process');
  const { X509Certificate, createHash } = await import('node:crypto');
  const { createServer } = await import('node:https');
  const { stickyPlayer } = await import('../worker/sticky-player.js');
  const key = path.join(temp, 'key.pem'),
    cert = path.join(temp, 'cert.pem');
  execFileSync(
    process.env.LOCAL_TLS,
    [
      'req',
      '-x509',
      '-nodes',
      '-newkey',
      'rsa:2048',
      '-keyout',
      key,
      '-out',
      cert,
      '-days',
      '1',
      '-subj',
      '/CN=localhost',
      '-addext',
      'subjectAltName=DNS:localhost'
    ],
    { stdio: 'ignore' }
  );
  const raw = await readFile(cert);
  pin = createHash('sha256')
    .update(
      new X509Certificate(raw).publicKey.export({ format: 'der', type: 'spki' })
    )
    .digest('base64');
  server = createServer(
    { cert: raw, key: await readFile(key) },
    async (q, r) => {
      if (q.url !== '/extensions/sticky-player') {
        r.writeHead(404);
        r.end();
        return;
      }
      const out = stickyPlayer();
      r.writeHead(200, Object.fromEntries(out.headers));
      r.end(await out.text());
    }
  );
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  secureOrigin = 'https://localhost:' + server.address().port;
}
try {
  for (const entry of Object.values(zip.files)) {
    if (entry.dir) continue;
    const f = path.resolve(temp, entry.name);
    if (!f.startsWith(dir + path.sep)) throw Error('path');
    await mkdir(path.dirname(f), { recursive: true });
    const buf = await entry.async('nodebuffer');
    await writeFile(
      f,
      secureOrigin && f.endsWith('files.js')
        ? buf.toString().replaceAll('http://localhost:8794', secureOrigin)
        : buf
    );
  }
  ctx = await chromium.launchPersistentContext(path.join(temp, 'profile'), {
    headless: true,
    channel: 'chromium',
    args: [
      ...(pin ? ['--ignore-certificate-errors-spki-list=' + pin] : []),
      '--load-extension=' + dir,
      '--disable-extensions-except=' + dir
    ]
  });
  ctx.setDefaultTimeout(8500);
  let hits = 0;
  ctx.on('request', (r) => {
    if (/youtube(-nocookie)?\.com\//.test(r.url())) hits++;
    if (r.url().includes('youtube-nocookie.com/embed/'))
      console.log('Referer', r.headers().referer);
  });
  const p = ctx.pages()[0];
  p.on('console', (m) => {
    if (m.type() === 'error') console.log(m.text().slice(0, 150));
  });
  await p.goto(
    'chrome-extension://nbmaahjadljjfedhbpgjkonehinpgppj/popup.html'
  );
  const url = 'https://youtu.be/M7lc1UVf-VE?t=12s';
  p.on('pageerror', (err) => console.log(err.message));
  await expect(p.locator('#new')).toBeEnabled();
  await p.locator('#editor').fill(url);
  await expect(p.locator('#notes .item')).toHaveCount(1);
  await p.waitForTimeout(500);
  await p.getByRole('button', { name: 'Read note' }).click();
  await expect(p.locator('.ns-play')).toBeVisible();
  if (hits) throw Error('unexpected provider traffic');
  async function play(page, label) {
    await expect(page.locator('.ns-watch').first()).toHaveAttribute(
      'href',
      'https://www.youtube.com/watch?v=M7lc1UVf-VE&t=12'
    );
    await page.locator('.ns-play').first().click();
    const video = () =>
      page
        .frames()
        .find((f) => f.url().includes('youtube-nocookie.com/embed/'));
    await expect.poll(() => !!video(), { timeout: 15000 }).toBe(true);
    const f = video();
    const position = () =>
      f.evaluate(() => document.querySelector('video')?.currentTime || 0);
    try {
      await f.locator('video').waitFor({ timeout: 15000 });
      await f.evaluate(() => {
        document.querySelector('video').muted = true;
      });
      if (await f.evaluate(() => document.querySelector('video').paused))
        await f
          .locator('.ytp-large-play-button,.ytp-play-button')
          .filter({ visible: true })
          .first()
          .click({ timeout: 4000 })
          .catch(() => {});
      await expect.poll(position, { timeout: 23000 }).toBeGreaterThan(11);
      const start = await position();
      await expect
        .poll(position, { timeout: 10000 })
        .toBeGreaterThan(start + 1.4);
      console.log(label, 'Playback advanced', start, await position());
      await f.locator('video').hover({ force: true });
      await f
        .locator('.ytp-fullscreen-button')
        .first()
        .click({ timeout: 4000, force: true })
        .catch(() => {});
      await page.waitForTimeout(600);
      if (!(await f.evaluate(() => !!document.fullscreenElement)))
        await f
          .evaluate(() => document.querySelector('video').requestFullscreen())
          .catch((e) => console.log(e.message));
      await expect
        .poll(() => f.evaluate(() => !!document.fullscreenElement))
        .toBe(true);
      console.log(
        'Fullscreen',
        await page.evaluate(() => !!document.fullscreenElement),
        await f.evaluate(() => [
          document.fullscreenEnabled,
          !!document.fullscreenElement
        ])
      );
      await page.evaluate(
        () => document.fullscreenElement && document.exitFullscreen()
      );
      await f.evaluate(() => document.querySelector('video').pause());
    } catch (err) {
      console.log(
        await f.evaluate(() => document.body.innerText.slice(0, 260))
      );
      throw err;
    }
  }
  await play(p, 'Extension');
  if (await p.locator('.ns-expanded').count())
    await p.getByRole('button', { name: 'Close viewer' }).click();
  const opened = ctx.waitForEvent('page', { timeout: 16000 });
  opened.catch(() => {});
  await p.waitForTimeout(450);
  await p.locator('#more').click();
  await p.getByText('Open in regular window', { exact: true }).click();
  await expect(p.locator('#message')).toBeHidden();
  const win = await opened;
  await win.setViewportSize({ width: 384, height: 380 });
  await play(win, 'Floating');
  if (process.env.DESK_TEST) {
    for (const width of [1100, 390]) {
      const desk = await ctx.newPage();
      await desk.setViewportSize({ width, height: 840 });
      await desk.goto('http://localhost:8794/extensions/desk?app=1#notes', {
        waitUntil: 'domcontentloaded'
      });
      await desk.getByRole('button', { name: 'New note', exact: true }).click();
      await desk.getByLabel('Note', { exact: true }).fill(url);
      await desk.getByRole('button', { name: 'Read note' }).click();
      await play(desk, 'Desk ' + width);
      await desk.close();
    }
  }
} finally {
  await ctx?.close();
  server?.close();
  await rm(temp, { recursive: true, force: true, maxRetries: 4 });
}
