export type Step = { id: string; title: string; done: boolean; spent: number };
export type Clock = {
  mode: 'focus' | 'custom' | 'stopwatch' | 'break';
  target: string | null;
  duration: number;
  started: number | null;
  elapsed: number;
};
export type Fields = {
  title: string;
  list: string;
  due: string;
  starred: boolean;
  done: boolean;
  deleted: boolean;
  steps: Step[];
  spent: number;
  timer: Clock | null;
};
export type Task = Fields & { id: string; rev: number; updated: number };
export type Change = { task: Task; patch: Partial<Fields>; purge?: boolean };
export type Feed = { cursor: number; full: boolean; tasks: Task[] };
export function createTask(title: string, list = '', due = ''): Task {
  return {
    id: crypto.randomUUID(),
    title: title.trim(),
    list,
    due,
    starred: false,
    done: false,
    deleted: false,
    steps: [],
    spent: 0,
    timer: null,
    rev: 0,
    updated: Date.now()
  };
}
export function fields(t: Task): Fields {
  const { title, list, due, starred, done, deleted, steps, spent, timer } = t;
  return { title, list, due, starred, done, deleted, steps, spent, timer };
}
export function today(offset = 0) {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, '0'),
    String(d.getDate()).padStart(2, '0')
  ].join('-');
}
export function clockText(ms: number) {
  const sec = Math.max(0, Math.floor(ms / 1000));
  return [
    ...(sec >= 3600 ? [Math.floor(sec / 3600)] : []),
    Math.floor(sec / 60) % 60,
    sec % 60
  ]
    .map((n) => String(n).padStart(2, '0'))
    .join(':');
}
export function elapsed(c: Clock, now: number) {
  const total =
    c.elapsed + (c.started === null ? 0 : Math.max(0, now - c.started));
  return Math.min(c.duration || Number.MAX_SAFE_INTEGER, total);
}
export function deadline(c: Clock | null) {
  return c?.started && c.duration ? c.started + c.duration - c.elapsed : null;
}
export function finish(t: Task, now = Date.now()): Partial<Fields> {
  const c = t.timer;
  if (!c || c.mode === 'break') return { timer: null };
  const time = elapsed(c, now);
  return {
    timer: null,
    spent: t.spent + time,
    ...(c.target
      ? {
          steps: t.steps.map((s) =>
            s.id === c.target ? { ...s, spent: s.spent + time } : s
          )
        }
      : {})
  };
}
export function start(
  mode: Clock['mode'],
  target: string | null,
  minutes = 25
): Clock {
  return {
    mode,
    target,
    started: Date.now(),
    elapsed: 0,
    duration:
      mode === 'stopwatch'
        ? 0
        : mode === 'break'
          ? 300000
          : mode === 'focus'
            ? 1500000
            : minutes * 60000
  };
}
export function mergeFeed(current: Task[], feed: Feed) {
  const byId = new Map((feed.full ? [] : current).map((t) => [t.id, t]));
  for (const item of feed.tasks) byId.set(item.id, item);
  return [...byId.values()];
}
export function exportTasks(tasks: Task[]) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(
    new Blob(
      [
        JSON.stringify(
          {
            version: 1,
            tasks: tasks.map((t) => ({
              id: t.id,
              ...fields(t),
              updated: t.updated
            }))
          },
          null,
          2
        )
      ],
      { type: 'application/json' }
    )
  );
  link.download = 'Toolsome-tasks.json';
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}
