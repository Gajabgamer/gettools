import { strict as assert } from 'node:assert';
import { library } from '../worker/note-library.mjs';
import {
  reconcileNotes,
  boardIndex,
  moveCard,
  validIndex,
  validated
} from '../worker/note-link.mjs';
const db = new Map();
const kv = {
  get: (k) => db.get(k),
  put: (k, v) => db.set(k, v),
  delete: (k) => db.delete(k),
  list: ({ prefix }) => [...db].filter(([k]) => k.startsWith(prefix))
};
const uuid = () => crypto.randomUUID(),
  id = uuid(),
  now = Date.now();
const save = (patch, base = 0) =>
  library(kv, { id, action: 'save', op: uuid(), base, patch }, now).note;
const snapshot = { install: uuid(), items: [], moves: [], purged: [] };
const sync = () => reconcileNotes(kv, snapshot, now);
const note = save({ text: 'Packing list' });
assert(validated(note));
assert(!validated({ ...note, cloud: { owner: 'device' } }));
assert(validIndex(boardIndex(kv)));
const { rev, updated, id: original, ...patch } = sync().notes[0];
const echo = { id, updated, patch, stamp: 'a', receipt: { rev, stamp: 'a' } };
snapshot.items = [echo];
const deleted = save({ deleted: true }, rev);
assert.deepEqual(sync().notes, [deleted]);
assert.deepEqual(sync().notes, [deleted]);
const restored = save({ deleted: false }, deleted.rev);
snapshot.items = [
  {
    ...echo,
    patch: { ...patch, deleted: true },
    stamp: 'b',
    receipt: { rev: deleted.rev, stamp: 'b' }
  }
];
assert.deepEqual(sync().notes, [restored]);
snapshot.items = [{ ...echo, receipt: { rev: restored.rev, stamp: 'a' } }];
sync();
const moved = moveCard(kv, { id, board: uuid(), name: 'Trips' }, now);
assert.equal(moved.boards.length, 2);
assert(validIndex(moved));
assert.equal(moved.membership[id], moved.boards[1].id);
assert.equal(moveCard(kv, { id, board: uuid() }, now).error, 409);
const newer = save({ text: 'Desk edit' }, restored.rev);
snapshot.items[0].patch = { ...patch, text: 'Toolbar edit' };
snapshot.items[0].stamp = 'c';
for (let i = 0; i < 3; i++) {
  const notes = sync().notes;
  assert.deepEqual(
    notes.map((n) => n.text),
    ['Desk edit', 'Toolbar edit']
  );
  assert.equal(notes[0].rev, newer.rev);
}
const binned = save({ deleted: true }, newer.rev);
snapshot.items = [];
sync();
snapshot.purged = [id];
assert(!sync().notes.some((n) => n.id === id));
assert(!boardIndex(kv).membership[id]);
assert(binned.deleted);
console.log(
  'Passed validation, layout, stale echoes during undo and restore, conflict retention, retries and purge.'
);
