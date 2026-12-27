import { chromium, expect } from '@playwright/test';
import path from 'node:path';
const ext = path.resolve(
  process.argv[2] || 'build/format-local/toolsome-sticky-notes'
);
const ctx = await chromium.launchPersistentContext('', {
  headless: true,
  channel: 'chromium',
  colorScheme: 'dark',
  viewport: null,
  args: ['--disable-extensions-except=' + ext, '--load-extension=' + ext]
});
ctx.setDefaultTimeout(6000);
try {
  const worker =
    ctx.serviceWorkers()[0] || (await ctx.waitForEvent('serviceworker'));
  const tab = ctx.pages()[0];
  await tab.goto(worker.url().replace('background.js', 'popup.html'));
  const checklist = 'TO DO\n[ ] STUDY\n[ ] READ\n[ ] DRINK';
  await tab.locator('#editor').fill('==' + checklist + '==');
  await expect(tab.locator('#title')).toHaveAttribute('placeholder', 'TO DO');
  const opened = ctx.waitForEvent('page');
  await tab.locator('#float').click();
  const owner = await opened;
  await expect
    .poll(() =>
      owner.evaluate(
        () =>
          !!documentPictureInPicture.window?.document.querySelector('#paper')
      )
    )
    .toBe(true);
  const pip = ctx.pages().find((p) => p !== tab && p !== owner);
  const text = pip.locator('.ns-text'),
    boxes = text.getByRole('checkbox');
  const edit = pip.locator('#editor');
  const checkRows = async () => {
    await expect(pip.locator('#scope')).toHaveText('TO DO');
    await expect(text).not.toContainText(/==|\*\*|\[ \]/);
    await expect(boxes).toHaveCount(3);
    await expect(boxes.first()).toHaveCSS('appearance', 'none');
    await expect(boxes.first()).toHaveCSS(
      'background-color',
      /rgba\(255, 255, 255,/
    );
  };
  await checkRows();
  await expect(text.locator('mark')).toHaveCount(4);
  await boxes.nth(1).check();
  await expect(boxes.nth(1)).toBeChecked();
  await expect(text.locator('mark')).toHaveCount(4);
  await pip.screenshot({ path: 'build/legacy-format.png' });
  await text.locator('mark').first().click();
  await expect(edit).toHaveValue('==TO DO\n[ ] STUDY\n[x] READ\n[ ] DRINK==');
  const live = pip.locator('.ns-write');
  await expect(live).toBeVisible();
  await expect(live).toBeFocused();
  await expect(live).toHaveText('TO DO\n[ ] STUDY\n[x] READ\n[ ] DRINK');
  await live.press('Control+a');
  await pip.getByRole('button', { name: 'Highlight selection' }).click();
  await expect(edit).toHaveValue('TO DO\n[ ] STUDY\n[x] READ\n[ ] DRINK');
  await live.fill(checklist);
  await live.press('Control+a');
  const highlight = pip.getByRole('button', { name: 'Highlight selection' });
  const bold = pip.getByRole('button', { name: 'Bold selection' });
  await highlight.click();
  await expect(edit).toHaveValue(
    '==TO DO==\n[ ] ==STUDY==\n[ ] ==READ==\n[ ] ==DRINK=='
  );
  await highlight.click();
  await expect(edit).toHaveValue(checklist);
  await bold.click();
  await highlight.click();
  await bold.click();
  await expect(edit).toHaveValue(
    '==TO DO==\n[ ] ==STUDY==\n[ ] ==READ==\n[ ] ==DRINK=='
  );
  await bold.click();
  await expect(live.locator('strong')).toHaveCount(4);
  await expect(live.locator('mark')).toHaveCount(4);
  await expect(live).not.toContainText(/==|\*\*/);
  await live.press('ArrowRight');
  await live.getByRole('checkbox').nth(1).click();
  await expect(live.getByRole('checkbox').nth(1)).toBeChecked();
  await pip.screenshot({ path: 'build/writing-edit.png' });
  await pip.getByRole('button', { name: 'Done', exact: true }).click();
  await checkRows();
  await expect(text.locator('mark strong')).toHaveCount(4);
  await pip.emulateMedia({ colorScheme: 'light' });
  await boxes.last().check();
  await checkRows();
  await expect(boxes.last()).toBeChecked();
  await pip.screenshot({ path: 'build/new-format.png' });
  await text.locator('mark').first().click();
  await live.press('Control+a');
  await live.press('Backspace');
  await expect(live).toHaveText('');
  await bold.click();
  await pip.keyboard.type('Meeting');
  await expect(live.locator('strong')).toHaveText('Meeting');
  await live.press('Control+b');
  await pip.keyboard.type(' today');
  await expect(edit).toHaveValue('**Meeting** today');
  await live.press('Enter');
  await highlight.click();
  await pip.keyboard.type('Bring laptop');
  await expect(live.locator('mark')).toHaveText('Bring laptop');
  await expect(edit).toHaveValue('**Meeting** today\n==Bring laptop==');
  await live.press('Control+z');
  await expect(live.locator('mark')).toHaveText('Bring lapto');
  await live.press('Control+y');
  await expect(live.locator('mark')).toHaveText('Bring laptop');
  await pip.getByRole('button', { name: 'Done', exact: true }).click();
  await expect(text.locator('strong')).toHaveText('Meeting');
  await expect(text.locator('mark')).toHaveText('Bring laptop');
  await text.locator('mark').click();
  await expect(live.locator('mark')).toHaveText('Bring laptop');
  await expect(live).not.toContainText(/==|\*\*/);
  await tab.bringToFront();
  await tab.locator('#new').click();
  const plain = tab.locator('#editor');
  await plain.fill('Plain to bold');
  await plain.evaluate((e) => e.setSelectionRange(9, 13));
  await tab.getByRole('button', { name: 'Bold selection' }).click();
  await expect(tab.locator('.ns-write strong')).toHaveText('bold');
  await expect(tab.locator('.ns-write')).toHaveText('Plain to bold');
  await tab.getByRole('button', { name: 'Highlight selection' }).click();
  await expect(tab.locator('.ns-write mark strong')).toHaveText('bold');
  console.log(
    'Passed legacy highlights, automatic title, checkboxes, light/dark, toggling, bold and combined styling.'
  );
} finally {
  await ctx.close();
}
