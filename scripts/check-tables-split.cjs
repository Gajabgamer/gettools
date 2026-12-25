const { chromium } = require('@playwright/test');
const x = require('xlsx');
const assert = require('node:assert/strict');
(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    const page = await browser.newPage({
      viewport: { width: 1360, height: 840 }
    });
    page.setDefaultTimeout(12000);
    const posts = [];
    page.on('request', (r) => {
      if (r.method() === 'POST' && r.url().includes('/api/tables/plan'))
        posts.push(r.url());
    });
    const click = (name) =>
      page.getByRole('button', { name, exact: true }).first().click();
    await page.goto((process.argv[2] || 'http://127.0.0.1:4178') + '/tables', {
      waitUntil: 'domcontentloaded'
    });
    await click('Paste data');
    await page
      .getByLabel('Paste CSV or spreadsheet data')
      .fill(
        'ID,Task,Status\n001,First,Incomplete\n002,Next,Complete\n003,Last, completed '
      );
    await click('Import');
    const input = page.getByLabel('Ask Tables', { exact: true });
    async function send(q) {
      await input.fill(q);
      await input.press('Enter');
    }
    await send('hi');
    await page.getByText(/Hi! I can clean/).waitFor();
    await send('i need the complete and incomplete to be made in two sheets');
    await page.getByRole('dialog').waitFor();
    await page
      .getByRole('tab', { name: 'Incomplete (1)', exact: true })
      .click();
    await page.getByRole('dialog').getByText('001').waitFor();
    const download = page.waitForEvent('download');
    await click('Download workbook');
    const book = x.readFile(await (await download).path());
    assert.deepEqual(book.SheetNames, ['Complete', 'Incomplete']);
    assert.equal(book.Sheets.Complete.A2.v, '002');
    assert.equal(book.Sheets.Complete.A3.v, '003');
    assert.equal(book.Sheets.Incomplete.A2.v, '001');
    assert.equal(book.Sheets.Incomplete.A1.v, 'ID');
    assert.equal(posts.length, 0);
    await click('Close');
    await page.setViewportSize({ width: 390, height: 820 });
    await click('Export');
    await click('Split into worksheets');
    await page.getByLabel('Grouping column').selectOption('Status');
    await page
      .getByRole('dialog')
      .getByText(/3 worksheets/)
      .waitFor();
    assert(
      await page
        .getByRole('dialog')
        .evaluate((d) => d.scrollWidth <= d.clientWidth + 1)
    );
    console.log(
      'PASS greeting, exact split request, no Groq POST, Excel tab names, row assignments, leading zeros, mobile export'
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
