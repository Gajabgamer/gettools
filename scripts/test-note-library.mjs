import { test } from 'node:test';
import assert from 'node:assert/strict';
import { library, sweep, DAY } from '../worker/note-library.mjs';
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
    { tone: 5 },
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
