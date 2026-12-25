// Run against a production preview or an explicit site URL. Uses only synthetic data.
const { chromium } = require('@playwright/test');
const assert = require('node:assert/strict');
const x = require('xlsx');
const base = process.argv[2] || 'http://127.0.0.1:4178';
(async () => {
  const browser = await chromium.launch(
    process.env.TEST_CHROME ? { channel: 'chrome' } : {}
  );
  try {
    const p = await browser.newPage({ viewport: { width: 1280, height: 820 } });
    p.setDefaultTimeout(9000);
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    await p.route('**/*', (r) =>
      new URL(r.request().url()).origin === base ? r.continue() : r.abort()
    );
    const button = (name) =>
      p.getByRole('button', { name, exact: true }).click();
    const fits = async () =>
      assert(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth
        )
      );
    await p.goto(base + '/tables');
    await p.getByText('Try demo', { exact: true }).waitFor();
    assert.equal(await p.locator('script[src*="adsbygoogle"]').count(), 0);
    if (process.env.TABLE_SHOTS) await p.screenshot({ path: '../tables.png' });
    await button('Try demo');
    await button('Suggest fixes');
    await button('Apply cleanup');
    await button('Save recipe');
    await button('Save on device');
    await button('Recipes');
    await button('Try next week’s file');
    await p
      .getByRole('dialog')
      .locator('select')
      .first()
      .selectOption('Item ID');
    await button('Confirm mapping');
    await button('Review');
    await p.getByText('2 changed', { exact: true }).waitFor();
    await fits();
    await button('Export');
    const [file] = await Promise.all([
      p.waitForEvent('download'),
      button('Download')
    ]);
    const book = x.readFile(await file.path());
    assert.deepEqual(book.SheetNames, ['Data', 'Changes']);
    assert.equal(book.Sheets.Data.A2.v, '0014');
    assert.equal(book.Sheets.Data.A2.t, 's');
    assert.equal(book.Sheets.Changes.A2.v, 'Changed');
    await p.setViewportSize({ width: 360, height: 800 });
    await p.waitForTimeout(350);
    await fits();
    await button('Exit demo');
    await p.reload();
    await button('Run recipe');
    await p
      .getByLabel('Paste CSV or spreadsheet data')
      .fill('SKU,Product,Price,Availability\n0033,Bag,"₹1,234",Available');
    await button('Import');
    await button('Confirm mapping');
    await button('Apply cleanup');
    await button('Show sheet');
    await p.locator('td').filter({ hasText: /1234$/ }).waitFor();
    await fits();
    await button('Edit source');
    await p.locator('.ts-sheet tbody td').nth(2).dblclick();
    await p.getByLabel('Cell value').fill('Changed');
    await p.keyboard.press('Enter');
    await button('Done editing');
    await p.getByText('Changed', { exact: true }).waitFor();
    await button('Recipes');
    await button('Undo cleanup');
    await button('Show sheet');
    await p.getByText('Available', { exact: true }).waitFor();
    p.once('dialog', (dialog) => dialog.accept());
    await button('Close tables');
    const chooser = p.waitForEvent('filechooser');
    await button('Choose file');
    await (
      await chooser
    ).setFiles({
      name: 'example.tsv',
      mimeType: 'text/tab-separated-values',
      buffer: Buffer.from('ID\tStatus\n1001\tPending\n1002\tDone')
    });
    await button('Recipes');
    await button('Suggest fixes');
    await p.getByLabel('Add transformation').selectOption('replace');
    await p.getByLabel('Column', { exact: true }).selectOption('Status');
    await p.getByLabel('Find whole cell').fill('Pending');
    await p.getByLabel('Replace with').fill('Review');
    await button('Apply cleanup');
    await button('Show sheet');
    await p
      .locator('td')
      .filter({ hasText: /Review$/ })
      .waitFor();
    await fits();
    console.log('PASS file picker, tab-separated input, custom replacement');
    assert.deepEqual(errors, []);
    console.log(
      'PASS demo, recipe replay, mapping, Excel workbook, leading zeros, editing, undo, mobile'
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
