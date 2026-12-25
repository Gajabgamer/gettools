const { chromium } = require('@playwright/test');
const assert = require('node:assert/strict');
(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  const page = await browser.newPage({
    viewport: { width: 1400, height: 880 }
  });
  const real = !!process.env.REAL_AGENT;
  try {
    page.setDefaultTimeout(50000);
    const click = (name) =>
      page.getByRole('button', { name, exact: true }).first().click();
    const send = async (text) => {
      await page.getByLabel('Agent instruction').fill(text);
      await click('Send to agent');
    };
    const requests = [];
    const steps = [
      { op: 'trim', column: 'Location' },
      {
        op: 'calculate',
        name: 'Revenue',
        mode: 'multiply',
        columns: ['Units', 'Rate']
      }
    ];
    await page.route('**/api/tables/plan', async (r) => {
      if (r.request().method() === 'GET')
        return real ? r.continue() : r.fulfill({ json: { available: true } });
      const { agent } = r.request().postDataJSON();
      requests.push(agent);
      if (real) return r.continue();
      const response = (kind, message, steps = []) =>
        r.fulfill({ json: { kind, message, steps } });
      if (agent.phase === 'verify') {
        if (!agent.observations.length)
          return response('inspect', 'Check totals', [
            { op: 'metric', mode: 'sum', column: 'Revenue' }
          ]);
        return response('verified', 'Reviewed the output.');
      }
      if (agent.proposal) return response('implement', 'Proceed.');
      if (!agent.observations.length)
        return response('inspect', 'Check input', [
          { op: 'profile', columns: ['Rate', 'Units'] }
        ]);
      return response(
        'plan',
        'Trim locations and multiply units by rate.',
        steps
      );
    });
    await page.goto((process.argv[2] || 'http://127.0.0.1:4178') + '/tables', {
      waitUntil: 'domcontentloaded'
    });
    await click('Paste data');
    await page
      .getByLabel('Paste CSV or spreadsheet data')
      .fill('Location,Units,Rate\nPRIVATE_WEST ,2,7\nEast,3,9');
    await click('Import');
    await click('Agent');
    await send(
      'Trim spaces in Location and add a new Revenue column equal to Units multiplied by Rate.'
    );
    const first = page.locator('.ts-sheet tbody tr').first();
    await page.getByText('Proposed plan', { exact: true }).waitFor();
    assert.equal(await first.locator('td').count(), 4);
    assert(!requests.some((r) => r.phase === 'verify'));
    if (real) await click('Implement plan');
    else await send('Please proceed with the proposal.');
    await page.getByText('Reviewed by Groq', { exact: true }).waitFor();
    assert.equal(await first.locator('td').count(), 4);
    assert(
      requests.some(
        (r) =>
          r.phase === 'verify' && r.execution.after.headers.includes('Revenue')
      )
    );
    assert(!JSON.stringify(requests).includes('PRIVATE_WEST'));
    if (!real)
      assert(JSON.stringify(requests.at(-1).observations).includes('41'));
    await click('Apply changes');
    assert.equal(await first.locator('td').last().textContent(), '14');
    await click('Revert last change');
    assert.equal(await first.locator('td').count(), 4);
    await page.setViewportSize({ width: 390, height: 820 });
    assert(await page.getByLabel('Agent instruction').isVisible());
    assert(
      await page
        .locator('.ts-agent')
        .evaluate((e) => e.scrollWidth <= e.clientWidth + 2)
    );
    console.log(
      'PASS',
      real ? 'Groq' : 'mock',
      requests.length,
      'turns · plan, approval, isolated execution, verification, privacy, apply, undo, mobile'
    );
  } catch (e) {
    console.error(
      await page
        .locator('.ts-agent')
        .first()
        .textContent({ timeout: 1500 })
        .catch(() => ''),
      e
    );
    process.exitCode = 1;
  } finally {
    await browser.close();
  }
})();
