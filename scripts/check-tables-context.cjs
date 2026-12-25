const { chromium } = require('@playwright/test');
const assert = require('node:assert/strict');
const base = process.argv[2] || 'http://127.0.0.1:4178';
(async () => {
  const b = await chromium.launch({ channel: 'chrome' });
  try {
    const p = await b.newPage({ viewport: { width: 1366, height: 850 } });
    p.setDefaultTimeout(18000);
    const posts = [];
    await p.route('**/api/tables/plan', async (r) => {
      if (r.request().method() === 'GET')
        return process.env.REAL_CONTEXT
          ? r.continue()
          : r.fulfill({ json: { available: true } });
      const body = r.request().postDataJSON();
      posts.push(body);
      if (process.env.REAL_CONTEXT) return r.continue();
      return r.fulfill({
        json: body.analysis
          ? { kind: 'analysis', message: 'Test answer ' + posts.length }
          : { kind: 'unsupported', message: 'No edits' }
      });
    });
    const click = (name) =>
      p.getByRole('button', { name, exact: true }).first().click();
    await p.goto(base + '/tables', { waitUntil: 'domcontentloaded' });
    await click('Paste data');
    await p
      .getByLabel('Paste CSV or spreadsheet data')
      .fill('Fruit,Quantity\nApple,25\nPear,40');
    await click('Import');
    await p.locator('.ts-sheet tbody td').nth(1).click();
    const menu = () => click('Assistant context');
    const radio = (name) =>
      p.getByRole('radio', { name: new RegExp(name) }).check();
    await menu();
    await radio('Full sheet');
    await click('Cancel');
    assert.equal(posts.length, 0);
    for (const [i, name] of [
      'Selected cells',
      'Smart context',
      'Full sheet'
    ].entries()) {
      if (i === 2) await p.setViewportSize({ width: 390, height: 844 });
      await menu();
      assert(await p.getByRole('radio', { name: /Private/ }).isChecked());
      await radio(name);
      await p
        .getByLabel('Question for Groq')
        .fill(
          [
            'What fruit is in this selection?',
            'How many blank values are there?',
            'Which fruit has the largest quantity?'
          ][i]
        );
      const response = p.waitForResponse(
        (r) =>
          r.url().endsWith('/api/tables/plan') &&
          r.request().method() === 'POST'
      );
      await click('Send once to Groq');
      const result = await (await response).json();
      assert.equal(result.kind, 'analysis');
      await p.getByText('Groq · ' + result.message, { exact: true }).waitFor();
      console.log(name, result.message.slice(0, 100));
    }
    assert.deepEqual(posts[0].analysis, {
      mode: 'selection',
      headers: ['Fruit'],
      rows: [['Apple']]
    });
    assert(!/Apple|Pear|25|40/.test(JSON.stringify(posts[1].analysis)));
    assert.deepEqual(posts[2].analysis.rows, [
      ['Apple', '25'],
      ['Pear', '40']
    ]);
    await menu();
    await p.getByLabel('Use Groq for natural language').check();
    await click('Done');
    await p
      .getByLabel('Ask Tables', { exact: true })
      .fill('Please change Fruit to uppercase');
    const next = p.waitForRequest(
      (r) => r.url().endsWith('/api/tables/plan') && r.method() === 'POST'
    );
    await click('Send');
    const body = (await next).postData();
    assert(!/Apple|Pear|analysis/.test(body));
    console.log(
      'PASS cancel, selected cells only, summary counts, full sheet, mobile and return to private'
    );
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
