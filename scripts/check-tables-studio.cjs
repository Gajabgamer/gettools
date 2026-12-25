const { chromium } = require('@playwright/test');
const assert = require('node:assert/strict');
const base = process.argv[2] || 'http://127.0.0.1:4178';
(async () => {
  const b = await chromium.launch({ channel: 'chrome' });
  const p = await b.newPage({ viewport: { width: 1366, height: 768 } });
  try {
    p.setDefaultTimeout(18000);
    const errors = [];
    p.on('pageerror', (e) => {
      errors.push(e.message);
      console.log(e.message);
    });
    const posts = [];
    await p.route('**/api/tables/plan', async (route) => {
      if (route.request().method() === 'GET')
        return route.fulfill({ json: { available: true } });
      posts.push(route.request().postData());
      return route.fulfill({
        json:
          posts.length === 1
            ? { kind: 'clarify', message: 'Which date?', steps: [] }
            : {
                kind: 'plan',
                steps: [
                  {
                    op: 'dedupe',
                    columns: ['ID'],
                    column: 'Updated',
                    mode: 'latest'
                  }
                ]
              }
      });
    });
    const click = (name) =>
      p.getByRole('button', { name, exact: true }).first().click();
    const shot = async (n) => {
      if (process.env.TABLE_SHOTS)
        await p.screenshot({ path: '../studio-' + n + '.png' });
    };
    await p.goto(base + '/tables', { waitUntil: 'domcontentloaded' });
    await p.getByText('Try demo', { exact: true }).waitFor();
    await shot('start');
    const file = p.waitForEvent('filechooser');
    await click('Choose file');
    await (
      await file
    ).setFiles({
      name: 'Orders.csv',
      mimeType: 'text/csv',
      buffer: Buffer.from(
        'ID,Customer,Updated,City,Total,Status\n003,  Emon  ,2026-03-04,Agra,500,Paid\n003,Emon,2026-02-03,Agra,450,Open\n' +
          Array.from({ length: 120 }, (_, i) =>
            [
              i + 10,
              ['Nikita', 'Maya', 'Andrew', 'Sam'][i % 4],
              '2026-02-04',
              ['Delhi', 'Chennai', 'Pune', 'Mumbai'][i % 4],
              320 + i * 5,
              i % 3 ? 'Paid' : 'Open'
            ].join(',')
          ).join('\n')
      )
    });
    await p.locator('.ts-sheet').waitFor();
    await p.waitForTimeout(450);
    await shot('sheet');
    await p.getByLabel('Ask Tables', { exact: true }).fill('trim');
    await click('Send');
    await click('Apply cleanup');
    assert.equal(posts.length, 0);
    await click('Assistant context');
    await p.getByLabel('Use Groq for natural language').check();
    await click('Done');
    await p
      .getByLabel('Ask Tables', { exact: true })
      .fill('keep newest per ID');
    await click('Send');
    await p.getByText('Which date?', { exact: true }).waitFor();
    await p.getByLabel('Ask Tables', { exact: true }).fill('Updated');
    await click('Send');
    await p
      .getByText(/1 rows excluded/)
      .first()
      .waitFor();
    assert(!posts.join('').includes('Emon'));
    await shot('plan');
    await click('Apply cleanup');
    await click('Undo');
    await click('Redo');
    await click('Edit source');
    await p
      .locator('.ts-sheet tbody tr')
      .first()
      .locator('td')
      .nth(2)
      .dblclick();
    await p.getByLabel('Cell value').fill('New name');
    await p.keyboard.press('Enter');
    await p.locator('.ts-sheet').getByText('New name').waitFor();
    await click('Done editing');
    await click('Export');
    const dl = p.waitForEvent('download');
    await click('Download');
    assert((await dl).suggestedFilename());
    await p.setViewportSize({ width: 390, height: 844 });
    await click('Show sheet');
    await shot('mobile');
    await click('Ask Tables');
    await shot('chat');
    assert(
      await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)
    );
    await click('Show sheet');
    await click('Recipes');
    await shot('recipes');
    assert.deepEqual(errors, []);
    console.log(
      'PASS direct CSV, local preview, simulated Groq clarification, latest order, undo/redo, edits, export and mobile'
    );
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
