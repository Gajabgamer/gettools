import { chromium, expect } from '@playwright/test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
const b = await chromium.launch({
  channel: 'chromium',
  args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream']
});
const p = await b.newPage({
  viewport: { width: 1260, height: 830 },
  hasTouch: true
});
const errors = [];
p.on('pageerror', (e) => {
  errors.push(e.message);
  console.log('pageerror', e.message);
});
p.setDefaultTimeout(6500);
const btn = (name, root = p) => root.getByRole('button', { name, exact: true });
const drag = async (x, y, u, v) => {
  await p.mouse.move(x, y);
  await p.mouse.down();
  await p.mouse.move(u, v, { steps: 8 });
  await p.mouse.up();
};
const shot = async (name) =>
  p.screenshot({ path: 'build/bt-' + name + '.png', animations: 'disabled' });
const open = async () => {
  await p.goto(
    'http://localhost:' +
      (process.env.STICKY_TEST_PORT || 8798) +
      '/board#device',
    { waitUntil: 'domcontentloaded' }
  );
  await btn('Create first sticky note').waitFor({ timeout: 15000 });
};
const extra = async (name) => {
  await btn('Insert').click();
  await btn(name, p.locator('.bp-insert')).click();
  await p.locator('.bw-pop').waitFor({ state: 'detached' });
};
const menu = async (name) => {
  await btn('Board options').click();
  await p.getByRole('menuitem', { name, exact: true }).click();
};
const test = process.env.BT || 'all';
try {
  await open();
  if (test === 'denied') {
    await p.evaluate(() => {
      navigator.mediaDevices.getUserMedia = () =>
        Promise.reject(
          new DOMException('Permission denied', 'NotAllowedError')
        );
    });
    await extra('Audio');
    await btn('Record voice note').click();
    await expect(p.getByText(/Microphone unavailable/)).toBeVisible();
    await expect(p.getByText('Upload audio')).toBeVisible();
    await btn('Cancel').click();
    await expect(p.locator('[data-note-id]')).toHaveCount(0);
    console.log('Microphone denial leaves file upload available.');
  }
  if (test === 'touch') {
    await btn('Frame (F)').click();
    const cdp = await p.context().newCDPSession(p);
    const send = (type, points) =>
      cdp.send('Input.dispatchTouchEvent', {
        type,
        touchPoints: points.map((x, i) => ({ x, y: 400, id: i + 1 }))
      });
    await send('touchStart', [375]);
    await send('touchMove', [410]);
    await send('touchStart', [410, 580]);
    await send('touchMove', [380, 610]);
    await send('touchMove', [350, 640]);
    await send('touchEnd', []);
    await expect(p.locator('article[data-object=frame]')).toHaveCount(0);
    await expect
      .poll(() =>
        p
          .locator('.nw-canvas .dn-grid')
          .evaluate((el) => new DOMMatrix(getComputedStyle(el).transform).a)
      )
      .toBeGreaterThan(1.35);
    await p.keyboard.press('Escape');
    console.log('Pinch cancels the in-progress frame and zooms the canvas.');
  }
  if (test === 'plan') {
    await btn('New note').click();
    await btn('Honey note').click();
    await p.getByLabel('Note title', { exact: true }).fill('Trail map');
    await p
      .getByLabel('Note', { exact: true })
      .fill('Save the map before we lose signal.');
    await btn('Save note').click();
    await p.locator('.MuiDialog-root').waitFor({ state: 'detached' });
    await extra('Calendar');
    const cal = p.locator('.bp-cal'),
      note = p.locator('[data-note-id]').first();
    const days = cal.locator('[data-day]');
    await expect(days).toHaveCount(7);
    const destination = days.nth(3);
    const grip = note.locator('.nw-grab');
    await grip.hover();
    const origin = await note.boundingBox(),
      from = await grip.boundingBox(),
      to = await destination.boundingBox();
    await drag(from.x + 14, from.y + 12, to.x + 18, to.y + 25);
    await expect(cal.locator('.bp-ref')).toContainText('Trail map');
    const after = await note.boundingBox();
    assert(
      Math.abs(after.x - origin.x) < 1 && Math.abs(after.y - origin.y) < 1,
      'Scheduling moved the note'
    );
    await cal.locator('form input').first().fill('Pack water');
    await cal.locator('form input').first().press('Enter');
    await expect(cal.locator('.bp-task')).toHaveCount(1);
    await shot('plan');
    await cal.locator('.bp-task .bp-drag').dragTo(days.nth(4));
    await expect(days.nth(4)).toHaveAttribute('aria-pressed', 'true');
    await expect(cal.locator('.bp-task')).toHaveCount(1);
    await btn('Undo schedule', cal).click();
    await expect(cal.locator('.bp-task')).toHaveCount(0);
    await destination.click();
    await expect(cal.locator('.bp-task')).toHaveCount(1);
    const r = await btn('Resize calendar').boundingBox();
    await btn('Resize calendar').hover();
    await drag(r.x + 9, r.y + 9, r.x + 100, r.y + 110);
    await expect(days).toHaveCount(42);
    await shot('month');
    console.log(
      'Scheduled sticky in place, moved and undid task due date, resized to month.'
    );
  }
  if (['draw', 'all'].includes(test)) {
    await btn('My board').dblclick();
    const field = p.getByLabel('Board name', { exact: true });
    await field.fill('Creative week');
    await field.press('Enter');
    await expect(btn('Creative week')).toBeVisible();
    const m = () =>
      p
        .locator('.nw-canvas .dn-grid')
        .evaluate((el) => getComputedStyle(el).transform);
    const initial = await m();
    await drag(230, 160, 463, 294);
    assert.equal(await m(), initial);
    await btn('Pan (H)').click();
    await drag(230, 160, 463, 294);
    assert.notEqual(await m(), initial);
    await btn('Select (V)').click();
    await btn('Shapes').click();
    await btn('star').click();
    await p.locator('.bw-pop').waitFor({ state: 'detached' });
    await p.mouse.click(330, 223);
    await expect(p.locator('article[data-object]')).toHaveCount(0);
    await drag(448, 368, 288, 228);
    await expect(p.locator('[data-object=star]')).toHaveCount(1);
    await btn('Frame (F)').click();
    await drag(208, 180, 640, 495);
    await expect(p.locator('article[data-object=frame]')).toHaveCount(1);
    await shot('draw');
    await drag(156, 135, 710, 550);
    await expect(p.locator('article[data-selected=true]')).toHaveCount(2);
    await p.keyboard.press('Escape');
    await btn('Shapes').click();
    await btn('triangle').click();
    await p.locator('.bw-pop').waitFor({ state: 'detached' });
    await p.mouse.move(650, 300);
    await p.mouse.down();
    await p.mouse.move(920, 540);
    await p.keyboard.press('Escape');
    await p.mouse.up();
    await expect(p.locator('[data-object=triangle]')).toHaveCount(0);
    await p.reload({ waitUntil: 'domcontentloaded' });
    await expect(btn('Creative week')).toBeVisible();
    await expect(p.locator('[data-object=star]')).toBeVisible();
    console.log(
      'Select/Pan, shape draw and cancel, frame draw, marquee and rename passed.'
    );
  }
  if (['pin', 'all'].includes(test)) {
    await btn('New note').click();
    await btn('Honey note').click();
    await p.getByLabel('Note title', { exact: true }).fill('Trail map');
    await p
      .getByLabel('Note', { exact: true })
      .fill('Save the map before we lose signal.');
    await btn('Save note').click();
    await p.locator('.MuiDialog-root').waitFor({ state: 'detached' });
    const card = p.locator('[data-note-id]').first();
    await card.hover();
    await p.evaluate(() => {
      window.flash = 0;
      new MutationObserver((records) => {
        for (const r of records)
          for (const el of r.addedNodes)
            if (
              el.nodeType === 1 &&
              (el.matches('[role=dialog]') || el.querySelector('[role=dialog]'))
            )
              flash++;
      }).observe(document.body, { subtree: true, childList: true });
    });
    await btn('Pin', card).dblclick({ delay: 30 });
    await p.waitForTimeout(600);
    assert.equal(await p.evaluate(() => flash), 0);
    await expect(btn('Pin', card)).toBeVisible();
    await btn('Card options', card).click();
    await p.getByRole('menuitem', { name: 'Start focus timer' }).click();
    await expect(btn('Pause focus')).toBeVisible();
    await btn('Pause focus').click();
    await expect(btn('Resume focus')).toBeVisible();
    await btn('Minimize timer').click();
    await btn('Expand focus timer').click();
    await expect(p).toHaveURL(/board/);
    await btn('Resume focus').click();
    await expect(btn('Pause focus')).toBeVisible();
    await shot('timer');
    await btn('Stop focus').click();
    await expect(btn('Start focus')).toBeEnabled();
    await btn('Close timer').click();
    console.log('Pin double-click and in-board focus passed.');
  }
  if (['agenda', 'all'].includes(test)) {
    await extra('To-Do');
    const t = p.locator('.bp-todo'),
      cal = p.locator('.bp-cal');
    await t.getByLabel('New task').fill('Pack for the trail');
    await btn('Add task', t).click();
    await t.locator('.bp-subject').first().click();
    await t.getByPlaceholder('Add subtask').fill('Pack water');
    await btn('Save subtask', t).click();
    await expect(t).toContainText('Pack water');
    await extra('Calendar');
    await btn('Schedule items', cal).click();
    await cal.getByText('Pack for the trail', { exact: true }).click();
    await expect(
      btn('Complete Pack for the trail', cal).or(
        cal.getByLabel('Complete Pack for the trail')
      )
    ).toBeVisible();
    await cal.getByLabel('Complete Pack for the trail').click();
    await expect(t.getByLabel('Complete Pack for the trail')).toBeChecked();
    await shot('agenda');
    await p.waitForTimeout(400);
    await p.reload({ waitUntil: 'domcontentloaded' });
    await expect(t.getByLabel('Complete Pack for the trail')).toBeChecked();
    console.log(
      'Task creation, steps, scheduling, completion and reload passed.'
    );
  }
  if (['audio', 'all'].includes(test)) {
    await extra('Audio');
    await btn('Record voice note').click();
    await btn('Stop recording').waitFor();
    await p.waitForTimeout(1300);
    await btn('Stop recording').click();
    await expect(p.locator('.bp-audio audio')).toBeVisible();
    await shot('audio');
    await btn('Add to board').click();
    await expect(p.locator('article audio').first()).toBeVisible();
    console.log(
      'Microphone recording, preview and saved playback control passed.'
    );
  }
  if (['export', 'all'].includes(test)) {
    if (test === 'export') {
      await btn('Frame (F)').click();
      await drag(225, 170, 848, 470);
    }
    await menu('Download board as PNG');
    await expect(p.getByAltText('PNG preview')).toBeVisible();
    await shot('png');
    const saving = p.waitForEvent('download');
    await btn('Download PNG').click();
    const png = await fs.readFile(await (await saving).path());
    assert.equal(png.toString('ascii', 1, 4), 'PNG');
    await p.locator('.MuiDialog-root').waitFor({ state: 'detached' });
    await menu('Save board archive');
    const zip = p.waitForEvent('download');
    await btn('Download ZIP').click();
    const path = await (await zip).path();
    await menu('Restore board archive');
    await p.getByLabel('Board archive', { exact: true }).setInputFiles(path);
    await btn('Restore copy').click();
    await expect(p.locator('.bw-title')).toContainText('Copy');
    await expect(p.locator('[data-object=frame]')).toHaveCount(1);
    if (test === 'all')
      await expect(p.locator('article audio').first()).toBeVisible();
    console.log('PNG, ZIP and nondestructive archive import passed.');
  }
  assert.deepEqual(errors, []);
} catch (e) {
  await shot(test + '-failed');
  console.log((await p.locator('body').innerText()).slice(-470));
  throw e;
} finally {
  await b.close();
}
