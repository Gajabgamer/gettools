import { library } from './note-library.mjs';
import { boards, workspace, validWorkspace } from './note-boards.mjs';

export function boardIndex(kv) {
  const { rev, value } = workspace(kv);
  return {
    rev,
    boards: value.boards
      .filter((b) => !b.trashed)
      .map(({ id, name }) => ({ id, name })),
    membership: Object.fromEntries(
      Object.entries(value.nodes)
        .filter(
          ([, n]) =>
            !n.kind &&
            !n.source &&
            !value.boards.some((b) => b.id === n.board && b.trashed)
        )
        .map(([id, n]) => [id, n.board])
    )
  };
}
// Extension clients can change membership, never collaboration grants or arbitrary layouts.
export function moveCard(kv, { id, board, name }, now) {
  if (
    typeof id !== 'string' ||
    typeof board !== 'string' ||
    (name !== undefined && typeof name !== 'string')
  )
    return { error: 400 };
  const note = kv.get('n:' + id);
  if (!note || note.deleted) return { error: 409 };
  const { rev, value } = workspace(kv);
  const next = structuredClone(value);
  if (next.boards.some((b) => b.id === board && b.trashed))
    return { error: 409 };
  if (!next.boards.some((b) => b.id === board)) {
    if (!name || board === 'inbox') return { error: 409 };
    next.boards.push({
      id: board,
      name,
      background: 'dots',
      lanes: ['To do', 'Doing', 'Done']
    });
  }
  if ((next.nodes[id]?.board || 'inbox') === board) return boardIndex(kv);
  const others = Object.values(next.nodes).filter((n) => n.board === board);
  const pos = {
    w: 270,
    h: 238,
    locked: false,
    ...next.nodes[id],
    group: undefined,
    board,
    lane: 0,
    z: Math.max(0, ...others.map((n) => n.z)) + 1
  };
  let i = 0;
  do {
    pos.x = 24 + (i % 4) * 294;
    pos.y = 24 + Math.floor(i / 4) * 252;
    i++;
  } while (
    i < 20000 &&
    others.some(
      (o) =>
        o.x < pos.x + pos.w &&
        o.x + o.w > pos.x &&
        o.y < pos.y + pos.h &&
        o.y + o.h > pos.y
    )
  );
  next.nodes[id] = pos;
  next.edges = next.edges.filter((e) => e.a !== id && e.b !== id);
  const saved = boards(
    kv,
    { action: 'boardSave', version: 2, base: rev, value: next },
    now
  );
  return saved.error ? saved : boardIndex(kv);
}

export function validIndex(index) {
  if (
    !index ||
    !Number.isSafeInteger(index.rev) ||
    !Array.isArray(index.boards) ||
    !index.membership
  )
    return false;
  const nodes = Object.fromEntries(
    Object.entries(index.membership).map(([id, board]) => [
      id,
      { board, x: 0, y: 0, w: 270, h: 238, z: 1, lane: 0, locked: false }
    ])
  );
  return validWorkspace({
    boards: index.boards.map((b) => ({
      ...b,
      background: 'dots',
      lanes: ['To do']
    })),
    nodes,
    edges: []
  });
}
export function validated({ id, updated, rev, ...patch }) {
  if (
    typeof id !== 'string' ||
    !Number.isSafeInteger(updated) ||
    updated < 0 ||
    !Number.isSafeInteger(rev) ||
    rev < 1
  )
    return;
  const kv = { get: () => undefined, list: () => [], put: () => {} };
  const result = library(
    kv,
    {
      action: 'save',
      op: id,
      id,
      base: 0,
      patch: { ...patch, deleted: false }
    },
    updated
  );
  if (result.note && typeof patch.deleted === 'boolean')
    return { ...result.note, deleted: patch.deleted, rev };
}

// Reconcile inside the same IndexedDB transaction as native Desk edits. Each
// baseline belongs to one extension installation. Retried messages are idempotent.
export function reconcileNotes(kv, snapshot, now) {
  const key = 'sticky:' + snapshot.install;
  const prior = kv.get(key) || {};
  const next = {};
  const removed = [];
  const incoming = new Map(snapshot.items.map((n) => [n.id, n]));
  const save = (id, base, patch, time = now) => {
    const result = library(
      kv,
      { action: 'save', id, op: crypto.randomUUID(), base, patch },
      time
    );
    if (result.error)
      throw Error('Cannot link a note. Check its size and the 300-note limit.');
    return result.note;
  };
  for (const { id, stamp, patch, updated, receipt } of snapshot.items) {
    let n = kv.get('n:' + id);
    const last = prior[id];
    if (last && (receipt?.stamp ?? last.stamp) === stamp) {
      if (!n) removed.push(id);
      continue;
    }
    const diff = Object.fromEntries(
      Object.entries(patch).filter(
        ([k, v]) => JSON.stringify(n?.[k]) !== JSON.stringify(v)
      )
    );
    if (!Object.keys(diff).length) continue;
    if (last?.stamp === stamp && last.rev === n?.rev) continue;
    if (
      (n && (!last || n.rev !== (receipt?.rev ?? last.rev))) ||
      (!n && last)
    ) {
      // Preserve concurrent edits under a new ID instead of overwriting either side.
      if (!patch.deleted)
        save(crypto.randomUUID(), 0, {
          ...patch,
          title: (
            'Recovered · ' +
            (patch.title || patch.text.split('\n')[0] || 'note')
          )
            .slice(0, 120)
            .replace(/[\r\n]/g, ' ')
        });
      if (!n) removed.push(id);
      continue;
    }
    if (n?.deleted && !patch.deleted) n = save(id, n.rev, { deleted: false });
    if (!n) n = save(id, 0, { ...patch, deleted: false }, updated);
    if (patch.deleted && !n.deleted)
      save(id, n.rev, { deleted: true }, updated);
    else if (!patch.deleted && last) save(id, n.rev, diff, updated);
  }
  for (const id of snapshot.purged) {
    let n = kv.get('n:' + id);
    if (!n || n.rev !== prior[id]?.rev) continue;
    // The add-to-Trash and purge commands can both occur while Desk is closed.
    if (!n.deleted) n = save(id, n.rev, { deleted: true });
    library(
      kv,
      { action: 'purge', id, base: n.rev, op: crypto.randomUUID() },
      now
    );
  }
  const applied = [],
    failed = [];
  for (const m of snapshot.moves) {
    const result = moveCard(kv, m, now);
    (result.error ? failed : applied).push(m.op);
  }
  const feed = library(kv, { action: 'pull' }, now);
  for (const n of feed.notes)
    next[n.id] = { stamp: incoming.get(n.id)?.stamp, rev: n.rev };
  // Keep purge markers until the extension acknowledges deletion.
  for (const id of removed) next[id] = prior[id];
  kv.put(key, next);
  return {
    index: boardIndex(kv),
    notes: feed.notes,
    removed,
    applied,
    failed,
    cursor: feed.cursor
  };
}
