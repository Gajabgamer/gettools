const { chromium } = require('@playwright/test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const Papa = require('papaparse');
const base = process.argv[2] || 'http://127.0.0.1:4178';
const sample =
  'ID,Name,Status,Price\r\n001," Ada ",Available,"₹1,299"\r\n001,Ada,Available,"₹1,299"\r\n002,Ben,Sold,499\r\n002,Ben,Sold,499\r\n003,"West, Jo",Available,\r\n004,LEO,Sold,800\r\n005,Mia,Available,330\r\n005,Mia,Sold,340';
(async () => {
  const b = await chromium.launch({ channel: 'chrome' });
  try {
    const p = await b.newPage({ viewport: { width: 1360, height: 920 } });
    p.setDefaultTimeout(10000);
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    const click = (name) =>
      p.getByRole('button', { name, exact: true }).click();
    const add = async (op) =>
      p.getByLabel('Add transformation').selectOption(op);
    const download = async () => {
      await click('Export');
      await p.getByLabel('Format', { exact: true }).selectOption('csv');
      const [file] = await Promise.all([
        p.waitForEvent('download'),
        click('Download')
      ]);
      await click('Recipes');
      return Papa.parse(fs.readFileSync(await file.path(), 'utf8')).data;
    };
    await p.goto(base + '/tables', { waitUntil: 'domcontentloaded' });
    await click('Paste data');
    await p.getByLabel('Paste CSV or spreadsheet data').fill(sample);
    await click('Import');
    await click('Recipes');
    await p
      .locator('#recipe')
      .getByText('Remove exact duplicates', { exact: true })
      .click();
    await p.getByText('Trim outer spaces', { exact: true }).click();
    await click('Apply cleanup');
    const rows = await download();
    assert.equal(rows.length, 7);
    assert.equal(rows[1][0], '001');
    assert.equal(rows[6][3], '340');
    console.log('PASS comparison CSV exported 6 of 8 rows with both prices');
    await click('2. Remove duplicates');
    await click('ID');
    await click('Review conflicting records ↑');
    await p.getByText(/Review duplicate keys/).waitFor();
    await click('Export');
    assert(
      await p
        .getByRole('button', { name: 'Download', exact: true })
        .isDisabled()
    );
    await p.locator('.ts-head button').filter({ hasText: 'Review' }).click();
    await click('Keep last');
    await click('Recipes');
    await click('Apply cleanup');
    assert.equal((await download()).length, 6);
    await add('case');
    await p.getByLabel('Column', { exact: true }).selectOption('Name');
    await click('Apply cleanup');
    if (process.env.TABLE_SHOTS)
      await p.screenshot({ path: '../t2-desktop.png' });
    await add('join');
    await p.getByLabel('New column name').fill('Joined');
    await click('Apply cleanup');
    const joined = await download();
    assert.equal(joined[1][4], '001 Ada');
    await p.setViewportSize({ width: 360, height: 810 });
    await p.waitForTimeout(350);
    if (process.env.TABLE_SHOTS)
      await p.screenshot({ path: '../t2-mobile.png' });
    assert(
      await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)
    );
    await click('Move step 4 up');
    await click('Apply cleanup');
    await click('Save recipe');
    await p.getByLabel('Recipe name').fill('My test');
    await click('Save on device');
    console.log(
      'PASS conflict review, new columns, case, mobile, reorder and save'
    );
    p.once('dialog', (d) => d.accept());
    await click('Export');
    await click('Open in Transpose CSV');
    await p.waitForURL('**/csv/transpose-csv');
    await p.waitForFunction(() =>
      [...document.querySelectorAll('textarea')].some((e) =>
        e.value.includes('001 Ada')
      )
    );
    await p.goto(base + '/tables', { waitUntil: 'domcontentloaded' });
    await click('Run recipe');
    await p
      .getByLabel('Paste CSV or spreadsheet data')
      .fill('ID,Name,Status,Price\n006,joe,Available,20');
    await click('Import');
    await click('Confirm mapping');
    await click('Apply cleanup');
    assert.equal((await download())[1][4], '006 joe');
    await p.getByLabel('Start with a template').selectOption('Contacts');
    await click('Apply cleanup');
    assert.equal((await download())[1][1], 'Joe');
    await p.setViewportSize({ width: 1360, height: 920 });
    await p.evaluate(() => scrollTo(0, 0));
    await p.waitForTimeout(400);
    if (process.env.TABLE_SHOTS)
      await p.screenshot({ path: '../t2-overview.png' });
    p.once('dialog', (d) => d.accept());
    await click('Export');
    await click('Open in JSON formatter');
    await p.waitForURL('**/json/prettify');
    await p.waitForFunction(
      () =>
        document.body.innerText.includes('Joe') ||
        [...document.querySelectorAll('textarea')].some((el) =>
          el.value.includes('Joe')
        ),
      {},
      { timeout: 35000 }
    );
    console.log(
      'PASS replay ordered recipe, contacts template and JSON handoff'
    );
    assert.deepEqual(errors, []);
    console.log('PASS local tool handoff');
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
