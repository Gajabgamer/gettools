import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { readFileSync, existsSync, mkdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
// On other systems place an English sample containing "voice recorder" here.
if (!existsSync('build/sample.wav')) {
  mkdirSync('build', { recursive: true });
  if (process.platform !== 'win32')
    throw Error(
      'Create build/sample.wav containing "voice recorder" to run this test'
    );
  execFileSync('powershell.exe', [
    '-NoProfile',
    '-Command',
    `
  Add-Type -AssemblyName System.Speech
  $speaker = New-Object System.Speech.Synthesis.SpeechSynthesizer
  $speaker.Rate = -2
  $speaker.SetOutputToWaveFile((Join-Path (Get-Location) 'build/sample.wav'))
  $speaker.Speak('Good morning. This is a test of the voice recorder. Please remember to bring your books to school tomorrow.')
  $speaker.Dispose()
 `
  ]);
}
const host = process.env.VOICE_HOST || 'http://localhost:8827';
const root = host + '/voice/studio.html';
const browser = await chromium.launch({
  channel: 'chromium',
  headless: true,
  args: [
    '--use-fake-device-for-media-stream',
    '--use-fake-ui-for-media-stream',
    '--use-file-for-fake-audio-capture=' +
      resolve('build/sample.wav') +
      '%noloop'
  ]
});
try {
  const ctx = await browser.newContext({
    permissions: ['microphone'],
    viewport: { width: 1080, height: 900 },
    acceptDownloads: true
  });
  const page = await ctx.newPage(),
    errors = [],
    network = [];
  page.setDefaultTimeout(18000);
  page.on('pageerror', (e) => {
    errors.push(e.message);
    console.log(e.message);
  });
  page.on('console', (m) => {
    if (m.type() === 'error') console.log(m.text().slice(0, 130));
  });
  ctx.on('request', (r) => {
    if (r.url().startsWith('http'))
      network.push([
        r.method(),
        new URL(r.url()).hostname,
        new URL(r.url()).pathname
      ]);
  });
  if (process.env.VOICE_FIXTURES)
    await ctx.route('https://huggingface.co/**', (route) => {
      const file = route.request().url().split('/').pop();
      return route.fulfill({
        body: readFileSync(
          'build/' + (file === 'en-ru-uk.tzf.gz' ? 'en.gz' : file)
        ),
        headers: { 'Access-Control-Allow-Origin': '*' }
      });
    });
  await page.goto(root);
  await page.locator('#language option').first().waitFor({ state: 'attached' });
  await page.screenshot({ path: 'build/home.png' });
  await page.locator('#file').setInputFiles('build/sample.wav');
  await page.click('#go');
  await page.waitForFunction(
    () =>
      !document.querySelector('#output').hidden ||
      document.querySelector('#status').classList.contains('error'),
    null,
    { timeout: 170000 }
  );
  console.log(
    'Transcript',
    await page.innerText('#rows'),
    await page.innerText('#status')
  );
  assert.match(await page.innerText('#rows'), /voice recorder/i);
  await page.screenshot({ path: 'build/transcript.png', fullPage: true });
  await page.getByRole('button', { name: 'SRT', exact: true }).click();
  const got = page.waitForEvent('download');
  await page.click('#save');
  assert.match(
    readFileSync(await (await got).path(), 'utf8'),
    /00:00:\d\d,\d{3} --> /
  );
  await page.click('#edit');
  await page.locator('#rows textarea').first().fill('Welcome!');
  await page.click('#edit');
  await page.fill('#search', 'welcome');
  assert.equal(await page.locator('#rows > div').count(), 1);
  await page.fill('#search', '');
  for (const fmt of ['VTT', 'JSON', 'TXT']) {
    await page.getByRole('button', { name: fmt, exact: true }).click();
    const saved = page.waitForEvent('download');
    await page.click('#save');
    const content = readFileSync(await (await saved).path(), 'utf8');
    assert.match(content, /Welcome!/);
    if (fmt === 'VTT') assert.ok(content.startsWith('WEBVTT'));
    if (fmt === 'JSON') assert.equal(JSON.parse(content)[0].text, 'Welcome!');
  }
  console.log('Search, edit and all four export formats passed.');
  await page.selectOption('#language', 'auto');
  await page.click('#go');
  await page.locator('#prediction button').first().waitFor({ timeout: 90000 });
  console.log('Detected', await page.innerText('#prediction'));
  assert.match(
    await page.innerText('#prediction button:first-of-type'),
    /English/
  );
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await ctx.setOffline(true);
  await page.reload();
  await page.locator('#file').setInputFiles('build/sample.wav');
  await page.click('#go');
  await page.locator('#output').waitFor();
  assert.match(await page.innerText('#rows'), /voice recorder/i);
  console.log('Offline reload + transcription passed.');
  await page.goto(root + '?mode=indian-transliterator');
  await page.click('#sample');
  await page.waitForFunction(() => document.querySelector('#roman').value);
  console.log('Converted', await page.inputValue('#roman'));
  assert.equal(await page.inputValue('#roman'), 'mujhe kal office jaana hai.');
  await page.goto(root + '?mode=speech-to-text');
  await page.click('#go');
  await page.click('#stop', { timeout: 25000, delay: 10000 });
  await page.locator('#track').waitFor();
  assert.match(await page.innerText('#rows'), /voice recorder/i);
  console.log(
    'Mic',
    await page.innerText('#rows'),
    await page.innerText('#status')
  );
  for (const width of [320, 390, 768]) {
    await page.setViewportSize({ width, height: 840 });
    await page.screenshot({
      path: 'build/mobile' + width + '.png',
      fullPage: true
    });
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth
      ),
      'overflow ' + width
    );
  }
  assert.deepEqual(errors, []);
  assert.ok(
    network.every(
      ([method, domain]) =>
        method === 'GET' &&
        (domain === new URL(host).hostname ||
          domain === 'huggingface.co' ||
          domain.endsWith('.hf.co') ||
          domain.endsWith('.huggingface.co'))
    )
  );
  console.log('Only GET requests for app and model files.', network.length);
} finally {
  await browser.close();
}
