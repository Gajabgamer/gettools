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
export type Desk = {
  items: Item[];
  session?: { id: string; start: number; duration: number };
  draft: string;
  version: 1;
};
export const empty: Desk = { items: [], draft: '', version: 1 };
export function create(title: string, note = false): Item {
  return {
    id: crypto.randomUUID(),
    title,
    note,
    pin: false,
    done: false,
    next: '',
    minutes: 0,
    text: '',
    links: [],
    due: '',
    elapsed: 0,
    last: 0
  };
}
export function recommend(items: Item[], budget: number) {
  return items
    .filter(
      (t) =>
        !t.note &&
        !t.done &&
        (!budget || (t.minutes > 0 && t.minutes <= budget))
    )
    .sort((a, b) =>
      !budget && a.last !== b.last
        ? b.last - a.last
        : (a.due || 'z').localeCompare(b.due || 'z') || b.last - a.last
    );
}
export function pause(d: Desk, now: number): Desk {
  const s = d.session;
  if (!s) return d;
  return {
    ...d,
    session: undefined,
    items: d.items.map((i) =>
      i.id === s.id
        ? { ...i, last: now, elapsed: i.elapsed + Math.max(0, now - s.start) }
        : i
    )
  };
}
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
export function clock(ms: number) {
  const s = Math.floor(Math.abs(ms) / 1000);
  return [Math.floor(s / 60), s % 60]
    .map((x) => String(x).padStart(2, '0'))
    .join(':');
}
