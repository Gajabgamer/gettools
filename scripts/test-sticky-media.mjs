import { chromium, expect } from '@playwright/test';
import { PDFDocument } from 'pdf-lib';
import assert from 'node:assert/strict';
const b = await chromium.launch({ channel: 'chromium' });
const p = await b.newPage();
const btn = (name) => p.getByRole('button', { name, exact: true });
const add = (name, mimeType, buffer) =>
  p.locator('.nf input[type=file]').setInputFiles({ name, mimeType, buffer });
p.setDefaultTimeout(6000);
let contacts = 0;
await p.route(
  /https:\/\/(?:www.youtube-nocookie.com|player.vimeo.com)\//,
  (r) => {
    contacts++;
    return r.fulfill({ body: 'Mock playback', contentType: 'text/html' });
  }
);
try {
  await p.goto(
    'http://localhost:' +
      Number(process.env.STICKY_TEST_PORT || 8794) +
      '/extensions/desk?app=1#notes',
    {
      waitUntil: 'domcontentloaded'
    }
  );
  await btn('New note').click();
  const note = p.getByLabel('Note', { exact: true });
  await note.fill('Reference');
  const doc = await PDFDocument.create();
  for (const line of ['Getting started', 'Try it'])
    doc.addPage([400, 160]).drawText(line, { x: 25, y: 85 });
  await add('Guide.pdf', 'application/pdf', Buffer.from(await doc.save()));
  await expect(p.locator('.nf .ns-foot')).toContainText('1 / 2');
  await btn('Next page').click();
  await expect(p.locator('.nf .ns-foot')).toContainText('2 / 2');
  const video = await p.evaluate(async () => {
    const canvas = document.createElement('canvas'),
      ctx = canvas.getContext('2d');
    const stream = canvas.captureStream(10);
    const recorder = new MediaRecorder(stream, {
      mimeType: 'video/webm;codecs=vp8'
    });
    const data = [];
    recorder.ondataavailable = (e) => data.push(e.data);
    const done = new Promise((resolve) => (recorder.onstop = resolve));
    recorder.start();
    for (let i = 0; i < 18; i++) {
      ctx.fillStyle = i % 2 ? '#215' : '#670';
      ctx.fillRect(0, 0, 300, 150);
      stream.getVideoTracks()[0].requestFrame();
      await new Promise((r) => setTimeout(r, 120));
    }
    recorder.stop();
    await done;
    stream.getTracks().forEach((t) => t.stop());
    return Array.from(new Uint8Array(await new Blob(data).arrayBuffer()));
  });
  await add('Clip.webm', 'video/webm', Buffer.from(video));
  const clip = p.locator('.nf video');
  await expect(clip).toBeVisible();
  await clip.evaluate((v) => v.play());
  await expect
    .poll(() => clip.evaluate((v) => v.currentTime))
    .toBeGreaterThan(0);
  await btn('File options').last().click();
  await btn('Place at cursor').click();
  assert.match(await note.inputValue(), /\[\[media:[0-9a-f-]{36}\]\]/);
  p.once('dialog', (d) => d.accept());
  await btn('Remove Guide.pdf').click();
  await expect(p.locator('.nf-item')).toHaveCount(1);
  await note.fill((await note.inputValue()) + '\nhttps://vimeo.com/12345');
  await btn('Read note').click();
  await expect(clip).toBeVisible();
  await expect(p.locator('.nf .ns-hint')).toHaveCount(0);
  assert.equal(contacts, 0);
  await btn('Play video in note').click();
  await expect.poll(() => contacts).toBe(1);
  console.log(
    'Passed 2-page PDF, local WebM playback, durable media placement, opt-in embedded video with mocked provider.'
  );
} catch (e) {
  console.log((await p.locator('body').innerText()).slice(-600));
  throw e;
} finally {
  await b.close();
}
