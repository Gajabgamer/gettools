// Run scripts/test-voice.mjs first to prepare the English recording.
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const host = process.env.VOICE_HOST || 'http://localhost:8827';
const browser = await chromium.launch({
  channel: 'chromium',
  headless: true,
  args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream']
});
try {
  const ctx = await browser.newContext({
    permissions: ['microphone'],
    viewport: { width: 1440, height: 900 }
  });
  if (process.env.VOICE_FIXTURES)
    await ctx.route('https://huggingface.co/**', (r) => {
      const key = r.request().url().split('/').at(-1);
      return r.fulfill({
        body: readFileSync(
          'build/' + (key === 'en-ru-uk.tzf.gz' ? 'en.gz' : key)
        ),
        headers: { 'access-control-allow-origin': '*' }
      });
    });
  const p = await ctx.newPage();
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('console', (e) => {
    if (e.type() === 'error') console.log('error', e.text().slice(0, 150));
  });
  p.setDefaultTimeout(12000);
  p.on('dialog', (dialog) => dialog.accept());
  const selector = 'iframe[title="Voice workspace"]';
  const frame = p.locator('.voice-ui.website');
  const screen = async (s) => {
    await p.waitForTimeout(450);
    await p.screenshot({ path: 'build/' + s + '.png' });
  };
  const fit = async () => {
    assert.ok(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth
      ),
      'page overflow'
    );
    assert.equal(await p.locator(selector).count(), 0);
    assert.ok(
      await frame.evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
      'tool overflow'
    );
    assert.equal(await p.locator('main h1').count(), 1);
    assert.ok(await p.locator('main h1').isVisible());
    assert.ok(
      await p.getByRole('heading', { name: 'How to use', exact: true }).count()
    );
    assert.ok(
      await p
        .getByRole('heading', { name: 'Related Tools', exact: true })
        .count()
    );
  };
  await p.goto(host + '/voice', { waitUntil: 'domcontentloaded' });
  await frame
    .locator('#language option')
    .first()
    .waitFor({ state: 'attached' });
  await screen('desktop');
  assert.equal(await frame.locator('header h1').innerText(), 'Voice');
  assert.ok((await frame.locator('header').boundingBox()).y < 112);
  assert.ok(await frame.locator('header #manage').isVisible());
  assert.equal(await p.locator('main iframe').count(), 0);
  assert.ok(
    await p
      .getByRole('button', { name: 'Share Voice', exact: true })
      .isVisible()
  );
  await frame.locator('#manage').click();
  await frame.locator('#manager[open]').waitFor();
  await frame.locator('#close').click();
  await p.setViewportSize({ width: 390, height: 844 });
  await screen('voice-mobile');
  assert.ok(await frame.locator('header #vault').isVisible());
  await p.setViewportSize({ width: 1440, height: 900 });
  assert.equal(
    await frame
      .locator('#voice')
      .evaluate(
        (e) => getComputedStyle(e).gridTemplateColumns.split(' ').length
      ),
    3
  );
  assert.equal(
    await p.locator('link[rel=canonical]').first().getAttribute('href'),
    'https://toolso.me/voice'
  );
  await fit();
  await frame.locator('#file').setInputFiles('build/sample.wav');
  await frame.locator('#go').click();
  await frame
    .locator('#output')
    .waitFor({ timeout: 155000 })
    .catch(async (e) => {
      await screen('problem');
      console.log(await frame.innerText());
      throw e;
    });
  await frame.locator('#store').click();
  await frame.locator('#sessionName').fill('Weekly planning');
  await frame.locator('#yesSave').click();
  await frame.locator('#sessions .entry').waitFor();
  await frame.locator('#new').click();
  await frame.locator('#sessions .entry button').first().click();
  await frame.locator('#output').waitFor();
  await p.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
  await screen('desktop-loaded');
  await frame.locator('#record').click();
  assert.ok(await frame.locator('#output').isHidden());
  await frame.locator('#upload').click();
  await frame.locator('#output').waitFor();
  for (const w of [1280, 1024, 880, 800, 768, 400, 320]) {
    await p.setViewportSize({ width: w, height: 844 });
    await p.waitForTimeout(200);
    await fit();
    if (w === 400) {
      await screen('mobile-out');
      await frame.locator('#vault').click();
      await frame.locator('#phoneSessions .entry').waitFor();
      await frame.locator('#dismiss').click();
      await p.reload({ waitUntil: 'domcontentloaded' });
      await frame.locator('#vault').click();
      await frame.locator('#phoneSessions .entry button').first().click();
      await frame.locator('#output').waitFor();
      assert.match(await frame.locator('#rows').innerText(), /voice recorder/i);
    }
  }
  console.log(
    'Voice, local save and restore, 8 desktop & mobile widths passed'
  );
  await p.setViewportSize({ width: 390, height: 844 });
  await p.goto(host + '/audio/speech-to-text');
  await frame
    .locator('#record[aria-pressed="true"]')
    .waitFor({ state: 'attached' });
  await screen('phone-mic');
  await fit();
  await frame.locator('#go').click();
  await frame.locator('#stop').waitFor();
  await screen('recording');
  await frame.locator('#stop').click({ delay: 700 });
  await frame.locator('#track').waitFor();
  console.log('Mic OK');
  await p.goto(host + '/string/indian-transliterator');
  await frame.locator('#sample').click();
  await fit();
  await p.waitForTimeout(500);
  console.log('Transliterator', await frame.locator('#roman').inputValue());
  const insertTranscript = async (studio) => {
    await studio.locator('#record[aria-pressed="true"]').waitFor();
    await studio.locator('#file').setInputFiles('build/sample.wav');
    await studio.locator('#go').click();
    await studio.locator('#output').waitFor({ timeout: 45000 });
    await studio.locator('#insert').click();
    await p.waitForFunction(() =>
      Array.from(document.querySelectorAll('input,textarea')).some((el) =>
        el.value.includes('voice recorder')
      )
    );
  };
  await p.goto(host + '/relay/app');
  await p.getByRole('button', { name: 'Voice', exact: true }).click();
  await insertTranscript(p.frameLocator('iframe[title="Voice draft"]'));
  console.log('Relay OK');
  await p.goto(host + '/desk/app#tasks');
  await p.getByRole('button', { name: 'Dictate', exact: true }).first().click();
  await insertTranscript(p.frameLocator(selector));
  console.log('Desk OK');
  await p.setViewportSize({ width: 1440, height: 900 });
  await p.goto(host + '/audio/audio-to-text');
  await frame
    .locator('#language option')
    .first()
    .waitFor({ state: 'attached' });
  await screen('audio-desktop');
  assert.ok(await frame.locator('#library').isHidden());
  await fit();
  for (const [path, active] of [
    ['/video/video-to-text', '#upload'],
    ['/video/subtitle-editor', '#captions'],
    ['/video/subtitle-generator', '#captions'],
    ['/audio/voice-recorder', '#record'],
    ['/audio/language-detector', '#manage']
  ]) {
    await p.setViewportSize({ width: 390, height: 844 });
    await p.goto(host + path, { waitUntil: 'domcontentloaded' });
    await frame
      .locator('#language option')
      .first()
      .waitFor({ state: 'attached' });
    await frame.locator(active).waitFor({ state: 'attached' });
    if (active !== '#manage')
      assert.equal(
        await frame.locator(active).getAttribute('aria-pressed'),
        'true'
      );
    await fit();
    await screen(path.split('/').at(-1));
    if (path.endsWith('voice-recorder')) {
      assert.equal(await frame.locator('#language').inputValue(), 'none');
      await frame.locator('#go').click();
      await frame.locator('#stop').click({ delay: 700 });
      await frame.locator('#saveAudio').waitFor();
    }
    assert.doesNotMatch(
      await p.locator('body').innerText(),
      /Select or drop your audio source file/
    );
  }
  console.log('8 Voice tool routes and no-model recorder OK');
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
