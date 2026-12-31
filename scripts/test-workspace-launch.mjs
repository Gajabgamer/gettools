import { chromium, expect } from '@playwright/test';
const b = await chromium.launch({ channel: 'chromium' }),
  base = 'http://localhost:' + (process.env.STICKY_TEST_PORT || 8799);
let p;
const errors = [];
const btn = (name) => p.getByRole('button', { name, exact: true });
const shot = async (name) => {
  await p.waitForTimeout(340);
  await p.screenshot({
    path: 'build/ws-' + name + '.png',
    animations: 'disabled'
  });
  expect(
    await p.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth + 1
    )
  ).toBe(true);
};
async function drag(x, y, a, c, steps = 10) {
  await p.mouse.move(x, y);
  await p.mouse.down();
  await p.mouse.move(a, c, { steps });
  await p.mouse.up();
}
try {
  for (const width of [1280, 390]) {
    p = await b.newPage({
      viewport: { width, height: 820 },
      hasTouch: width === 390,
      colorScheme: width === 390 ? 'dark' : 'light'
    });
    p.setDefaultTimeout(7500);
    p.on('pageerror', (e) => errors.push(e.message));
    await p.goto(base + '/', { waitUntil: 'domcontentloaded' });
    await expect(p.locator('.ws-features article')).toHaveCount(3);
    await shot('home' + width);
    await p.locator('.ws-features [href="/desk"]').click();
    await expect(p.locator('.ws-hero')).toBeVisible();
    await shot('desk' + width);
    await p.locator('.ws-actions a[href="/desk/app#today"]').click();
    await expect(
      p.getByRole('navigation', { name: 'Desk tools' })
    ).toBeVisible();
    await shot('today' + width);
    await p.evaluate(() => navigator.serviceWorker.ready.then(() => true));
    await p.context().setOffline(true);
    await p.reload({ waitUntil: 'domcontentloaded' });
    await expect(
      p.getByRole('navigation', { name: 'Desk tools' })
    ).toBeVisible();
    await p.context().setOffline(false);
    await p.goto(base + '/online-whiteboard', {
      waitUntil: 'domcontentloaded'
    });
    await expect(p.locator('.ws-presets a')).toHaveCount(6);
    await shot('whiteboard' + width);
    await p.locator('.ws-presets a').nth(1).click();
    await expect(p.getByRole('dialog')).toBeVisible();
    await btn('Save').click();
    await expect(p.locator('.nw-canvas')).toContainText('Define the problem');
    await shot('template' + width);
    await btn('Draw (P)').click();
    await expect(btn('Laser')).toBeVisible();
    await shot('ink' + width);
    const ink = p.locator('[data-object="ink"]');
    const x = width - 215;
    await drag(x, 161, x + 144, 194);
    await expect(ink).toHaveCount(1);
    await p.keyboard.press('Control+z');
    await expect(ink).toHaveCount(0);
    await p.keyboard.press('Control+Shift+z');
    await expect(ink).toHaveCount(1);
    await btn('Laser').click();
    await drag(x, 170, x + 155, 210);
    await expect(ink).toHaveCount(1);
    await btn('Eraser').click();
    await drag(x + 70, 113, x + 70, 240);
    await expect(ink).toHaveCount(2);
    await p.keyboard.press('Control+z');
    await expect(ink).toHaveCount(1);
    await btn('Marker').click();
    await drag(x, 202, x + 124, 236);
    await expect(ink).toHaveCount(2);
    await p.waitForTimeout(490);
    await p.reload({ waitUntil: 'domcontentloaded' });
    await expect(ink).toHaveCount(2);
    if (width === 1280) {
      await p.keyboard.press('p');
      for (let j = 0; j < 101; j++)
        await drag(420 + j * 6, 350, 430 + j * 6, 400, 1);
      await expect(ink).toHaveCount(103);
      await p.waitForTimeout(1200);
      await p.reload({ waitUntil: 'domcontentloaded' });
      await expect(ink).toHaveCount(103);
    }
    console.log(
      width,
      'navigation, offline Desk, templates, ink, eraser, laser, undo, redo, reload passed'
    );
    await p.close();
  }
  expect(errors).toEqual([]);
} catch (e) {
  console.error(
    p.url(),
    errors,
    await p
      .locator('body')
      .innerText()
      .then((s) => s.slice(0, 460))
  );
  await p.screenshot({ path: 'build/ws-failure.png' });
  throw e;
} finally {
  await b.close();
}
