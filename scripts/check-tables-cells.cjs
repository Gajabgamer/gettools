const { chromium } = require('@playwright/test');
const assert = require('node:assert/strict');
(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    const page = await browser.newPage({
      viewport: { width: 1400, height: 880 }
    });
    page.setDefaultTimeout(45000);
    const click = (name) =>
      page.getByRole('button', { name, exact: true }).first().click();
    const ask = async (text) => {
      await page.getByLabel('Ask Tables', { exact: true }).fill(text);
      await click('Send');
    };
    let sent = 0;
    await page.route('**/api/tables/plan', (r) => {
      if (r.request().method() === 'POST') sent++;
      return r.fulfill({ json: { available: true } });
    });
    await page.goto((process.argv[2] || 'http://localhost:4178') + '/tables', {
      waitUntil: 'domcontentloaded'
    });
    await click('Paste data');
    await page
      .getByLabel('Paste CSV or spreadsheet data')
      .fill('ID,Product,Price\n1,A,-\n2,B,10\n3,C,\n4,D,-');
    await click('Import');
    const price = (n) =>
      page
        .locator('.ts-sheet tbody tr')
        .nth(n - 2)
        .locator('td')
        .nth(3);
    await ask('can you tell me what should be fixed]');
    await page
      .locator('.ts-log')
      .getByText(/Empty cells/)
      .first()
      .waitFor();
    await ask('it has empty columns, i want that to be changed to tbd');
    await click('Apply edit');
    assert.equal(await price(4).textContent(), 'tbd');
    await click('Revert last change');
    await price(5).click();
    await click('Assistant context');
    await page.getByRole('radio', { name: /Selected cells/ }).check();
    await page.getByLabel('Question for Groq').fill('price cell 5c');
    await click('Send once to Groq');
    await page
      .locator('.ts-log')
      .getByText(/What should C5/)
      .waitFor();
    await click('Assistant context');
    await page.getByRole('radio', { name: /Selected cells/ }).check();
    await page
      .getByLabel('Question for Groq')
      .fill('i want it to be changed to null');
    await click('Send once to Groq');
    await page
      .locator('.ts-plan')
      .getByText(/Clear cells.*C5/)
      .waitFor();
    assert.equal(await price(5).textContent(), '-');
    await click('Apply edit');
    assert.equal((await price(5).textContent()).trim(), '');
    assert.equal(await price(2).textContent(), '-');
    await click('Revert last change');
    assert.equal(await price(5).textContent(), '-');
    await ask('Set C5 to "null"');
    await click('Apply edit');
    assert.equal(await price(5).textContent(), 'null');
    assert.equal(sent, 0);
    console.log(
      'PASS C5 only, null vs literal, undo, blank fill, local diagnostics, no Groq POST'
    );
  } catch (e) {
    console.error(e);
    process.exitCode = 1;
  } finally {
    await browser.close();
  }
})();
