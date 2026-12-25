import { expect, it } from 'vitest';
import { defaults, runPack, intent } from './packs';
import { labels } from './pipeline';
import { capabilities } from './capabilities.mjs';
it('exposes every pipeline operation to the assistant', () => {
  for (const key of Object.keys(labels))
    expect(Object.hasOwn(capabilities, key)).toBe(true);
});
it('keeps parent identities, long values and parse failures', () => {
  const grid = [
    ['ID', 'steps_json'],
    [
      '001',
      '[{"phase":"FINDING","id":1234567890123456789,"ok":false},{"phase":"DONE","id":0,"ok":true}]'
    ],
    ['002', '[]'],
    ['003', '[invalid']
  ];
  const config = intent('flatten steps_json', grid, [])!;
  const out = runPack({ grid, config });
  expect(out.parts.map((p) => p.rows.length - 1)).toEqual([3, 2, 1]);
  expect(out.parts[0].rows.map((r) => r[2])).toEqual([
    'step_count',
    '2',
    '0',
    ''
  ]);
  expect(out.parts[1].rows[1]).toEqual([
    '2',
    '001',
    '1',
    'FINDING',
    '1234567890123456789',
    'false'
  ]);
  expect(
    runPack({
      grid,
      config: { ...config, mode: 'last' }
    }).parts[0].rows[1].slice(-3)
  ).toEqual(['DONE', '0', 'true']);
});
it('handles nested arrays by path and distinct primitive values', () => {
  const grid = [
    ['id', 'json'],
    ['01', '{"items":[null,false,0,""]}']
  ];
  const config = { ...intent('expand JSON', grid, [])!, path: '/items' };
  expect(
    runPack({ grid, config })
      .parts[1].rows.slice(1)
      .map((v) => v.at(-1))
  ).toEqual(['null', 'false', '0', '""']);
});
it('retains variants and separates duplicate SKUs', () => {
  const grid = [
    ['SKU', 'Variant', 'Currency', 'Price'],
    ['001 ', 'a', 'INR', '10'],
    ['001', 'b', 'INR', '20'],
    ['001', 'b', 'INR', '10']
  ];
  const output = runPack({
    grid,
    config: intent('clean SKU sheet', grid, [])!
  });
  expect(output.parts[0].rows[1][0]).toBe('001');
  expect(output.issues).toBe(2);
});
it('reconciles independent schemas with exact tolerances and exceptions', () => {
  const grid = [
    ['Invoice', 'Vendor', 'Amount', 'Currency'],
    ['1', 'A', '10000000000000001.10', 'USD'],
    ['2', 'B', '20', 'USD'],
    ['3', 'A', '2', 'EUR'],
    ['3', 'A', '2', 'EUR']
  ];
  const other = [
    ['supplier', 'total', 'reference', 'ccy'],
    ['A', '10000000000000001.11', '1', 'USD'],
    ['B', '20.02', '2', 'USD'],
    ['C', '2', '3', 'EUR']
  ];
  const out = runPack({
    grid,
    other,
    config: {
      kind: 'ledger',
      fields: { ...defaults(grid[0]), ...defaults(other[0], 'other_') },
      mode: 'all',
      tolerance: '0.01'
    }
  });
  expect(out.parts.map((p) => p.rows.length - 1)).toEqual([1, 1, 0, 1, 2, 2]);
  expect(out.parts[0].rows[1][5]).toBe('-0.01');
});
