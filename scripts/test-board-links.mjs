// Run only against the local Worker. Each context uses a new test account.
import { chromium, expect } from '@playwright/test';
import assert from 'node:assert/strict';
const base = 'http://localhost:' + Number(process.env.STICKY_TEST_PORT || 8798);
const browser = await chromium.launch({ channel: 'chromium' });
const btn = (p, name) => p.getByRole('button', { name, exact: true });
const signUp = async (page) => {
  const session = await page.context().newCDPSession(page);
  await session.send('WebAuthn.enable');
  await session.send('WebAuthn.addVirtualAuthenticator', {
    options: {
      protocol: 'ctap2',
      transport: 'internal',
      hasResidentKey: true,
      hasUserVerification: true,
      isUserVerified: true,
      automaticPresenceSimulation: true
    }
  });
  await btn(page, 'Create a Desk').click();
  await btn(page, 'Create passkey').click();
};
const open = async (url) => {
  assert.equal(new URL(url).origin, base);
  const page = await browser.newPage();
  page.setDefaultTimeout(12000);
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  return page;
};
try {
  const owner = await open(base + '/board#sync');
  await signUp(owner);
  await expect(btn(owner, 'My board')).toBeVisible({ timeout: 12000 });
  await owner.goto(base + '/board#device', { waitUntil: 'domcontentloaded' });
  await btn(owner, 'Create first sticky note').click();
  await owner.getByLabel('Note title', { exact: true }).fill('Reference');
  await owner
    .getByLabel('Note', { exact: true })
    .fill('Packing checklist\nhttps://assets.example/guide.pdf');
  await btn(owner, 'Read note').click();
  await btn(owner, 'Link options').click();
  await btn(owner, 'Edit link').click();
  await owner.getByLabel('Display name').fill('Trail guide');
  await btn(owner, 'Save changes').click();
  await btn(owner, 'Save note').click();
  await expect(owner.locator('article')).toContainText('Packing checklist');
  await btn(owner, 'Share').click();
  await btn(owner, 'Create private copy').click();
  await btn(owner, 'Public view').click();
  await owner.getByLabel('Start at my current view').check();
  await btn(owner, 'Create link').click();
  const link = owner.getByLabel('Share link', { exact: true });
  const publicLink = await link.inputValue();
  const visitor = await open(publicLink);
  await expect(visitor.locator('article')).toContainText('Packing checklist');
  await expect(visitor.locator('.nl-card')).toContainText('Trail guide');
  await expect(visitor.locator('.nl-card canvas')).toHaveCount(0);
  await btn(visitor, 'Link options').click();
  await expect(btn(visitor, 'Edit link')).toHaveCount(0);
  await visitor.keyboard.press('Escape');
  await expect(btn(visitor, 'New note')).toHaveCount(0);
  await btn(owner, 'Close').click();
  await btn(owner, 'Share').click();
  await btn(owner, 'Revoke').click();
  await expect(btn(owner, 'Revoke')).toHaveCount(0);
  await visitor.reload({ waitUntil: 'domcontentloaded' });
  await expect(
    visitor.getByRole('status').filter({ hasText: 'unavailable' })
  ).toBeVisible();
  await expect(visitor.locator('article')).toHaveCount(0);
  await btn(owner, 'Invite').click();
  await btn(owner, 'Edit text and style').click();
  await btn(owner, 'Create link').click();
  const editor = await open(await link.inputValue());
  await signUp(editor);
  await btn(editor, 'Join').click();
  await editor.locator('.nw-grab').click();
  await editor.getByLabel('Text', { exact: true }).fill('Shared checklist');
  await btn(editor, 'Save edits').click();
  await expect(editor.locator('article')).toContainText('Shared checklist');
  await owner.reload({ waitUntil: 'domcontentloaded' });
  await expect(owner.locator('article')).toContainText('Shared checklist');
  await owner.goto(base + '/board#device', { waitUntil: 'domcontentloaded' });
  await expect(owner.locator('article')).toContainText('Packing checklist');
  console.log(
    'Passed device copy, public viewing, revocation, private editing and local isolation.'
  );
} finally {
  await browser.close();
}
