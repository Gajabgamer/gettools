import { useEffect, useState } from 'react';

let pending: { path: string; text: string } | undefined;

export function sendTable(path: string, text: string) {
  const item = { path, text };
  pending = item;
  setTimeout(() => {
    if (pending === item) pending = undefined;
  }, 30000);
}

// Lazy tool routes can suspend and retry. Consume only after React commits.
export function useTableInput(path: string) {
  const item = pending?.path === path ? pending : undefined;
  const input = useState<string>(() => item?.text ?? '');
  useEffect(() => {
    if (item && pending === item) pending = undefined;
  }, [item]);
  return input;
}
