import { capabilities } from './capabilities.mjs';
export const readTools = {
  profile:
    'Get missing, distinct, numeric and whitespace counts for columns (array of exact headers, max 12).',
  metric:
    'column and mode rows, sum, average, minimum, maximum, distinct or missing. Plain numbers only.',
  read: 'Full only. Read columns array from row (2 = first data row), limit up to 12. Bounded excerpts.',
  frequencies: 'Full only. Top 10 values with counts for column.',
  search:
    'Full only. Find substring find in column and return up to 10 matching row numbers and excerpts.'
};
export const writeTools = {
  ...Object.fromEntries(
    Object.entries(capabilities).filter(
      ([k]) => !['metric', 'shuffle'].includes(k)
    )
  ),
  assign:
    'Set column to value for rows matching when (heading), test (filter comparison), match (text, optional for empty or not empty).',
  rangeTransform:
    'Apply mode upper, lower, trim or fill (blanks only, needs value) to range in A1 notation or "selection", before moving rows.',
  edit: 'Set rectangular range (A1 notation, data starts at row 2) to literal value, empty string clears it. Use range "selection" for current selection. Before any sort/filter/dedupe.',
  calculate:
    'Add numeric column name from two numeric columns in columns using mode add, subtract, multiply or divide. Blanks stay blank. No formula code.',
  sheets:
    'Final export only. mode values groups by column, status groups completion labels by column, blanks partitions rows by any missing field.',
  sku: 'Final export only. fields maps sku and optional variant, price, quantity, currency to exact headings.',
  ledger:
    'Final export only with second table. fields maps invoice, vendor, currency, amount and other_invoice, other_vendor, other_currency, other_amount to headings.',
  json: 'Final export only. column containing JSON, mode all, count, first or last.',
  filter:
    'Keep rows where column passes mode equals, not equal, contains, starts with, empty, not empty, greater than or less than and value.'
};
export const outputTools = ['sheets', 'json', 'sku', 'ledger'];
