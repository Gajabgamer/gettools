import { test, expect } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.route('**/*', (route) => {
    const { hostname, pathname } = new URL(route.request().url());
    if (hostname !== 'localhost' && hostname !== '127.0.0.1')
      return route.abort();
    if (pathname === '/api/stats/extensions')
      return route.fulfill({ json: { counts: { tables: 2 } } });
    return route.continue();
  });
});

test('featured carousel rotates, pauses, and opens the existing details without a download', async ({
  page
}) => {
  const downloads: string[] = [];
  page.on('request', (req) => {
    if (req.url().includes('/downloads/')) downloads.push(req.url());
  });
  await page.goto('/extensions');
  const frame = page.locator('.ext-feature');
  const slide = frame.locator('a[aria-hidden="false"]');
  const next = frame.getByRole('button', { name: 'Next extension' });
  await expect(slide).toHaveAttribute('data-product', 'sticky-notes');
  await expect(next).toHaveCSS('opacity', '0');
  const height = await frame.evaluate((el) => el.clientHeight);
  await expect(slide).toHaveAttribute('data-product', 'online-clipboard', {
    timeout: 11000
  });
  await frame.hover();
  await expect(frame).toHaveAttribute('data-paused', 'true');
  await expect(next).toHaveCSS('opacity', '1');
  await next.click();
  await expect(slide).toHaveAttribute('data-product', 'tables');
  expect(await frame.evaluate((el) => el.clientHeight)).toEqual(height);
  await slide.click();
  await expect(page).toHaveURL(/ext=tables/);
  const details = page.getByRole('dialog');
  await expect(details).toBeVisible();
  await expect(details.getByRole('link', { name: /Download/ })).toHaveAttribute(
    'href',
    '/downloads/toolsome-tables-extension.zip'
  );
  expect(downloads).toEqual([]);
  await page.keyboard.press('Escape');
  await expect(details).toBeHidden();
  await slide.focus();
  await page.keyboard.press('ArrowLeft');
  await expect(slide).toHaveAttribute('data-product', 'online-clipboard');
  await expect(slide).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog')).toContainText('Online Clipboard');
  await page.goBack();
  await expect(page.getByRole('dialog')).toBeHidden();
});

test('Desk keeps its heading and actions readable at phone and desktop widths', async ({
  page
}) => {
  await page.goto('/extensions/desk');
  const title = page.getByRole('heading', { name: 'Desk extensions', exact: true });
  const actions = page.getByRole('group', { name: 'Desk actions' });
  const launch = actions.getByRole('link', { name: 'Open Desk' });
  const install = actions.getByRole('button', { name: 'Install Desk' });
  const share = actions.getByRole('button', { name: 'Share Toolso.me Desk' });
  await expect(launch).toHaveAttribute('href', '/desk/app#today');
  for (const width of [1280, 639, 390, 320]) {
    await page.setViewportSize({ width, height: 800 });
    await expect(actions).toBeInViewport({ ratio: 1 });
    const [heading, ...buttons] = await Promise.all(
      [title, launch, install, share].map((item) =>
        item.evaluate((el) => el.getBoundingClientRect().toJSON())
      )
    );
    expect(heading.height).toBeLessThan(50);
    for (const button of buttons) {
      expect(button.height).toBeGreaterThanOrEqual(40);
      expect(button.height).toEqual(buttons[0].height);
      expect(button.top).toEqual(buttons[0].top);
    }
    if (width < 640) expect(buttons[0].top).toBeGreaterThan(heading.bottom);
  }
  await share.click();
  await expect(page.getByText('Ready-to-share message')).toBeVisible();
});

test('mobile category menu keeps the current route selected and restores focus', async ({
  page
}) => {
  await page.setViewportSize({ width: 390, height: 820 });
  await page.goto('/extensions/desk');
  const nav = page.getByRole('navigation', { name: 'Extension categories' });
  const trigger = nav.getByRole('button', { name: /Category/ });
  const menu = page.getByRole('menu', { name: 'Choose category' });
  await expect(nav.getByRole('link')).toHaveCount(0);
  await expect(trigger).toContainText('Desk');
  await trigger.click();
  await expect(menu.getByRole('menuitem')).toHaveCount(5);
  await expect(menu.getByRole('menuitem', { name: 'Desk' })).toHaveAttribute(
    'aria-current',
    'page'
  );
  await page.keyboard.press('Escape');
  await expect(trigger).toBeFocused();
  await trigger.click();
  await menu.getByRole('menuitem', { name: /Cross-Device/ }).click();
  await expect(page).toHaveURL(/extensions\?view=cross-device$/);
  await expect(page.getByRole('link', { name: 'My notes' })).toHaveCount(0);
  await expect(trigger).toContainText('Cross-Device');
  await trigger.click();
  await menu.getByRole('menuitem', { name: 'Desk' }).click();
  await expect(page).toHaveURL(/extensions\/desk$/);
  await expect(trigger).toContainText('Desk');
  await page.setViewportSize({ width: 1280, height: 820 });
  await expect(trigger).toBeHidden();
  await expect(nav.getByRole('link')).toHaveCount(5);
});

test('All is the default catalog and the icon dock opens product details', async ({
  page
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/extensions');
  await expect(page.getByRole('link', { name: 'My notes' })).toHaveCount(0);
  const nav = page.getByRole('navigation', { name: 'Extension categories' });
  await expect(nav.getByRole('link', { name: 'All (15)' })).toHaveAttribute(
    'aria-current',
    'page'
  );
  await expect(nav.getByText('Featured')).toHaveCount(0);
  await expect(
    page.getByRole('region', { name: 'All extensions' }).getByRole('button')
  ).toHaveCount(15);
  await page.locator('.ext-story[aria-hidden="false"]').focus();
  await page.keyboard.press('ArrowLeft');
  const dock = page.locator('.ext-dock');
  await expect(dock.getByRole('link')).toHaveCount(12);
  await dock.getByRole('link', { name: /SmartTab/ }).click();
  await expect(page.getByRole('dialog')).toContainText('SmartTab');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();
  await page.getByText('Browse all 15 extensions').click();
  await expect(nav).toBeInViewport();
});

test('reduced motion, category routes and the standalone note demo', async ({
  page
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce', colorScheme: 'dark' });
  await page.goto('/extensions');
  await expect(page.locator('.ext-timing i')).toHaveCSS(
    'animation-name',
    'none'
  );
  await page.getByRole('button', { name: 'Toggle navigation sidebar' }).click();
  await expect(
    page
      .getByRole('navigation', { name: 'Footer Workspace' })
      .getByRole('link', { name: 'Desk', exact: true })
  ).toHaveAttribute('href', '/desk');
  await page
    .getByRole('navigation', { name: 'Extension categories' })
    .getByRole('link', { name: 'Desk', exact: true })
    .click();
  await expect(page).toHaveURL(/extensions\/desk$/);
  await expect(page.locator('.ext-feature')).toHaveCount(0);
  await page
    .getByRole('link', { name: /Explore Sticky Notes and try/ })
    .click();
  await expect(
    page.getByRole('link', { name: /Download ZIP/ })
  ).toHaveAttribute('href', '/downloads/toolsome-sticky-notes-extension.zip');
  await expect(
    page.getByRole('link', { name: 'Open Board', exact: true })
  ).toHaveAttribute('href', '/board');
  const editor = page.getByRole('textbox', { name: 'Sample sticky note' });
  await editor.fill('Pack water');
  await page.getByRole('button', { name: 'Mint' }).click();
  await page.getByRole('button', { name: 'Packing list' }).click();
  await page.getByRole('button', { name: 'Collapse note' }).click();
  await page.getByRole('button', { name: 'Open note on Packing list' }).click();
  await expect(editor).toHaveValue('Pack water');
  await expect(page.getByRole('button', { name: 'Mint' })).toHaveAttribute(
    'aria-pressed',
    'true'
  );
  await page.getByRole('button', { name: 'Reset demo' }).click();
  await expect(editor).toHaveValue(/Save the map/);
  await page.goto('/extensions?view=all');
  await expect(
    page.locator('main button').filter({ hasText: 'By Toolso.me' })
  ).toHaveCount(15);
  await page.getByRole('link', { name: /^Developers/ }).click();
  await expect(page).toHaveURL(/view=developers/);
  await page.goBack();
  await expect(page).toHaveURL(/view=all/);
});

test('a moved note keeps its position, text and color until reset', async ({
  page
}) => {
  await page.goto('/extensions/sticky-notes');
  const handle = page.getByRole('button', { name: 'Move note' });
  const note = page.getByRole('textbox', { name: 'Sample sticky note' });
  await note.fill('Bring a jacket');
  await page.getByRole('button', { name: 'Sky' }).click();
  await handle.scrollIntoViewIfNeeded();
  const coords = () =>
    handle.evaluate((el) => {
      const box = el.getBoundingClientRect();
      return { x: box.x + window.scrollX, y: box.y + window.scrollY };
    });
  const start = await coords();
  const rect = await handle.boundingBox();
  if (!rect) throw new Error('Missing drag handle');
  await page.mouse.move(rect.x + 20, rect.y + 18);
  await page.mouse.down();
  await page.mouse.move(rect.x - 90, rect.y - 92, { steps: 6 });
  await page.mouse.up();
  const moved = await coords();
  expect(moved.x).toBeLessThan(start.x - 80);
  expect(moved.y).toBeLessThan(start.y - 80);
  await page.getByRole('button', { name: 'Collapse note' }).click();
  await page.getByRole('button', { name: 'Open note on Trail map' }).click();
  expect(await coords()).toEqual(moved);
  await expect(note).toHaveValue('Bring a jacket');
  await expect(page.getByRole('button', { name: 'Sky' })).toHaveAttribute(
    'aria-pressed',
    'true'
  );
  await handle.press('ArrowLeft');
  expect((await coords()).x).toBeLessThan(moved.x);
  await page.getByRole('button', { name: 'Reset demo' }).click();
  expect(await coords()).toEqual(start);
});

test.describe('phone', () => {
  test.use({ viewport: { width: 375, height: 812 }, hasTouch: true });
  test('swiping slides never follows a link, tapping opens the selected product', async ({
    page,
    browserName
  }) => {
    test.skip(browserName !== 'chromium', 'Touch input through Chromium CDP');
    await page.goto('/extensions');
    const frame = page.locator('.ext-stage');
    const active = frame.locator('a[aria-hidden="false"]');
    await expect(frame).toBeVisible();
    await expect(page.locator('.ext-next')).toBeHidden();
    const rect = await frame.boundingBox();
    if (!rect) throw new Error('Missing carousel');
    const cdp = await page.context().newCDPSession(page);
    const y = rect.y + rect.height / 2;
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: [{ x: 320, y }]
    });
    for (const x of [290, 250, 190, 110, 55]) {
      await cdp.send('Input.dispatchTouchEvent', {
        type: 'touchMove',
        touchPoints: [{ x, y }]
      });
    }
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchEnd',
      touchPoints: []
    });
    await expect(active).toHaveAttribute('data-product', 'online-clipboard');
    await expect(page).toHaveURL(/extensions$/);
    await active.tap();
    await expect(page.getByRole('dialog')).toContainText('Online Clipboard');
    await page.getByRole('button', { name: 'Close details' }).click();
    for (const width of [320, 390, 768, 1024]) {
      await page.setViewportSize({ width, height: 812 });
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= window.innerWidth
        )
      ).toBe(true);
    }
  });
});

test('To-Do opens from the catalog with an isolated step and timer demo', async ({
  page
}) => {
  await page.goto('/extensions');
  await page
    .getByRole('region', { name: 'All extensions' })
    .getByRole('button', { name: /To-Do/ })
    .first()
    .click();
  await expect(page).toHaveURL(/extensions\/to-do$/);
  await expect(
    page.getByRole('link', { name: 'Download ZIP' })
  ).toHaveAttribute('href', '/downloads/toolsome-to-do-extension.zip');
  await expect(
    page.getByRole('link', { name: /Manage my tasks/ })
  ).toHaveAttribute('href', '/desk/app#tasks');
  const view = page.getByRole('button', { name: 'Task view' });
  await view.press('Enter');
  const menu = page.getByRole('menu', { name: 'Task view' });
  await expect(menu.getByRole('menuitemradio')).toHaveCount(5);
  await expect(
    menu.getByRole('menuitemradio', { name: 'All tasks' })
  ).toBeFocused();
  await page.keyboard.press('End');
  await expect(
    menu.getByRole('menuitemradio', { name: 'Trash' })
  ).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(view).toBeFocused();
  await view.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect(view).toHaveText('Today');
  await view.click();
  await menu.getByRole('menuitemradio', { name: 'All tasks' }).click();
  await page.getByText('Plan the weekend hike', { exact: true }).click();
  await page
    .getByRole('button', { name: 'Subtask options for Download the map' })
    .click();
  await page.getByRole('button', { name: 'Focus on Download the map' }).click();
  await page.getByLabel('Timer mode').selectOption('custom');
  await page.getByLabel('Minutes', { exact: true }).fill('3');
  await page.getByRole('button', { name: 'Start', exact: true }).click();
  await expect(page.getByRole('timer')).toBeVisible();
  await page.getByRole('button', { name: 'Pause', exact: true }).click();
  await expect(page.getByTitle(/Countdown · Paused/)).toBeVisible();
  await page.getByRole('checkbox', { name: 'Download the map' }).click();
  await expect(page.getByRole('timer')).toHaveCount(0);
  await expect(page.getByText('2/3', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Reset demo' }).click();
  await expect(page.getByText('1/3', { exact: true })).toBeVisible();
});

test('Timer demo keeps the active Desk countdown separate', async ({
  page
}) => {
  await page.goto('/extensions/desk#timer');
  const button = (name: string) =>
    page.getByRole('button', { name, exact: true });
  await button('Countdown').click();
  await button('Start').click();
  await button('Pause').click();
  await expect(button('Resume')).toBeVisible();
  const previous = await page.getByRole('timer').textContent();
  await page.goto('/extensions/timer');
  await expect(
    page.getByRole('link', { name: 'Download ZIP' })
  ).toHaveAttribute('href', '/downloads/toolsome-timer-extension.zip');
  await expect(page.getByRole('timer')).toHaveText('00:10');
  await button('Start').click();
  await expect(button('Pause')).toBeVisible();
  await button('Reset demo').click();
  await expect(page.getByRole('timer')).toHaveText('00:10');
  await page.goto('/extensions/desk#timer');
  await expect(button('Resume')).toBeVisible();
  await expect(page.getByRole('timer')).toHaveText(previous!);
});

test('Desk shares only public extension links and sample images', async ({
  page
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: {
        writeText: async (value: string) => {
          document.body.dataset.copied = value;
        }
      }
    });
  });
  await page.setViewportSize({ width: 360, height: 760 });
  await page.goto('/extensions/desk#tasks');
  for (const [slug, name] of [
    ['sticky-notes', 'Sticky Notes'],
    ['to-do', 'To-Do'],
    ['timer', 'Timer']
  ]) {
    const url = 'https://toolso.me/extensions/' + slug;
    await page
      .getByRole('button', { name: 'Share ' + name, exact: true })
      .click();
    const dialog = page.getByRole('dialog', { name: 'Share ' + name });
    await expect(dialog.getByRole('img')).toHaveAttribute(
      'src',
      '/images/extensions/share/' + slug + '.png'
    );
    await dialog.getByRole('button', { name: 'Copy link' }).click();
    await expect(page.locator('body')).toHaveAttribute('data-copied', url);
    await dialog.getByRole('button', { name: 'Copy message' }).click();
    const message = await page.locator('body').getAttribute('data-copied');
    expect(message?.startsWith('Toolso.me ' + name)).toBe(true);
    expect(message?.endsWith('\n' + url)).toBe(true);
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
  }
  await page.goto('/extensions/sticky-notes#share');
  await page.getByRole('button', { name: 'Close share options' }).click();
  await expect(page).toHaveURL(/extensions\/sticky-notes$/);
  await page
    .getByRole('textbox', { name: 'Sample sticky note' })
    .fill('private test entry');
  await page
    .getByRole('button', { name: 'Share Sticky Notes', exact: true })
    .click();
  await page.getByRole('button', { name: 'Copy message' }).click();
  await expect(page.locator('body')).toHaveAttribute(
    'data-copied',
    /Toolso.me Sticky Notes/
  );
  expect(await page.locator('body').getAttribute('data-copied')).not.toContain(
    'private test entry'
  );
});

test('Share image carries the public PNG, full caption and link on the first tap', async ({
  page
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'canShare', {
      value: (data: ShareData) => data.files?.length === 1
    });
    Object.defineProperty(navigator, 'share', {
      value: async (data: ShareData) => {
        const file = data.files?.[0];
        document.body.dataset.payload = JSON.stringify([
          file?.name,
          file?.type,
          file?.size,
          data.text
        ]);
      }
    });
  });
  await page.goto('/extensions/timer#share');
  const dialog = page.getByRole('dialog', { name: 'Share Timer' });
  await dialog.getByRole('button', { name: 'Share image & message' }).click();
  await expect(dialog).toBeHidden();
  const [name, mime, size, caption] = JSON.parse(
    (await page.locator('body').getAttribute('data-payload'))!
  );
  expect(name).toBe('toolsome-timer.png');
  expect(mime).toBe('image/png');
  expect(size).toBeGreaterThan(1000);
  expect(caption).toContain('25 minutes');
  expect(caption).toContain('https://toolso.me/extensions/timer');
});

test('WhatsApp link is explicitly text only without file support', async ({
  page
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'canShare', { value: () => false });
    Object.defineProperty(navigator, 'share', { value: async () => {} });
  });
  await page.goto('/extensions/to-do#share');
  const link = page.getByRole('link', { name: 'WhatsApp · Text only' });
  await expect(link).toBeVisible();
  const url = new URL((await link.getAttribute('href'))!);
  expect(url.hostname).toBe('wa.me');
  expect(url.searchParams.get('text')).toContain('Book the train');
  expect(url.searchParams.get('text')).toContain(
    'https://toolso.me/extensions/to-do'
  );
  await expect(page.getByRole('link', { name: 'Save image' })).toBeVisible();
});
