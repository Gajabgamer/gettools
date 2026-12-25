import type { Grid } from './engine';
import { convertDate, emailOK, phoneOK, Step } from './pipeline';

export function inspect(data: Grid, keys: string[]) {
  const [heads, ...rows] = data;
  const issues = new Map<string, Set<number>>();
  const affected = new Set<number>();
  const add = (name: string, i: number) => {
    if (!issues.has(name)) issues.set(name, new Set());
    issues.get(name)!.add(i);
    affected.add(i);
  };
  const exact = new Set<string>(),
    seen = new Map<string, string>();
  const ids = keys
    .filter(Boolean)
    .map((k) => heads.indexOf(k))
    .filter((i) => i >= 0);
  rows.forEach((row, i) => {
    const raw = JSON.stringify(row),
      identity = ids.map((k) => row[k]);
    if (exact.has(raw)) add('Exact duplicates', i);
    else if (identity.length && identity.every((v) => v.trim())) {
      const id = JSON.stringify(identity);
      if (seen.has(id) && seen.get(id) !== raw) add('Conflicting keys', i);
      else seen.set(id, raw);
    }
    exact.add(raw);
  });
  const types = heads.map((h, c) => {
    const values = rows.map((row) => row[c].trim());
    const sample = values.filter(Boolean).slice(0, 200);
    const ratio = (test: (v: string) => boolean) =>
      sample.length > 0 && sample.filter(test).length / sample.length >= 0.8;
    const datePattern = /^\d{1,4}[-./]\d{1,2}[-./]\d{1,4}$/;
    const type =
      /e[-_ ]?mail/i.test(h) || ratio(emailOK)
        ? 'Email'
        : /phone|mobile|telephone/i.test(h)
          ? 'Phone'
          : /date|birthday/i.test(h) || ratio((v) => datePattern.test(v))
            ? 'Date'
            : /^(id|sku|zip|code|postcode)$|[ _]id$/i.test(h) ||
                ratio((v) => /^0\d+$/.test(v))
              ? 'Identifier'
              : ratio((v) => /^[$₹€£¥]|^(USD|INR|EUR|GBP)/.test(v))
                ? 'Currency'
                : ratio((v) => /^-?\d+(\.\d+)?$/.test(v))
                  ? 'Number'
                  : 'Text';
    const patterns = new Map<string, number[]>();
    values.forEach((v, i) => {
      if (v !== rows[i][c]) add('Extra spaces', i);
      if (!v) {
        add('Empty cells', i);
        return;
      }
      if (type === 'Email' && !emailOK(v)) add('Email format', i);
      if (type === 'Phone' && !phoneOK(v)) add('Phone format', i);
      if (type === 'Date') {
        const valid = ['YMD', 'DMY', 'MDY'].filter((f) => convertDate(v, f));
        if (!valid.length) add('Invalid dates', i);
        else if (valid.length > 1) add('Ambiguous dates', i);
        else {
          const format = valid[0] + v.match(/[./-]/)?.[0];
          if (!patterns.has(format)) patterns.set(format, []);
          patterns.get(format)!.push(i);
        }
      }
    });
    if (patterns.size > 1)
      patterns.forEach((arr) =>
        arr.forEach((i) => add('Mixed date formats', i))
      );
    return type;
  });
  return {
    heads,
    types,
    issues,
    score: rows.length
      ? Math.round((100 * (rows.length - affected.size)) / rows.length)
      : null,
    affected: affected.size
  };
}
export function template(kind: string, grid: Grid, types: string[]): Step[] {
  const headings = grid[0];
  const steps: Step[] = [{ op: 'trim' }];
  if (kind === 'Contacts' || kind === 'Suggested') {
    types.forEach((type, i) => {
      const column = headings[i];
      if (type === 'Email') steps.push({ op: 'email', column });
      if (type === 'Phone') steps.push({ op: 'phone', column });
      if (
        kind === 'Contacts' &&
        /^(first name|last name|name|city)$/i.test(column)
      )
        steps.push({ op: 'case', column, mode: 'title' });
    });
  }
  if (kind === 'Catalogue' || kind === 'Suggested') {
    const price = headings.findIndex((h) => /price|amount|cost|inr/i.test(h));
    if (
      price >= 0 &&
      (kind === 'Catalogue' || grid.some((row) => /₹|INR/i.test(row[price])))
    )
      steps.push({ op: 'inr', column: headings[price] });
    const stock = headings.findIndex((h) =>
      /^(availability|stock|status)$/i.test(h)
    );
    if (
      stock >= 0 &&
      (kind === 'Catalogue' ||
        grid.some((row) => /^available$/i.test(row[stock].trim())))
    )
      steps.push({
        op: 'replace',
        column: headings[stock],
        mode: 'whole',
        find: 'Available',
        value: 'In stock'
      });
  }
  if (kind === 'Mailing list') {
    const col = headings.find((_, i) => types[i] === 'Email');
    if (col) {
      steps.push(
        { op: 'email', column: col },
        { op: 'flag', column: col },
        { op: 'dedupe', columns: [col], mode: 'review' }
      );
      return steps;
    }
  }
  steps.push({ op: 'dedupe' });
  return steps;
}
