const { chromium } = require('@playwright/test');
const assert = require('node:assert/strict');
const x = require('xlsx');
const base = process.argv[2] || 'http://127.0.0.1:4178';
(async () => {
  const b = await chromium.launch({ channel: 'chrome' });
  try {
    const p = await b.newPage({ viewport: { width: 390, height: 840 } });
    p.on('pageerror', (e) => console.log('Page error', e.message));
    p.on('console', (m) => {
      if (m.type() === 'error') console.log(m.text().slice(0, 110));
    });
    p.setDefaultTimeout(14000);
    await p.route('**/*', (r) =>
      new URL(r.request().url()).origin === base ? r.continue() : r.abort()
    );
    const click = (name) =>
      p.getByRole('button', { name, exact: true }).click();
    const load = async (file) => {
      const event = p.waitForEvent('filechooser');
      await click('Choose file');
      await (await event).setFiles(file);
    };
    const review = p.getByLabel('Paste CSV or spreadsheet data');
    await p.goto(base + '/tables');
    const book = x.utils.book_new();
    x.utils.book_append_sheet(
      book,
      x.utils.aoa_to_sheet([
        ['Name', 'Count'],
        ['Foo', '1']
      ]),
      'Old'
    );
    x.utils.book_append_sheet(
      book,
      x.utils.aoa_to_sheet([
        ['Code', 'Qty'],
        ['0002', 12],
        ['0001', 8]
      ]),
      'Stock'
    );
    await load({
      name: 'test.xlsx',
      mimeType:
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      buffer: x.write(book, { type: 'buffer', bookType: 'xlsx' })
    });
    await p.getByLabel('Worksheet').selectOption('1');
    await require('@playwright/test').expect(review).toHaveValue(/0002/);
    await click('Import');
    await click('Recipes');
    await p.getByText('Automate with instructions').click();
    await p.getByLabel('Describe your cleanup').fill('trim; sort by Code asc');
    await click('Preview commands');
    await click('Replace preview steps');
    await click('Apply cleanup');
    assert.equal(await p.locator('tbody td').nth(1).textContent(), '0001');
    await click('Append another file');
    await review.fill('Qty,Code\n25,0003');
    await click('Import');
    await click('Confirm mapping');
    await click('Show sheet');
    await p.getByText('0003', { exact: true }).waitFor();
    await click('Recipes');
    await click('Undo last append');
    assert.equal(await p.getByText('0003', { exact: true }).count(), 0);
    await p.getByText('Keep a snapshot').click();
    const [snap] = await Promise.all([
      p.waitForEvent('download'),
      click('Save current snapshot')
    ]);
    const snapshot = require('node:fs').readFileSync(await snap.path());
    assert.equal(JSON.parse(snapshot).grid[1][0], '0002');
    await click('Save recipe');
    await p.getByLabel('Recipe name').fill('Two columns');
    await click('Save on device');
    p.once('dialog', (d) => d.accept());
    await click('Close tables');
    await load({
      name: 'restore.tables.json',
      mimeType: 'application/json',
      buffer: snapshot
    });
    await click('Show sheet');
    await p.getByText('0001', { exact: true }).waitFor();
    p.once('dialog', (d) => d.accept());
    await click('Close tables');
    await p.getByText('Batch cleanup & recipe files').click();
    await p.locator('input[multiple]').setInputFiles(
      ['Code,Qty\n01,22', 'ID,Count\n02,33'].map((v, i) => ({
        name: 'batch' + i + '.csv',
        mimeType: 'text/csv',
        buffer: Buffer.from(v)
      }))
    );
    await p.getByText('Download Excel', { exact: true }).waitFor();
    await p.getByText(/Match every column/).waitFor();
    console.log(
      'PASS multi-sheet XLSX, commands, append, undo and batch isolation'
    );
    const image = await p.evaluate(() => {
      const c = document.createElement('canvas');
      c.width = 860;
      c.height = 270;
      const g = c.getContext('2d');
      g.fillStyle = 'white';
      g.fillRect(0, 0, c.width, c.height);
      g.fillStyle = 'black';
      g.font = '30px Arial';
      [
        ['Product', 'Quantity', 'Price'],
        ['Keyboard', '312', '150'],
        ['Monitor', '240', '380'],
        ['Laptop', '456', '750']
      ].forEach((row, r) =>
        row.forEach((v, i) => g.fillText(v, 30 + i * 280, 45 + 60 * r))
      );
      return c.toDataURL().split(',')[1];
    });
    await load({
      name: 'table.png',
      mimeType: 'image/png',
      buffer: Buffer.from(image, 'base64')
    });
    await p
      .getByLabel('I checked the recognized cells')
      .waitFor({ timeout: 35000 });
    console.log('OCR sample', await review.inputValue());
    assert((await review.inputValue()).includes('Monitor'));
    await p.getByLabel('I checked the recognized cells').check();
    await click('Import');
    await p.getByText('Monitor', { exact: true }).waitFor();
    assert.equal(
      await p.locator('.ts-sheet thead tr:first-child th').count(),
      4
    );
    await p.waitForTimeout(300);
    assert(
      await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)
    );
    console.log('PASS screenshot to editable grid, mobile');
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
