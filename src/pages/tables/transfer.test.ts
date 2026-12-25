// @vitest-environment happy-dom
import { StrictMode } from 'react';
import { renderHook } from '@testing-library/react';
import { expect, it } from 'vitest';
import { sendTable, useTableInput } from './transfer';

it('preserves data across render retries and clears it after the destination mounts', () => {
  sendTable('/json/prettify', '["Joe"]');
  const open = (path: string) =>
    renderHook(() => useTableInput(path), { wrapper: StrictMode });
  const other = open('/csv/transpose-csv');
  expect(other.result.current[0]).toBe('');
  other.unmount();
  const target = open('/json/prettify');
  expect(target.result.current[0]).toBe('["Joe"]');
  target.unmount();
  const next = open('/json/prettify');
  expect(next.result.current[0]).toBe('');
  next.unmount();
});
