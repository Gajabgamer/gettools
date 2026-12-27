import { chromium, expect } from '@playwright/test';
import path from 'node:path';
const ext = path.resolve(process.argv[2] || 'build/toolsome-sticky-notes');
const context = await chromium.launchPersistentContext('', {
  channel: 'chromium',
  headless: true,
  viewport: null,
  args: [
    `--screen-info={1920x1080 devicePixelRatio=${
      process.env.STICKY_SCALE || 1.5
    }}`,
    '--disable-extensions-except=' + ext,
    '--load-extension=' + ext
  ]
});
context.setDefaultTimeout(5000);
const p = context.pages()[0];
const errors = [];
context.on('page', (page) =>
  page.on('pageerror', (e) => errors.push(e.message))
);
try {
  const worker =
    context.serviceWorkers()[0] ||
    (await context.waitForEvent('serviceworker'));
  const root = worker.url().replace('background.js', '');
  await p.goto(root + 'popup.html');
  await p.locator('#editor').fill('Bring the map');
  await expect(p.locator('.item')).toHaveCount(1);
  await p.locator('#new').click();
  await p.locator('#editor').fill('Pack water');
  await expect(p.locator('.item')).toHaveCount(2);
  const opened = context.waitForEvent('page');
  await p.locator('#float').click();
  const owner = await opened;
  const active = () =>
    owner.evaluate(
      () => !!documentPictureInPicture.window?.document.querySelector('#paper')
    );
  await expect.poll(active).toBe(true);
  const pip = context.pages().find((t) => t !== owner && t !== p);
  await expect(pip.locator('#top')).toHaveAttribute('aria-pressed', 'true');
  await expect(pip.locator('#close')).toHaveCount(0);
  const snap = async (name) => {
    await pip.waitForTimeout(200);
    await pip.screenshot({ path: 'build/quick-' + name + '.png' });
  };
  const bounds = () =>
    pip.evaluate(() => ({
      x: screenX,
      y: screenY,
      w: outerWidth,
      h: outerHeight
    }));
  const drag = async (selector, dx, dy, steps = 1) => {
    const grip = pip.locator(selector);
    await expect(grip).toBeVisible();
    const b = await grip.boundingBox();
    const x = b.x + b.width / 2,
      y = b.y + b.height / 2;
    await pip.mouse.move(x, y);
    await pip.mouse.down();
    await pip.mouse.move(x + dx, y + dy, { steps });
    await pip.mouse.up();
  };
  const move = async () => {
    const b = await bounds();
    const dx = b.x > 55 ? -31 : 31,
      dy = b.y > 44 ? -25 : 25;
    await drag('#moveWindow', dx, dy);
    await expect
      .poll(async () => Math.abs((await bounds()).x - b.x - dx))
      .toBeLessThan(3);
    await expect
      .poll(async () => Math.abs((await bounds()).y - b.y - dy))
      .toBeLessThan(3);
    await expect.poll(bounds).toMatchObject({ w: b.w, h: b.h });
  };
  await expect(pip.locator('#moveWindow')).toBeVisible();
  const start = await bounds();
  console.log('Pinned bounds', start);
  expect(start.w).toBeLessThanOrEqual(324);
  expect(start.h).toBeLessThanOrEqual(225);
  await expect
    .poll(() =>
      pip.evaluate(() => document.documentElement.scrollHeight - innerHeight)
    )
    .toBeLessThanOrEqual(1);
  await snap('read');
  await pip.locator('#moveWindow').click();
  await drag('#moveWindow', 1, 1);
  expect(await bounds()).toEqual(start);
  for (const colorScheme of ['dark', 'light']) {
    await pip.emulateMedia({ colorScheme });
    const grip = pip.locator('#resizeWindow');
    await grip.hover();
    await expect(grip).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  }
  for (let i = 0; i < 5; i++) await move();
  // Playwright's pointer coordinates are relative to the moving window.
  // A continuous drag should preserve its size regardless of travel distance.
  const before = await bounds();
  await drag('#moveWindow', -12, -9, 7);
  await expect.poll(async () => (await bounds()).x).toBeLessThan(before.x);
  await expect.poll(bounds).toMatchObject({ w: start.w, h: start.h });
  await drag('#resizeWindow', 24, 20);
  await expect
    .poll(async () => (await bounds()).w)
    .toBeGreaterThanOrEqual(start.w + 23);
  await move();
  const resized = await bounds();
  await pip.locator('.ns-text').click();
  await pip.locator('#editor').fill('Pack water and snacks');
  await expect.poll(async () => (await bounds()).h).toBeGreaterThan(resized.h);
  await move();
  await snap('editing');
  await pip.locator('#noteSettings').click();
  await pip.getByText('Appearance', { exact: true }).click();
  await expect.poll(async () => (await bounds()).h).toBeGreaterThan(320);
  await move();
  const settings = await bounds();
  await snap('settings');
  await pip.locator('#ns-config').getByLabel('Mint', { exact: true }).click();
  await pip.locator('#ns-apply').click();
  await expect(pip.locator('.ns-text')).toHaveText('Pack water and snacks');
  await expect
    .poll(async () => {
      const b = await bounds();
      return Math.max(
        Math.abs(b.x - settings.x),
        Math.abs(b.y - settings.y),
        Math.abs(b.w - resized.w),
        Math.abs(b.h - resized.h)
      );
    })
    .toBeLessThan(3);
  console.log(
    'Pinned read, edit, settings drag, resize and position restoration passed'
  );
  await p.bringToFront();
  await p.evaluate(async () =>
    chrome.windows.update((await chrome.windows.getCurrent()).id, {
      state: 'minimized'
    })
  );
  await expect.poll(active).toBe(true);
  console.log(
    'Read, edit, settings and minimizing Chrome kept one always-on-top note'
  );
  await pip.locator('#switchQuick').click();
  await snap('switch');
  await pip
    .locator('dialog')
    .getByText('Bring the map', { exact: true })
    .click();
  await expect(pip.locator('.ns-text')).toHaveText('Bring the map');
  await pip.locator('.ns-text').click();
  await pip.locator('#editor').fill('Bring both maps');
  await pip.locator('#editor').press('Escape');
  await expect(pip.locator('.ns-text')).toHaveText('Bring both maps');
  await pip.locator('#switchQuick').click();
  await pip.getByText('New Quick Note', { exact: true }).click();
  await pip.locator('#editor').fill('Lunch at noon');
  await pip.getByRole('button', { name: 'Done', exact: true }).click();
  await expect(pip.locator('.ns-text')).toHaveText('Lunch at noon');
  const texts = () =>
    worker.evaluate(async () =>
      Object.values(await chrome.storage.local.get(null))
        .filter((n) => n?.id)
        .map((n) => n.text)
        .sort()
    );
  await expect
    .poll(texts)
    .toEqual(['Bring both maps', 'Lunch at noon', 'Pack water and snacks']);
  console.log('Switch, new, Escape and persistence passed');
  await p.evaluate(async () =>
    chrome.windows.update((await chrome.windows.getCurrent()).id, {
      state: 'normal',
      focused: true
    })
  );
  await p.locator('#find').click();
  await p.locator('.item').filter({ hasText: 'Bring both maps' }).click();
  await expect(pip.locator('.ns-text')).toHaveText('Bring both maps');
  expect(context.pages()).toHaveLength(3);
  console.log('Toolbar reused the open Quick Note session');
  await pip.locator('#top').click();
  await expect(owner.locator('#paper.reader')).toBeVisible();
  await expect(owner.locator('#top')).toHaveAttribute('aria-pressed', 'false');
  await expect
    .poll(() =>
      owner.evaluate(async () => (await chrome.windows.getCurrent()).width)
    )
    .toBe(312);
  await owner.locator('#top').click();
  await expect.poll(active).toBe(true);
  await owner.evaluate(() => documentPictureInPicture.window.close());
  await expect.poll(() => owner.isClosed()).toBe(true);
  await expect.poll(texts).toHaveLength(3);
  console.log('Unpin, re-pin and native close passed');
  // Exercise the real action popup, which disappears when another window gets focus.
  await context.route('https://sample.test/**', (r) =>
    r.fulfill({ contentType: 'text/html', body: 'Fixture' })
  );
  await p.goto('https://sample.test/');
  await p.bringToFront();
  await worker.evaluate(() => chrome.action.openPopup());
  const cdp = await context.newCDPSession(p);
  const popup = (await cdp.send('Target.getTargets')).targetInfos.find(
    (t) => t.url === root + 'popup.html'
  );
  const { sessionId } = await cdp.send('Target.attachToTarget', {
    targetId: popup.targetId
  });
  let seq = 0;
  async function run(method, params) {
    const id = ++seq;
    const result = new Promise((resolve, reject) => {
      const timeout = setTimeout(
        () => reject(Error('Action popup timed out')),
        4000
      );
      function listener(e) {
        const message = JSON.parse(e.message);
        if (e.sessionId !== sessionId || message.id !== id) return;
        clearTimeout(timeout);
        cdp.off('Target.receivedMessageFromTarget', listener);
        resolve(message.result?.result?.value);
      }
      cdp.on('Target.receivedMessageFromTarget', listener);
    });
    await cdp.send('Target.sendMessageToTarget', {
      sessionId,
      message: JSON.stringify({ id, method, params })
    });
    return result;
  }
  let point;
  await expect
    .poll(async () => {
      point = await run('Runtime.evaluate', {
        expression:
          "(()=>{if(document.querySelector('#drawer')?.inert){document.querySelector('#find').click();return}const b=document.querySelector('.item');if(!b)return;const r=b.getBoundingClientRect();return {x:r.x+24,y:r.y+10}})()",
        returnByValue: true
      });
      return !!point;
    })
    .toBe(true);
  const openAgain = context.waitForEvent('page');
  await run('Input.dispatchMouseEvent', {
    type: 'mousePressed',
    ...point,
    button: 'left',
    clickCount: 1
  });
  await run('Input.dispatchMouseEvent', {
    type: 'mouseReleased',
    ...point,
    button: 'left',
    clickCount: 1
  }).catch(() => {});
  const second = await openAgain;
  await expect
    .poll(() =>
      second.evaluate(
        () =>
          !!documentPictureInPicture.window?.document.querySelector(
            '#paper.reader'
          )
      )
    )
    .toBe(true);
  console.log(
    'Clicking a saved row in the actual Chrome action popup opened the pinned session'
  );
  await second.evaluate(() => documentPictureInPicture.window.close());
  await expect.poll(() => second.isClosed()).toBe(true);
  await context.addInitScript(() => {
    if (
      location.hash.startsWith('#float=') &&
      window.documentPictureInPicture
    ) {
      const original = documentPictureInPicture.requestWindow.bind(
        documentPictureInPicture
      );
      documentPictureInPicture.requestWindow = async () => {
        documentPictureInPicture.requestWindow = original;
        throw new DOMException('Blocked for test', 'NotAllowedError');
      };
    }
  });
  await p.goto(root + 'popup.html');
  await expect(p.locator('.item')).toHaveCount(3);
  const fallback = context.waitForEvent('page');
  await p.locator('#find').click();
  await p.locator('.item').first().click();
  const regular = await fallback;
  await expect(regular.locator('#message')).toContainText('Select the pin');
  await expect
    .poll(() =>
      regular.evaluate(async () => (await chrome.windows.getCurrent()).state)
    )
    .toBe('normal');
  await regular.locator('#top').click();
  await expect
    .poll(() =>
      regular.evaluate(
        () =>
          !!documentPictureInPicture.window?.document.querySelector('#paper')
      )
    )
    .toBe(true);
  console.log(
    'Simulated pin denial recovered to a visible regular note and manual pin succeeded'
  );
  expect(errors).toEqual([]);
} catch (e) {
  console.log(errors);
  for (const page of context.pages()) {
    console.log(
      await page
        .evaluate(() => [
          location.href,
          innerWidth,
          innerHeight,
          document.body.innerText.slice(0, 230)
        ])
        .catch(() => [])
    );
  }
  throw e;
} finally {
  await context.close();
}
