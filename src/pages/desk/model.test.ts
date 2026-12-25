import { it, expect } from 'vitest';
import {
  recommend,
  empty,
  create,
  pause,
  parseBackup,
  safeLink
} from './model';
it('keeps notes and unestimated tasks out of short breaks', () => {
  const a = { ...create('A'), minutes: 10 },
    b = { ...create('B'), minutes: 11 };
  expect(
    recommend(
      [b, create('C'), { ...a, note: true }, a, { ...a, done: true }],
      10
    )
  ).toEqual([a]);
});
it('resumes the latest task by default and prioritizes deadlines in a budget', () => {
  const a = { ...create('A'), minutes: 8, last: 55 },
    b = { ...create('B'), minutes: 8, due: '2027-01-01' };
  expect(recommend([b, a], 0)[0]).toBe(a);
  expect(recommend([a, b], 10)[0]).toBe(b);
});
it('pauses once, preserving the draft and adding elapsed time', () => {
  const a = create('Test');
  const d = pause(
    { ...empty, items: [a], session: { id: a.id, start: 100, duration: 10 } },
    5200
  );
  expect(pause(d, 5300).items[0].elapsed).toBe(5100);
  expect(d.session).toBeUndefined();
});
it('validates backup links and assigns fresh identities', () => {
  const a = create('Test');
  expect(parseBackup(JSON.stringify({ ...empty, items: [a] }))[0].id).not.toBe(
    a.id
  );
  expect(safeLink('javascript:void(0)')).toBe('');
  expect(() =>
    parseBackup(
      JSON.stringify({
        ...empty,
        items: [{ ...a, links: ['data:text/plain,hi'] }]
      })
    )
  ).toThrow();
});
