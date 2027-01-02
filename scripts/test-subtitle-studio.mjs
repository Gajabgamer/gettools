import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { chromium } from 'playwright';
import { parseSubtitles, subtitles } from '../public/voice/captions.js';

const srt =
  '\uFEFF1\r\n00:00:00,150 --> 00:00:01,000\r\nWelcome to\r\nour workshop.\r\n\r\n2\r\n00:00:01,200 --> 00:00:02,500\r\nFollow the steps on screen.';
const vtt =
  'WEBVTT\n\nSTYLE\n::cue { color: blue; }\n\nNOTE source\n\nspeaker\n25:10:00.200 --> 25:10:02.000 align:start\nA long clip.\n';
assert.equal(
  subtitles(parseSubtitles(vtt).rows, 'vtt', parseSubtitles(vtt).header),
  vtt
);
assert.equal(
  parseSubtitles('WEBVTT\n\n00:01.000 --> 00:02.000\nHi').rows[0].start,
  1
);
assert.throws(() => parseSubtitles('1\nbad --> 01:00.000\nTest'));
const host = process.env.VOICE_HOST || 'http://localhost:8827';
const browser = await chromium.launch({ channel: 'chromium', headless: true });
try {
  const p = await browser.newPage({ viewport: { width: 1370, height: 860 } });
  p.setDefaultTimeout(9000);
  const errors = [],
    models = [];
  p.on('pageerror', (e) => {
    console.error(e);
    errors.push(e.message);
  });
  p.on('dialog', (d) => d.accept());
  await p.route('https://huggingface.co/**', (r) => {
    const key = r.request().url().split('/').at(-1);
    models.push(key);
    if (!process.env.VOICE_FIXTURES) return r.continue();
    return r.fulfill({
      body: readFileSync(
        'build/' + (key === 'en-ru-uk.tzf.gz' ? 'en.gz' : key)
      ),
      headers: { 'access-control-allow-origin': '*' }
    });
  });
  const ui = p.locator('.voice-ui');
  const el = (id) => ui.locator('#' + id);
  const file = (name, value) =>
    el('file').setInputFiles({
      name,
      mimeType: 'text/plain',
      buffer: Buffer.from(value)
    });
  const fit = async (name) => {
    await p.waitForTimeout(250);
    await ui.screenshot({ path: 'build/' + name + '.png' });
    assert.ok(
      await ui.evaluate(
        (v) =>
          v.scrollWidth <= v.clientWidth + 1 &&
          document.documentElement.scrollWidth <= innerWidth
      ),
      name + ' overflow'
    );
  };
  const download = async () => {
    const event = p.waitForEvent('download');
    await el('cueDownload').click();
    const d = await event;
    return [d.suggestedFilename(), readFileSync(await d.path(), 'utf8')];
  };
  await p.goto(host + '/video/subtitle-editor', {
    waitUntil: 'domcontentloaded'
  });
  await el('browse').waitFor();
  assert.equal(await el('file').getAttribute('accept'), '.srt,.vtt');
  assert.ok(await el('controls').isHidden());
  await fit('subtitle-entry');
  await file('invalid.srt', 'wrong format');
  await el('status').filter({ hasText: 'Check caption' }).waitFor();
  await file('intro.srt', srt);
  await el('cueEditor').waitFor();
  assert.equal(await el('cueExit').innerText(), 'Close');
  await fit('subtitle-import');
  assert.equal(
    await el('cueOverlay').textContent(),
    'Welcome to\nour workshop.'
  );
  const first = ui.locator('.cue-row').first();
  await first.locator('textarea').fill('Hello!\nWelcome back.');
  await first.locator('input').last().fill('00:00:01.250');
  assert.ok(await el('cueDownload').isDisabled());
  await first.locator('input').last().fill('00:00:01.100');
  await el('cueDelta').fill('-1');
  await el('cueApply').click();
  assert.match(await el('cueMessage').textContent(), /before zero/);
  await el('cueDelta').fill('0.5');
  await el('cueApply').click();
  await el('cueMedia').setInputFiles('build/sample.wav');
  await p.waitForFunction(
    () => document.querySelector('#cuePlayer').readyState > 0
  );
  await ui.locator('.cue-index').last().click();
  assert.ok(
    Math.abs((await el('cuePlayer').evaluate((v) => v.currentTime)) - 1.7) <
      0.02
  );
  await el('cueStyle').click();
  await el('cueColor').selectOption('#ffe052');
  assert.equal(
    await el('cueOverlay').evaluate((v) => getComputedStyle(v).color),
    'rgb(255, 224, 82)'
  );
  await el('cueAdd').click();
  await ui.locator('.cue-row textarea').last().fill('A third caption');
  await el('cueSearch').fill('third');
  assert.equal(await ui.locator('.cue-row:visible').count(), 1);
  await el('cueSearch').fill('');
  await ui.locator('[aria-label="Remove caption 3"]').click();
  await el('cueFormat').selectOption('vtt');
  const [name, body] = await download();
  assert.equal(name, 'intro.vtt');
  assert.match(
    body,
    /WEBVTT\n\n00:00:00.650 --> 00:00:01.600\nHello!\nWelcome back\./
  );
  await p.setViewportSize({ width: 390, height: 844 });
  await fit('subtitle-phone');
  await p.setViewportSize({ width: 320, height: 700 });
  await fit('subtitle-small');
  // A local WebM fixture exercises actual video decoding without a network request.
  await p.setViewportSize({ width: 1370, height: 860 });
  await el('cueMedia').evaluate(async (input) => {
    const canvas = document.createElement('canvas');
    canvas.width = 320;
    canvas.height = 180;
    const draw = canvas.getContext('2d');
    const stream = canvas.captureStream(12);
    const recorder = new MediaRecorder(stream, { mimeType: 'video/webm' });
    const parts = [];
    recorder.ondataavailable = (e) => parts.push(e.data);
    const done = new Promise((resolve) => (recorder.onstop = resolve));
    recorder.start();
    for (let i = 0; i < 19; i++) {
      draw.fillStyle = 'rgb(20,' + (60 + i) + ',110)';
      draw.fillRect(0, 0, 320, 180);
      await new Promise((r) => setTimeout(r, 80));
    }
    recorder.stop();
    await done;
    stream.getTracks().forEach((t) => t.stop());
    const drag = new DataTransfer();
    drag.items.add(new File(parts, 'sample.webm', { type: 'video/webm' }));
    input.files = drag.files;
    input.dispatchEvent(new Event('change'));
  });
  await p.waitForFunction(
    () => document.querySelector('#cuePlayer').videoWidth === 320
  );
  await el('cuePlayer').evaluate(async (v) => {
    v.currentTime = 0;
    await v.play();
  });
  await el('cueOverlay').filter({ hasText: 'Welcome back' }).waitFor();
  await el('cuePlayer').evaluate((v) => v.pause());
  await fit('subtitle-video');
  await el('cueExit').click();
  await file('long.vtt', vtt);
  await el('cueEditor').waitFor();
  assert.deepEqual(await download(), ['long.vtt', vtt]);
  await el('cueFormat').selectOption('srt');
  assert.match(
    (await download())[1],
    /^1\n25:10:00,200 --> 25:10:02,000\nA long clip\./
  );
  assert.deepEqual(models, []);
  console.log('Editor, playback, styles and timed file conversions OK');
  await el('cueExit').click();
  await ui.locator('.cue-nav a').first().click();
  await ui
    .locator('.cue-nav a[aria-current]')
    .filter({ hasText: 'Generate subtitles' })
    .waitFor();
  assert.match(p.url(), /subtitle-generator$/);
  await p.setViewportSize({ width: 1370, height: 860 });
  await fit('subtitle-generate');
  await el('file').setInputFiles('build/sample.wav');
  await el('go').click();
  await el('cueEditor').waitFor({ timeout: 90000 });
  await fit('subtitle-generated');
  assert.ok((await first.locator('textarea').inputValue()).length > 0);
  await first.locator('textarea').fill('Updated draft');
  await el('cueExit').click();
  await el('edit').click();
  assert.equal(await first.locator('textarea').inputValue(), 'Updated draft');
  assert.match((await download())[1], /Updated draft/);
  assert.deepEqual(errors, []);
  console.log('Generated captions, editing, round trip and SRT download OK');
} finally {
  await browser.close();
}
