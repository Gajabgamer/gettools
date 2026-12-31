import assert from 'node:assert/strict';
import { boards, shared, validWorkspace } from '../worker/note-boards.mjs';
import { boardIndex } from '../worker/note-link.mjs';
import { boardPath } from '../worker/board-route.mjs';
const db = new Map();
const kv = {
  get: (k) => db.get(k),
  put: (k, v) => db.set(k, v),
  delete: (k) => db.delete(k),
  list: ({ prefix }) => [...db].filter(([k]) => k.startsWith(prefix))
};
const id = () => crypto.randomUUID();
const now = Date.now();
const run = (action, fields = {}) => boards(kv, { action, ...fields }, now);
const board = {
  id: id(),
  name: 'References',
  background: 'dots',
  lanes: ['Ideas']
};
const note = id(),
  shape = id(),
  frame = id(),
  other = id(),
  group = id();
const rect = {
  board: board.id,
  x: -20,
  y: 30,
  w: 240,
  h: 170,
  z: 1,
  lane: 0,
  locked: false,
  group
};
const sketch = id();
const nodes = {
  [sketch]: {
    ...rect,
    kind: 'ink',
    label: 'Pen',
    tone: 0,
    ink: {
      width: 2,
      brush: 'Pen',
      color: '#123456',
      opacity: 100,
      points: [
        [0, 0, 70],
        [10000, 5000, 100]
      ]
    }
  },
  [note]: { ...rect, day: '2027-02-11' },
  [id()]: {
    ...rect,
    kind: 'tasks',
    label: 'To-Do',
    tone: 2,
    taskIds: [id()],
    list: 'private'
  },
  [id()]: { ...rect, kind: 'calendar', label: 'Calendar', tone: 3 },
  [shape]: { ...rect, kind: 'ellipse', label: 'Sketch', tone: 2 },
  [frame]: {
    ...rect,
    kind: 'frame',
    label: 'References',
    tone: 0,
    w: 500,
    h: 400
  }
};
const edges = [
  {
    id: id(),
    a: note,
    b: shape,
    label: 'Compare',
    style: 'line',
    color: '#ffee99'
  }
];
const notes = [
  {
    id: note,
    patch: {
      title: 'Guide',
      text: 'Read this',
      design: { tags: 'private', paper: 'rules' }
    }
  }
];
for (const path of [
  '/board',
  '/boards',
  '/board/share',
  '/board/inbox',
  '/board/' + board.id
])
  assert(boardPath.test(path));
for (const path of [
  '/board/anything',
  '/board/' + board.id + '/extra',
  '/boards/other',
  '/boardXYZ'
])
  assert(!boardPath.test(path));
const invalid = run('boardImport', {
  board,
  nodes: { ...nodes, [other]: rect },
  edges,
  notes: [...notes, { id: other, patch: { text: 'x'.repeat(12001) } }]
});
assert.equal(invalid.error, 400);
assert.equal(db.size, 0);
assert.equal(run('boardImport', { board, nodes, edges, notes }).id, board.id);
assert.deepEqual(boardIndex(kv).membership, { [note]: board.id });
const current = run('boardRead');
assert(validWorkspace(current.value));
for (const patch of [
  { points: [] },
  { points: [[1, 23, 200]] },
  {
    points: [
      [0, 0, 50],
      [null, 0, 100]
    ]
  },
  { points: Array(257).fill([1, 1, 40]) },
  { brush: 'Laser' },
  { color: 'url(example)' },
  { width: 200 }
]) {
  assert(
    !validWorkspace({
      ...current.value,
      nodes: {
        ...nodes,
        [sketch]: { ...nodes[sketch], ink: { ...nodes[sketch].ink, ...patch } }
      }
    })
  );
}
assert(
  !validWorkspace({
    ...current.value,
    nodes: { ...nodes, [shape]: { ...nodes[shape], kind: 'unknown' } }
  })
);
const secretHash = 'h'.repeat(43),
  member = 'm'.repeat(43);
const opts = {
  role: 'read',
  board: board.id,
  publicLink: true,
  secretHash,
  media: false
};
for (const patch of [
  { role: 'edit' },
  { media: true },
  { board: 'inbox' },
  { note }
])
  assert.equal(run('boardInvite', { ...opts, ...patch }).error, 400);
const grant = run('boardInvite', opts).id;
const access = (fields = {}, who = null) =>
  shared(kv, who, { action: 'boardPublic', grant, secretHash, ...fields }, now);
assert.equal(access({ secretHash: member }).error, 403);
assert.equal(access({ action: 'boardJoin' }, member).error, 403);
assert.equal(access({ action: 'boardEdit', id: note }, member).error, 403);
assert.equal(access({ action: 'boardMedia', id: note }, member).error, 403);
const placement = id(),
  asset = id(),
  hiddenEdge = { ...edges[0], id: id(), a: placement, b: asset };
const enriched = {
  ...current.value,
  nodes: {
    ...nodes,
    [placement]: { ...rect, source: note },
    [asset]: { ...rect, kind: 'media', label: 'private-file.jpg', tone: 2 }
  },
  edges: [...edges, hiddenEdge]
};
assert.equal(
  run('boardSave', { version: 2, base: current.rev, value: enriched }).rev,
  current.rev + 1
);
assert.deepEqual(boardIndex(kv).membership, { [note]: board.id });
assert.equal(
  run('boardSave', { base: current.rev + 1, value: current.value }).error,
  409
);
assert(
  !validWorkspace({
    ...enriched,
    nodes: { ...enriched.nodes, [placement]: { ...rect, source: shape } }
  })
);
const view = access();
assert.equal(view.notes.length, 1);
assert.equal(view.notes[0].design.paper, 'rules');
assert.equal(view.notes[0].rect.day, undefined);
assert(!JSON.stringify(view).includes('private'));
assert.deepEqual(Object.keys(view.objects), [sketch, shape, frame]);
assert.deepEqual(view.objects[sketch].ink, nodes[sketch].ink);
assert.deepEqual(view.edges, edges);
assert(!JSON.stringify(run('boardRead')).includes(secretHash));
run('boardRevoke', { grant });
assert.equal(access().error, 403);
const personal = run('boardInvite', { ...opts, publicLink: false, note }).id;
assert.equal(access({ grant: personal }).error, 403);
assert.equal(
  access({ action: 'boardJoin', grant: personal }, member).id,
  personal
);
assert.equal(
  access({ action: 'boardJoin', grant: personal }, member).error,
  403
);
const single = access({ action: 'boardVisit', grant: personal }, member);
assert.deepEqual(single.objects, {});
assert.deepEqual(single.edges, []);
console.log(
  'Passed Board route, import, scope, public access, private invitation and revocation checks.'
);

const manage = (op, fields = {}) =>
  run('boardManage', {
    base: run('boardRead').rev,
    board: board.id,
    op,
    ...fields
  });
const liveGrant = run('boardInvite', opts).id;
assert.equal(manage('trash', { board: 'inbox' }).error, 400);
assert.equal(manage('trash', { base: 0 }).error, 409);
assert.equal(manage('purge').error, 400);
assert.equal(manage('pin').ok, true);
assert.equal(manage('rename', { name: 'Pinned notes' }).ok, true);
assert.equal(
  run('boardRead').value.boards.find((b) => b.id === board.id).pinned,
  true
);
assert.equal(access({ grant: liveGrant }).name, 'Pinned notes');
assert.equal(manage('trash').ok, true);
assert.equal(access({ grant: liveGrant }).error, 403);
assert.equal(run('boardInvite', opts).error, 400);
assert.equal(
  boardIndex(kv).boards.some((b) => b.id === board.id),
  false
);
assert.equal(manage('restore').ok, true);
assert.equal(access({ grant: liveGrant }).error, 403);
assert.equal(boardIndex(kv).membership[note], board.id);
assert.equal(manage('trash').ok, true);
assert.equal(manage('purge').ok, true);
assert.equal(run('boardRead').value.nodes[note], undefined);
assert.equal(run('boardRead').value.edges.length, 0);
assert.ok(kv.get('n:' + note));
assert.equal(
  access({ action: 'boardVisit', grant: personal }, member).notes.length,
  1
);
console.log(
  'Passed pin, rename, trash, revoke, restore and permanent layout removal with original notes preserved.'
);
