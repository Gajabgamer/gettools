let pending: { path: string; text: string } | undefined;
export function sendTable(path: string, text: string) {
  const item = { path, text };
  pending = item;
  setTimeout(() => {
    if (pending === item) pending = undefined;
  }, 30000);
}
export function takeTable(path: string) {
  if (pending?.path !== path) return '';
  const value = pending.text;
  pending = undefined;
  return value;
}
