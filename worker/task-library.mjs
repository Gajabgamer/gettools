import { DAY } from './note-library.mjs';
const keys = [
  'title',
  'list',
  'due',
  'starred',
  'done',
  'deleted',
  'steps',
  'spent',
  'timer'
];
const uuid = (s) =>
  typeof s === 'string' &&
  /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(s);
const amount = (n) => Number.isSafeInteger(n) && n >= 0;
const text = (s, max = 350) =>
  typeof s === 'string' && s.length <= max && !!s.trim();
const only = (obj, allowed) =>
  obj &&
  typeof obj === 'object' &&
  !Array.isArray(obj) &&
  Object.keys(obj).every((k) => allowed.includes(k));
function valid(t) {
  if (
    !text(t.title) ||
    typeof t.list !== 'string' ||
    t.list.length > 48 ||
    !amount(t.spent) ||
    !['starred', 'done', 'deleted'].every((k) => typeof t[k] === 'boolean')
  )
    return false;
  if (t.due !== '') {
    if (
      typeof t.due !== 'string' ||
      !/^\d{4}-\d\d-\d\d$/.test(t.due) ||
      !Number.isFinite(Date.parse(t.due)) ||
      new Date(t.due).toISOString().slice(0, 10) !== t.due
    )
      return false;
  }
  if (
    !Array.isArray(t.steps) ||
    t.steps.length > 50 ||
    !t.steps.every(
      (s) =>
        only(s, ['id', 'title', 'done', 'spent']) &&
        uuid(s.id) &&
        text(s.title, 200) &&
        typeof s.done === 'boolean' &&
        amount(s.spent)
    ) ||
    new Set(t.steps.map((s) => s.id)).size !== t.steps.length
  )
    return false;
  const c = t.timer;
  if (c === null) return true;
  if (
    t.done ||
    t.deleted ||
    !only(c, ['mode', 'target', 'duration', 'elapsed', 'started']) ||
    !(c.target === null || t.steps.some((s) => s.id === c.target && !s.done)) ||
    !(c.started === null || amount(c.started)) ||
    !amount(c.elapsed) ||
    !amount(c.duration)
  )
    return false;
  if (c.mode === 'stopwatch') return c.duration === 0;
  if (c.elapsed > c.duration) return false;
  if (c.mode === 'focus') return c.duration === 1500000;
  if (c.mode === 'break') return c.duration === 300000;
  return (
    c.mode === 'custom' &&
    c.duration >= 60000 &&
    c.duration <= 10800000 &&
    c.duration % 60000 === 0
  );
}
const rows = (kv) => Array.from(kv.list({ prefix: 'task:' }), ([, t]) => t);
const clean = ({ changes, operation, ...t }) => t;
function tick(kv) {
  const rev = (kv.get('tasks.cursor') || 0) + 1;
  kv.put('tasks.cursor', rev);
  return rev;
}
function purge(kv, id) {
  kv.delete('task:' + id);
  kv.put('tasks.reset', tick(kv));
}
export function sweepTasks(kv, now) {
  let next = Infinity;
  for (const t of rows(kv)) {
    if (!t.deleted) continue;
    const expiry = t.updated + 30 * DAY;
    if (expiry <= now) purge(kv, t.id);
    else next = Math.min(next, expiry);
  }
  return next;
}
// Synchronous per-account transaction. Keep task revisions independent of notes.
export function tasks(kv, { action, cursor, id, op, base, patch }, now) {
  if (action === 'pull') {
    const latest = kv.get('tasks.cursor') || 0;
    const full =
      !amount(cursor) ||
      cursor > latest ||
      cursor < (kv.get('tasks.reset') || 0);
    return {
      full,
      cursor: latest,
      tasks:
        cursor === latest && !full
          ? []
          : rows(kv)
              .filter((t) => full || t.rev > cursor)
              .map(clean)
    };
  }
  if (
    !['save', 'purge'].includes(action) ||
    !uuid(id) ||
    !uuid(op) ||
    !amount(base)
  )
    return { error: 400 };
  const old = kv.get('task:' + id);
  if (old?.operation === op) return { task: clean(old) };
  const conflict = { error: 409, task: old ? clean(old) : null };
  if (old ? !base || base > old.rev : base !== 0) return conflict;
  if (action === 'purge') {
    if (!old?.deleted || base !== old.rev) return conflict;
    purge(kv, id);
    return { removed: id };
  }
  if (!only(patch, keys) || !Object.keys(patch).length) return { error: 400 };
  const changed = Object.keys(patch);
  if (old?.deleted && (changed.length !== 1 || patch.deleted !== false))
    return conflict;
  if (
    old &&
    old.rev !== base &&
    ('deleted' in patch ||
      old.changes.deleted > base ||
      changed.some(
        (k) =>
          old.changes[k] > base &&
          JSON.stringify(patch[k]) !== JSON.stringify(old[k])
      ))
  )
    return conflict;
  const t = { id, ...old, ...patch };
  if (!valid(t)) return old && old.rev !== base ? conflict : { error: 400 };
  if (!old && rows(kv).length >= 300) return { error: 422 };
  if (t.timer && rows(kv).some((other) => other.id !== id && other.timer))
    return { ...conflict, reason: 'timer' };
  t.changes = { ...old?.changes };
  t.rev = tick(kv);
  t.updated = now;
  t.operation = op;
  for (const k of changed) t.changes[k] = t.rev;
  kv.put('task:' + id, t);
  return { task: clean(t) };
}
