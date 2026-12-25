import { describe, it, expect } from 'vitest';
import {
  parse,
  align,
  clean,
  recommend,
  weekOne,
  weekTwo,
  compare,
  csv,
  empty
} from './engine';
describe('Tables', () => {
  it('preserves each raw value, including newlines, leading zeroes and commas', () => {
    expect(
      parse('ID,City,Notes\r\n001,"Paris, FR","a\nb"\r\n002,東京,  ')
    ).toEqual([
      ['ID', 'City', 'Notes'],
      ['001', 'Paris, FR', 'a\nb'],
      ['002', '東京', '  ']
    ]);
  });
  it('matches the weekly demo by ID, not row order', () => {
    const a = parse(weekOne),
      b = parse(weekTwo),
      rules = recommend(a[0]);
    const first = clean(a, rules);
    expect(first.removed).toBe(1);
    expect(first.missing).toBe(1);
    const second = clean(align(b, a[0], b[0]), rules);
    const diff = compare(first.out, second.out, 'SKU');
    expect(diff.totals).toEqual({
      added: 1,
      removed: 1,
      changed: 2,
      unchanged: 1
    });
    expect(diff.report).toContainEqual([
      'Changed',
      '0012',
      'Price',
      '1299',
      '1199'
    ]);
    expect(diff.report).toContainEqual(['Changed', '0014', 'Price', '', '899']);
    expect(a).toEqual(parse(weekOne));
  });
  it('rejects conflicting keys, missing fields and ambiguous headers', () => {
    const rows = parse('Key,Data\n1,A\n1,B');
    expect(() => compare(rows, rows, 'Key')).toThrow(/repeated/);
    expect(() => parse('A,A\n1,2')).toThrow();
    expect(() => parse('A,B\n1,2\n3', ',')).toThrow();
    expect(() => align(rows, rows[0], ['Data', 'Data'])).toThrow();
  });
  it('supports tabs, reordering and exact duplicate removal', () => {
    const data = parse('Name\tID\nFoo\t03\nFoo\t03\nfoo\t03');
    expect(
      clean(align(data, ['Key', 'Value'], ['ID', 'Name']), {
        ...empty,
        unique: true
      }).out
    ).toEqual([
      ['Key', 'Value'],
      ['03', 'Foo'],
      ['03', 'foo']
    ]);
  });
  it('keeps ambiguous and foreign prices unchanged', () => {
    const data = parse(
      'ID;Price\n01;₹1,20,500.00\n02;22,20\n03;$10\n04;0',
      ';'
    );
    const result = clean(data, recommend(data[0]));
    expect(result.invalid).toBe(2);
    expect(result.out.slice(1).map((r) => r[1])).toEqual([
      '120500.00',
      '22,20',
      '$10',
      '0'
    ]);
  });
  it('escapes formula-like spreadsheet values', () => {
    expect(
      csv([
        ['A', 'B'],
        [' =1+2', '@foo']
      ])
    ).toContain("' =1+2");
  });
});
