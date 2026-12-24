import { expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { tools } from './index';

it('includes every registered tool in the published sitemap', () => {
  const xml = readFileSync('public/sitemap.xml', 'utf8');
  const routes = new Set(
    Array.from(
      xml.matchAll(/<loc>(.*?)<\/loc>/g),
      (m) => new URL(m[1]).pathname
    )
  );
  expect(tools.filter((t) => !routes.has('/' + t.path))).toEqual([]);
});
