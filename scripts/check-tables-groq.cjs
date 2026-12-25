// Explicit opt-in smoke test. Uses fictional headings and local-only sample rows.
const { chromium } = require('@playwright/test');
const assert = require('node:assert/strict');
const base = process.argv[2];
if (!base)
  throw Error('Provide the deployment URL for this live Groq smoke test.');
(async () => {
  const b = await chromium.launch({ channel: 'chrome' });
  try {
    const page = await b.newPage({ viewport: { width: 1366, height: 840 } });
    page.setDefaultTimeout(25000);
    const click = (name) =>
      page.getByRole('button', { name, exact: true }).first().click();
    await page.goto(base + '/tables', { waitUntil: 'domcontentloaded' });
    await click('Paste data');
    await page
      .getByLabel('Paste CSV or spreadsheet data')
      .fill('Product,Quantity\nblue notebook,3\nred pen,8');
    await click('Import');
    await click('Assistant context');
    await page.getByLabel('Use Groq for natural language').check();
    await click('Done');
    const input = page.getByLabel('Ask Tables', { exact: true });
    await input.fill(
      'Please put the Product column in uppercase and then sort the entire table by Quantity from highest to lowest.'
    );
    const response = page.waitForResponse(
      (r) =>
        r.url().endsWith('/api/tables/plan') && r.request().method() === 'POST'
    );
    await click('Send');
    const res = await response;
    assert(!/notebook|red pen/i.test(res.request().postData()));
    assert.equal(res.status(), 200);
    const result = await res.json();
    console.log(
      result.kind,
      result.steps.map((v) => v.op)
    );
    await page
      .locator('.ts-sheet tbody tr')
      .first()
      .getByText('RED PEN', { exact: true })
      .waitFor();
    await click('Apply cleanup');
    await click('Undo');
    await page
      .locator('.ts-sheet tbody tr')
      .first()
      .getByText('blue notebook', { exact: true })
      .waitFor();
    console.log('PASS real Groq plan, local preview, apply and undo');
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
