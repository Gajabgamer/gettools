import { expect, it, vi } from 'vitest';
import { clean, empty, parse } from './engine';
import { execute, Step, convertDate } from './pipeline';
import { inspect, template } from './quality';
import { batchItem, aiPlan, readRecipe, validatePlan } from './workflows';
const source = parse(
  'ID,Name,Status,Price\r\n001," Ada ",Available,"₹1,299"\r\n001,Ada,Available,"₹1,299"\r\n002,Ben,Sold,499\r\n002,Ben,Sold,499\r\n003,"West, Jo",Available,\r\n004,LEO,Sold,800\r\n005,Mia,Available,330\r\n005,Mia,Sold,340'
);
const trim: Step = { op: 'trim' },
  dedupe: Step = { op: 'dedupe' };
it('fixes the comparison CSV for old and new recipes and honors explicit order', () => {
  expect(clean(source, { ...empty, unique: true, trim: true }).out.length).toBe(
    7
  );
  const good = execute(source, [trim, dedupe]);
  expect(good.out[1][0]).toBe('001');
  expect(good.removed).toBe(2);
  expect(good.out[3][1]).toBe('West, Jo');
  expect(execute(source, [dedupe, trim]).out.length).toBe(8);
  expect(execute(source, [trim, { ...dedupe, off: true }]).out.length).toBe(9);
});
it('keeps conflicting rows for explicit review, including in batches', () => {
  const steps = [trim, { ...dedupe, columns: ['ID'] }];
  const result = execute(source, steps);
  expect(result.conflicts.length).toBe(1);
  const c = result.conflicts[0];
  expect(c.mergeable).toBe(false);
  expect(execute(source, steps, { [c.id]: 'last' }).out.at(-1)?.[3]).toBe(
    '340'
  );
  expect(execute(source, steps, { [c.id]: 'first' }).out.at(-1)?.[3]).toBe(
    '330'
  );
  expect(execute(source, steps, { [c.id]: 'both' }).out.length).toBe(7);
  const recipe = readRecipe(
    JSON.stringify({
      name: 'Clean',
      key: 'ID',
      version: 1,
      headers: source[0],
      rules: { ...empty, steps }
    })
  );
  expect(() =>
    batchItem('ID,Name,Status,Price\n1,A,B,2\n1,A,B,3', recipe)
  ).toThrow(/conflicting/);
});
it('merges complementary fields but preserves incomplete keys', () => {
  const a = execute(
    [
      ['ID', 'Name', 'Phone'],
      ['1', '', '123'],
      ['1', 'Jo', ''],
      ['', 'Joe', ''],
      ['', 'Joe', '']
    ],
    [{ op: 'dedupe', columns: ['ID'], mode: 'merge' }]
  );
  expect(a.out[1]).toEqual(['1', 'Jo', '123']);
  expect(a.removed).toBe(1);
});
it('supports literal, regex, title, prefix, suffix, conditional and generated fields', () => {
  const result = execute(
    [
      ['Name', 'Location'],
      ['jO hILL', 'New York'],
      ['max', 'LA']
    ],
    [
      { op: 'case', mode: 'title', column: 'Name' },
      {
        op: 'replace',
        column: 'Location',
        mode: 'literal',
        find: 'New',
        value: 'Old'
      },
      {
        op: 'prefix',
        column: 'Name',
        value: 'Dr ',
        when: 'Location',
        test: 'contains',
        match: 'York'
      },
      { op: 'suffix', column: 'Name', value: '!' },
      {
        op: 'regex',
        column: 'Location',
        find: '(old) (.*)',
        value: '$2, $1',
        flags: 'gi'
      },
      { op: 'constant', name: 'Batch', value: 'A' },
      {
        op: 'join',
        columns: ['Name', 'Location'],
        value: ' / ',
        name: 'Label'
      },
      {
        op: 'split',
        column: 'Label',
        find: ' / ',
        name: 'Person',
        value: 'City'
      }
    ]
  );
  expect(result.problem).toBe('');
  expect(result.out[1]).toEqual([
    'Dr Jo Hill!',
    'York, Old',
    'A',
    'Dr Jo Hill! / York, Old',
    'Dr Jo Hill!',
    'York, Old'
  ]);
  expect(result.out[2][0]).toBe('Max!');
});
it('does not invent ambiguous dates or exchange rates', () => {
  expect(convertDate('29/02/2024', 'DMY')).toBe('2024-02-29');
  expect(convertDate('29/02/2023', 'DMY')).toBeUndefined();
  const result = execute(
    [['Amount'], ['1.234,50'], ['$890']],
    [{ op: 'money', column: 'Amount', locale: 'de-DE', mode: 'EUR' }]
  );
  expect(result.out[1][0]).toContain('1.234,50');
  expect(result.out[2][0]).toBe('$890');
  expect(result.invalid).toBe(1);
});
it('checks quality and formats contact information without hiding invalid values', () => {
  const grid = [
    ['ID', 'Email', 'Phone', 'Date'],
    ['1', ' A@b.co ', '+1 800 234 1234', '01/02/2025'],
    ['2', 'abc', '83', '31/02/2025']
  ];
  const q = inspect(grid, ['ID']);
  expect(q.score).toBe(0);
  expect(q.issues.get('Ambiguous dates')?.size).toBe(1);
  const cleaned = execute(grid, template('Contacts', grid, q.types));
  expect(cleaned.out[1][1]).toBe('a@b.co');
  expect(cleaned.out[2][2]).toBe('83');
});
it('filters, fills, sorts by multiple columns, and deterministically shuffles', () => {
  const input = [
    ['City', 'Price'],
    ['P', '20'],
    ['A', '4'],
    ['P', '3'],
    ['A', '']
  ];
  const r = execute(input, [
    { op: 'fill', column: 'Price', value: '8' },
    { op: 'filter', column: 'Price', mode: 'greater than', value: '3' },
    { op: 'sort', columns: ['City', 'Price'] }
  ]);
  expect(r.indexes).toEqual([2, 4, 1]);
  expect(r.filtered).toBe(1);
  const steps: Step[] = [{ op: 'shuffle', seed: 43 }];
  expect(execute(input, steps).indexes).toEqual(execute(input, steps).indexes);
});
it('validates generated plans, malformed regex, and dependencies', async () => {
  expect(
    execute(source, [{ op: 'regex', column: 'Name', find: '(' }]).problem
  ).toMatch(/Step 1/);
  expect(() =>
    validatePlan({ steps: [{ op: 'case', column: 'Missing' }] }, source[0])
  ).toThrow();
  vi.stubGlobal('LanguageModel', {
    availability: async () => 'available',
    create: async () => ({
      destroy: () => {},
      prompt: async () =>
        '{"steps":[{"op":"trim"},{"op":"case","column":"Name","mode":"title"},{"op":"dedupe"}]}'
    })
  });
  try {
    expect((await aiPlan('tidy the names', source[0])).steps?.length).toBe(3);
  } finally {
    vi.unstubAllGlobals();
  }
});
