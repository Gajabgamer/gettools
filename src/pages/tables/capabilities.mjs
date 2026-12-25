export const capabilities = {
  trim: 'Trim spaces in column or every column when omitted',
  dedupe:
    'Remove exact duplicates or group by columns. mode review for conflicts, latest requires ISO date column',
  case: 'Change case in column. mode upper, lower, title or sentence',
  replace:
    'Change matching text in column with find and value. mode literal or whole',
  regex: 'RE2 replace in column with find, value and flags gim',
  prefix: 'Prepend value to column',
  suffix: 'Append value to column',
  join: 'Combine columns into name with value separator',
  constant: 'Create name containing value',
  split: 'Split column at find into name and value headings',
  fill: 'Fill blanks in column with value',
  date: 'Format dates in column. mode input and value output use YMD DMY MDY',
  money:
    'Display column in mode USD EUR GBP INR JPY CAD AUD BRL and locale, no exchange',
  inr: 'Parse Indian prices in column',
  phone: 'Normalize phone in column',
  email: 'Normalize email in column',
  filter: 'Keep rows matching column mode and value',
  sort: 'Order whole rows by columns, mode asc or desc',
  shuffle: 'Reorder rows deterministically',
  flag: 'Flag empty values in column',
  metric:
    'Compute rows, average, sum, minimum, maximum, distinct or missing locally',
  json: 'JSON Export Flattener. column with JSON, mode all, count, first or last',
  sku: 'E-commerce SKU Sheet. Check variants, prices and quantities',
  ledger: 'Invoice / Ledger Reconciliation. Requires second file and mapping',
  sheets: 'Split into worksheets by column'
};
