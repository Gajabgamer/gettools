const { chromium } = require('@playwright/test');
const x = require('xlsx');
const papa = require('papaparse');
const assert = require('node:assert/strict');
const base = process.argv[2] || 'http://127.0.0.1:4178';
(async () => {
  const b = await chromium.launch({ channel: 'chrome' });
  const p = await b.newPage({ viewport: { width: 1366, height: 830 } });
  try {
    const errors = [];
    p.on('pageerror', (e) => {
      console.error(e.message);
      errors.push(e.message);
    });
    p.setDefaultTimeout(15000);
    await p.route('**/api/tables/plan', (r) =>
      r.fulfill({ json: { available: true } })
    );
    const click = (name) =>
      p.getByRole('button', { name, exact: true }).first().click();
    async function enter(rows) {
      await p.goto(base + '/tables', { waitUntil: 'domcontentloaded' });
      await click('Paste data');
      await p
        .getByLabel('Paste CSV or spreadsheet data')
        .fill(papa.unparse(rows));
      await click('Import');
    }
    await enter([
      ['ID', 'steps_json'],
      ['001', '[{"phase":"A","state":"DONE"},{"phase":"B","state":"OPEN"}]'],
      ['002', '[]'],
      ['003', '{bad']
    ]);
    await click('Assistant context');
    assert.equal(await p.getByRole('dialog').count(), 0);
    await p.getByRole('radio', { name: /Smart context/ }).check();
    await click('Don’t show again');
    await click('Cancel');
    await click('Assistant context');
    await p.getByRole('radio', { name: /Full sheet/ }).check();
    assert.equal(await p.locator('.ts-reminder').count(), 0);
    await click('Cancel');
    const ask = p.getByLabel('Ask Tables', { exact: true });
    await ask.fill('Flatten steps_json');
    await ask.press('Enter');
    await click('Steps (2)');
    await p.locator('.ts-output').getByText('OPEN').waitFor();
    await click('Apply workbook');
    const dl = p.waitForEvent('download');
    await click('Download Excel');
    const book = x.readFile(await (await dl).path());
    assert.deepEqual(book.SheetNames, ['Records', 'Steps', 'Review']);
    assert.equal(book.Sheets.Steps.B2.v, '001');
    assert.equal(book.Sheets.Records.C2.v, '2');
    await click('Save pack settings');
    await click('Revert');
    await p.getByLabel('Actions for steps_json').selectOption('json:count');
    await click('Records (3)');
    await p.locator('.ts-output').getByText('step_count').waitFor();
    await click('Revert');
    await click('Recipes');
    await click('Reuse saved settings');
    await click('Steps (2)');
    await click('Revert');
    await enter([
      ['SKU', 'Price', 'Currency'],
      [' 001 ', '45', 'INR'],
      ['002', 'bad', 'INR']
    ]);
    await click('Transform');
    await click('E-commerce SKU Sheet');
    await click('Catalogue (1)');
    await click('Revert');
    await enter([
      ['Invoice', 'Vendor', 'Currency', 'Amount'],
      ['001', 'A', 'USD', '45.10']
    ]);
    await click('Recipes');
    await click('Invoice / Ledger Reconciliation');
    await p
      .locator('.ts-run input[type=file]')
      .setInputFiles({
        name: 'ledger.csv',
        mimeType: 'text/csv',
        buffer: Buffer.from(
          'Reference,Supplier,Currency,Total\n001,A,USD,45.10'
        )
      });
    await click('Matched (1)');
    await click('Revert');
    await ask.fill('uppercase Vendor');
    await ask.press('Enter');
    await click('Apply cleanup');
    await click('Revert last change');
    assert.deepEqual(errors, []);
    console.log(
      'PASS inline privacy + reminder, JSON chat/column/replay + workbook, SKU, ledger, apply + revert'
    );
  } catch (e) {
    console.log((await p.locator('.ts-side').innerText()).slice(-600));
    throw e;
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
