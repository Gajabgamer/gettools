const { chromium } = require('@playwright/test');
const assert = require('node:assert/strict');
const base = process.argv[2] || 'http://127.0.0.1:4178';
(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    const p = await browser.newPage({ viewport: { width: 1366, height: 840 } });
    p.setDefaultTimeout(24000);
    const click = (name) =>
      p.getByRole('button', { name, exact: true }).first().click();
    if (!process.env.REAL_CONTEXT)
      await p.route('**/api/tables/plan', (r) =>
        r.fulfill({
          json:
            r.request().method() === 'GET'
              ? { available: true }
              : {
                  kind: 'analysis',
                  message: 'Normalize the product names.',
                  steps: [{ op: 'case', column: 'Product', mode: 'upper' }]
                }
        })
      );
    await p.goto(base + '/tables', { waitUntil: 'domcontentloaded' });
    await click('Paste data');
    await p
      .getByLabel('Paste CSV or spreadsheet data')
      .fill('Product,Stock\napple,25\npear,90');
    await click('Import');
    await click('Assistant context');
    await p.getByRole('radio', { name: /Full sheet/ }).check();
    await p
      .getByLabel('Question for Groq')
      .fill(
        'Please change the Product column to uppercase. Propose the change as an action.'
      );
    const response = p.waitForResponse(
      (r) =>
        r.request().method() === 'POST' && r.url().includes('/api/tables/plan')
    );
    await click('Send once to Groq');
    const answer = await (await response).json();
    console.log(
      answer.kind,
      answer.steps?.map((s) => s.op)
    );
    await click('Preview suggested actions');
    await p
      .locator('.ts-plan')
      .getByText(/2 cells changed/)
      .waitFor();
    await click('Apply cleanup');
    assert.equal(
      await p
        .locator('.ts-sheet tbody tr')
        .first()
        .locator('td')
        .nth(1)
        .textContent(),
      'APPLE'
    );
    await click('Revert last change');
    assert.equal(
      await p
        .locator('.ts-sheet tbody tr')
        .first()
        .locator('td')
        .nth(1)
        .textContent(),
      'apple'
    );
    await p.setViewportSize({ width: 390, height: 820 });
    await click('Assistant context');
    await p.getByRole('radio', { name: /Selected cells/ }).check();
    assert.equal(await p.getByRole('dialog').count(), 0);
    await click('Cancel');
    console.log(
      'PASS one-time analysis to preview, apply, revert and inline mobile controls'
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
