import { test } from 'node:test';
import assert from 'node:assert/strict';
import { library, sweep, DAY } from '../worker/note-library.mjs';
import { boards, shared, workspace } from '../worker/note-boards.mjs';
import { downloadEvent } from '../worker/download-event.mjs';

function setup() {
  const kv = new Map();
  kv.put = kv.set;
  kv.list = ({ prefix }) =>
    Array.from(kv).filter(([key]) => key.startsWith(prefix));
  const id = crypto.randomUUID();
  const save = (base, patch, op = crypto.randomUUID()) =>
    library(kv, { action: 'save', id, base, op, patch }, 100);
  return { kv, id, save };
}
test('retries preserve IDs and independent stale patches merge', () => {
  const { kv, save } = setup();
  const op = crypto.randomUUID();
  const draft = { text: 'hike', pinned: false, tone: 0 };
  assert.equal(save(0, draft, op).note.rev, 1);
  assert.equal(save(0, draft, op).note.rev, 1);
  save(1, { tone: 2 });
  const res = save(1, { text: 'mountains' });
  assert.equal(res.note.tone, 2);
  assert.equal(save(1, { text: 'river' }).error, 409);
  assert.equal(library(kv, { action: 'pull', cursor: 3 }, 100).notes.length, 0);
});
test('trash and purge cannot be undone by stale writes', () => {
  const { kv, save } = setup();
  save(0, { text: 'hike' });
  save(1, { deleted: true });
  assert.equal(save(1, { text: 'river' }).error, 409);
  assert.equal(save(2, { deleted: false }).note.deleted, false);
  save(3, { deleted: true });
  sweep(kv, 100 + 29 * DAY);
  assert.equal(library(kv, { action: 'pull' }, 100).notes.length, 1);
  sweep(kv, 100 + 30 * DAY);
  assert.equal(save(4, { deleted: false }).error, 409);
  const data = library(kv, { action: 'pull', cursor: 4 }, 100);
  assert(data.full && !data.notes.length);
});
test('manual titles and styles merge with legacy body edits', () => {
  const { save } = setup();
  const { note } = save(0, { text: 'Keep this' });
  assert.equal(note.title, '');
  assert.equal(note.font, 'clean');
  save(1, { title: 'Remember', font: 'hand', size: 'large' });
  const updated = save(1, { text: 'Legacy edit' }).note;
  assert.deepEqual(
    [updated.title, updated.font, updated.size],
    ['Remember', 'hand', 'large']
  );
  assert.equal(save(1, { title: 'Conflicting' }).error, 409);
  assert.equal(save(updated.rev, { title: '' }).note.title, '');
});
test('unexpected placement fields, raw URLs and extra data are rejected', () => {
  const { save } = setup();
  for (const patch of [
    {
      link: {
        origin: 'https://sample.test/private',
        kind: 'site',
        key: null,
        target: null
      }
    },
    { text: 'x', selector: 'private' },
    {
      link: {
        kind: 'site',
        origin: 'https://sample.test',
        key: null,
        target: null,
        position: { x: 2 }
      }
    },
    { title: 'a'.repeat(121) },
    { title: 'a\nb' },
    { font: 'url(remote)' },
    { size: '99px' },
    { suggestion: 'private' },
    { href: 'https://example.test' },
    { tone: 6 },
    { design: { paper: 'url(remote)' } },
    { design: { width: 99999 } },
    { text: 'x'.repeat(12001) }
  ])
    assert.equal(save(0, patch).error, 400);
});
test('only explicit download clicks for the correct placement count', () => {
  const result = (slug, via, click) =>
    downloadEvent(
      new Request(
        'https://toolso.me/downloads/file.zip?via=' + via + '&click=' + click,
        {
          headers: {
            'user-agent': 'Mozilla/5.0',
            'sec-fetch-site': 'same-origin'
          }
        }
      ),
      new Response('fixture'),
      slug
    );
  for (const via of ['product', 'desk']) {
    assert.equal(
      result('sticky-notes', via, crypto.randomUUID()).slug,
      'sticky-notes'
    );
    assert.equal(result('sticky-notes', via, ''), null);
    assert.equal(result('tables', via, crypto.randomUUID()), null);
  }
});

import { fileAction } from '../worker/note-files.mjs';
test('files require consent, are private, survive trash and expire on purge', () => {
  const { kv, id, save } = setup();
  save(0, { text: 'test' });
  const meta = {
    id,
    fileId: crypto.randomUUID(),
    name: 'private.txt',
    type: 'text/plain',
    bytes: btoa('x'.repeat(300000)),
    action: 'filePut'
  };
  assert.equal(fileAction(kv, meta).error, 422);
  const put = { ...meta, consent: true };
  assert.equal(fileAction(kv, put).saved, put.fileId);
  assert.equal(fileAction(kv, put).saved, put.fileId);
  assert.equal(fileAction(kv, { ...put, name: '../file' }).error, 422);
  assert.equal(fileAction(kv, { ...put, id: crypto.randomUUID() }).error, 404);
  assert.equal(fileAction(setup().kv, put).error, 404);
  assert(
    !JSON.stringify(library(kv, { action: 'pull' }, 100)).includes(
      'private.txt'
    )
  );
  const get = { action: 'fileGet', id, fileId: put.fileId };
  assert.equal(fileAction(kv, get).bytes, meta.bytes);
  save(1, { deleted: true });
  assert.equal(fileAction(kv, get).error, 404);
  save(2, { deleted: false });
  assert.equal(fileAction(kv, get).bytes, meta.bytes);
  save(3, { deleted: true });
  sweep(kv, 100 + 30 * DAY);
  assert.equal(kv.list({ prefix: 'bytes:' }).length, 0);
  assert.equal(kv.list({ prefix: 'file:' }).length, 0);
});

test('file limits reject oversized data, malformed payloads, full accounts and full notes', () => {
  const { kv, id, save } = setup();
  save(0, { text: 'limits' });
  const send = (bytes, fileId = crypto.randomUUID()) =>
    fileAction(kv, {
      id,
      fileId,
      action: 'filePut',
      name: 'test.txt',
      type: 'text/plain',
      consent: true,
      bytes
    });
  assert.equal(send('!bad').error, 422);
  assert.equal(send(btoa('a'.repeat(8388609))).error, 422);
  const data = btoa('a'.repeat(8388608));
  const ids = Array.from({ length: 5 }, () => crypto.randomUUID());
  for (const fileId of ids) assert.equal(send(data, fileId).saved, fileId);
  assert.equal(send('YQ==').error, 413);
  assert.equal(
    fileAction(kv, { action: 'fileDelete', id, fileId: ids[0] }).removed,
    ids[0]
  );
  for (let n = 0; n < 8; n++) assert(send('YQ==').saved);
  assert.equal(send('YQ==').error, 413);
  assert.equal(fileAction(kv, { action: 'fileList', id }).files.length, 12);
});

test('Board layout conflicts, future membership, privacy, expiry and purge', () => {
  const { kv, id, save } = setup();
  save(0, {
    text: 'Shared',
    tone: 5,
    design: { tags: 'private', paper: 'grid' }
  });
  const other = crypto.randomUUID(),
    board = crypto.randomUUID(),
    member = 'a'.repeat(43),
    secretHash = 'b'.repeat(43);
  library(
    kv,
    {
      action: 'save',
      id: other,
      base: 0,
      op: crypto.randomUUID(),
      patch: { text: 'Private' }
    },
    100
  );
  const layout = workspace(kv).value;
  layout.boards.push({ ...layout.boards[0], name: 'Studio', id: board });
  layout.nodes[id] = {
    board,
    x: 1,
    y: 1,
    w: 240,
    h: 220,
    lane: 0,
    locked: false,
    z: 1
  };
  const write = (base, value) =>
    boards(kv, { action: 'boardSave', base, value }, 100);
  assert.equal(write(0, layout).rev, 1);
  assert.equal(write(0, layout).error, 409);
  assert.equal(
    write(1, { ...layout, nodes: { [id]: { ...layout.nodes[id], x: NaN } } })
      .error,
    400
  );
  const invite = {
    action: 'boardInvite',
    board,
    media: false,
    role: 'read',
    secretHash
  };
  assert.equal(boards(kv, { ...invite, board: 'inbox' }, 100).error, 400);
  const { id: grant } = boards(kv, invite, 100);
  const visit = () => shared(kv, member, { action: 'boardVisit', grant }, 110);
  const join = { action: 'boardJoin', grant, secretHash };
  assert.equal(visit().error, 403);
  assert.equal(shared(kv, member, join, 101 + DAY).error, 403);
  assert.equal(shared(kv, member, join, 101).id, grant);
  assert.deepEqual(
    visit().notes.map((n) => n.id),
    [id]
  );
  assert(!('design' in visit().notes[0]));
  const next = structuredClone(layout);
  next.nodes[other] = { ...layout.nodes[id], x: 320 };
  next.edges.push({
    id: crypto.randomUUID(),
    a: id,
    b: other,
    label: 'next',
    style: 'line',
    color: '#1234ff'
  });
  assert.equal(write(1, next).rev, 2);
  assert.equal(visit().notes.length, 2);
  assert.equal(visit().edges.length, 1);
  const deleted = save(1, { deleted: true }).note;
  assert.equal(visit().edges.length, 0);
  assert.deepEqual(
    visit().notes.map((n) => n.id),
    [other]
  );
  assert(
    library(
      kv,
      { action: 'purge', id, op: crypto.randomUUID(), base: deleted.rev },
      120
    ).removed
  );
  assert.equal(visit().edges.length, 0);
  assert.equal(workspace(kv).value.nodes[id], undefined);
  assert.equal(write(3, layout).rev, 4);
  assert.equal(visit().notes.length, 0);
});
