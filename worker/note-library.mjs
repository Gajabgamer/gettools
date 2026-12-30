import { currentLinks } from '../src/pages/extensions/noteLinkKeys.js';
import { purgeFiles } from './note-files.mjs';
export const DAY = 86400000;
const idPattern = /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i;
const fields = [
  'title',
  'font',
  'size',
  'text',
  'tone',
  'pinned',
  'link',
  'design',
  'deleted'
];
const values = (kv) => Array.from(kv.list({ prefix: 'n:' }), ([, n]) => n);
const publicNote = ({ changes, lastOp, ...n }) => n;

function validDesign(d) {
  const rules = {
    links: (v) =>
      v &&
      typeof v === 'object' &&
      !Array.isArray(v) &&
      Object.keys(v).length <= 64 &&
      Object.entries(v).every(
        ([id, item]) =>
          /^[a-z0-9]{1,7}-[a-z0-9]{1,7}-[a-z0-9]{1,3}$/.test(id) &&
          item &&
          typeof item === 'object' &&
          !Array.isArray(item) &&
          Object.keys(item).every((key) => key === 'title' || key === 'mode') &&
          (item.title === undefined ||
            (typeof item.title === 'string' && item.title.length <= 100)) &&
          (item.mode === undefined ||
            ['card', 'icon', 'text'].includes(item.mode))
      ),
    paper: (v) => ['plain', 'dots', 'grid', 'rules'].includes(v),
    align: (v) => ['left', 'right', 'center'].includes(v),
    alpha: (v) => Number.isFinite(v) && v >= 0.45 && v <= 1,
    locked: (v) => typeof v === 'boolean',
    tags: (v) => typeof v === 'string' && v.length <= 180,
    remind: (v) => Number.isSafeInteger(v) && v >= 0 && v < 8640000000000000,
    repeat: (v) => ['once', 'daily', 'weekly'].includes(v),
    sound: (v) => typeof v === 'boolean',
    width: (v) => Number.isInteger(v) && v >= 200 && v <= 2400,
    height: (v) => Number.isInteger(v) && v >= 110 && v <= 2400
  };
  return (
    d &&
    typeof d === 'object' &&
    !Array.isArray(d) &&
    Object.entries(d).every(([k, v]) => Object.hasOwn(rules, k) && rules[k](v))
  );
}
function validLink(l) {
  if (l === null) return true;
  if (
    !l ||
    typeof l.origin !== 'string' ||
    l.origin.length > 320 ||
    !/^https?:\/\//.test(l.origin) ||
    Object.keys(l).some((k) => !['origin', 'kind', 'key', 'target'].includes(k))
  )
    return false;
  try {
    if (new URL(l.origin).origin !== l.origin) return false;
  } catch {
    return false;
  }
  if (l.kind === 'site') return l.key === null && l.target === null;
  if (typeof l.key !== 'string' || !/^[a-f0-9]{64}$/.test(l.key)) return false;
  if (l.kind === 'page') return l.target === null;
  const t = l.target;
  return (
    l.kind === 'element' &&
    t &&
    typeof t.selector === 'string' &&
    t.selector.length > 0 &&
    t.selector.length <= 1024 &&
    (t.label === undefined || Number.isInteger(t.label)) &&
    Object.keys(t).every((k) => ['selector', 'label'].includes(k))
  );
}

export function sweep(kv, now) {
  let next = Infinity;
  for (const note of values(kv)) {
    if (!note.deleted) continue;
    const expires = note.updated + 30 * DAY;
    if (expires <= now) purge(kv, note.id);
    else next = Math.min(next, expires);
  }
  return next;
}

function tick(kv) {
  const rev = (kv.get('cursor') || 0) + 1;
  kv.put('cursor', rev);
  return rev;
}

function purge(kv, id) {
  const w = kv.get('workspace');
  const removed = new Set(
    Object.keys(w?.value.nodes || {}).filter(
      (k) => k === id || w.value.nodes[k].source === id
    )
  );
  if (removed.size) {
    for (const key of removed) delete w.value.nodes[key];
    w.value.edges = w.value.edges.filter(
      (e) => !removed.has(e.a) && !removed.has(e.b)
    );
    w.rev++;
    kv.put('workspace', w);
  }
  for (const [key, g] of kv.list({ prefix: 'grant:' }))
    if (g.note === id) kv.delete(key);
  purgeFiles(kv, id);
  kv.delete('n:' + id);
  kv.put('reset', tick(kv));
}

// Called synchronously inside a single account object's storage transaction.
// Return a snapshot after a permanent deletion, never recycle a stale edit as a create.
export function library(kv, data, now) {
  const { action, id, base, op, patch, cursor } = data;
  if (action === 'pull') {
    const latest = kv.get('cursor') || 0;
    const full =
      !Number.isSafeInteger(cursor) ||
      cursor < (kv.get('reset') || 0) ||
      cursor > latest;
    return {
      cursor: latest,
      full,
      notes:
        !full && latest === cursor
          ? []
          : values(kv)
              .filter((n) => full || n.rev > cursor)
              .map(publicNote)
    };
  }
  if (
    !['save', 'purge'].includes(action) ||
    !idPattern.test(id) ||
    !idPattern.test(op) ||
    !Number.isSafeInteger(base) ||
    base < 0
  )
    return { error: 400 };
  const old = kv.get('n:' + id);
  if (old?.lastOp === op) return { note: publicNote(old) };
  const conflict = { error: 409, note: old ? publicNote(old) : null };
  if ((!old && base !== 0) || (old && (!base || base > old.rev)))
    return conflict;
  if (action === 'purge') {
    if (!old?.deleted || base !== old.rev) return conflict;
    purge(kv, id);
    return { removed: id };
  }
  if (
    !patch ||
    !Object.keys(patch).length ||
    Object.keys(patch).some((k) => !fields.includes(k))
  )
    return { error: 400 };
  const changed = Object.keys(patch);
  if (
    old &&
    base !== old.rev &&
    (old.changes.deleted > base ||
      'deleted' in patch ||
      changed.some(
        (k) =>
          old.changes[k] > base &&
          JSON.stringify(old[k]) !== JSON.stringify(patch[k])
      ))
  )
    return conflict;
  if (old?.deleted && (changed.length !== 1 || patch.deleted !== false))
    return conflict;
  const note = {
    id,
    title: '',
    font: 'clean',
    size: 'regular',
    text: '',
    tone: 0,
    pinned: false,
    link: null,
    deleted: false,
    ...old,
    ...patch
  };
  if (
    typeof note.title !== 'string' ||
    note.title.length > 120 ||
    /[\r\n]/.test(note.title) ||
    !['clean', 'hand', 'serif', 'mono'].includes(note.font) ||
    !['small', 'regular', 'large'].includes(note.size) ||
    typeof note.text !== 'string' ||
    note.text.length > 12000 ||
    !Number.isInteger(note.tone) ||
    note.tone < 0 ||
    note.tone > 5 ||
    (note.design !== undefined && !validDesign(note.design)) ||
    typeof note.pinned !== 'boolean' ||
    typeof note.deleted !== 'boolean' ||
    !validLink(note.link)
  )
    return { error: 400 };
  if (!old && (note.deleted || values(kv).length >= 300)) return { error: 422 };
  if (note.design?.links) {
    const links = currentLinks(note.text, note.design.links);
    if (Object.keys(links).length !== Object.keys(note.design.links).length) {
      note.design = { ...note.design, links };
      if (!changed.includes('design')) changed.push('design');
    }
  }
  note.rev = tick(kv);
  note.updated = now;
  note.lastOp = op;
  note.changes = { ...old?.changes };
  for (const k of changed) note.changes[k] = note.rev;
  kv.put('n:' + id, note);
  return { note: publicNote(note) };
}
