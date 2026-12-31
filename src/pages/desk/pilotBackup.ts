export type Item = {
  id: string;
  title: string;
  note: boolean;
  pin: boolean;
  done: boolean;
  next: string;
  minutes: number;
  text: string;
  links: string[];
  due: string;
  elapsed: number;
  last: number;
};
export function safeLink(s: string) {
  try {
    const u = new URL(s);
    return ['https:', 'http:'].includes(u.protocol) &&
      !u.username &&
      !u.password
      ? u.href
      : '';
  } catch {
    return '';
  }
}
export function parseBackup(s: string): Item[] {
  const data = JSON.parse(s);
  if (
    data?.version !== 1 ||
    !Array.isArray(data.items) ||
    data.items.length > 10000
  )
    throw Error();
  return data.items.map((t: Item) => {
    if (
      !t ||
      !['title', 'text', 'next', 'due'].every(
        (k) => typeof t[k as keyof Item] === 'string'
      ) ||
      !t.title.trim() ||
      ![t.done, t.pin, t.note].every((x) => typeof x === 'boolean') ||
      ![t.minutes, t.elapsed, t.last].every(
        (x) => Number.isSafeInteger(x) && x >= 0
      ) ||
      !Array.isArray(t.links) ||
      t.links.some((l) => typeof l !== 'string' || !safeLink(l)) ||
      (t.due && !Number.isFinite(Date.parse(t.due)))
    )
      throw Error();
    return { ...t, id: crypto.randomUUID() };
  });
}
