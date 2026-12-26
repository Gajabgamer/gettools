import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tasks, sweepTasks } from '../worker/task-library.mjs';
import { library, DAY } from '../worker/note-library.mjs';
const uuid = () => crypto.randomUUID();
const step = { id: uuid(), title: 'Map', done: false, spent: 0 };
const draft = {
  title: 'Hike',
  due: '2028-02-29',
  list: 'Weekend',
  starred: false,
  done: false,
  deleted: false,
  spent: 0,
  timer: null,
  steps: [step]
};
const timer = {
  target: step.id,
  mode: 'focus',
  duration: 1500000,
  started: 15,
  elapsed: 0
};
function setup() {
  const kv = new Map();
  kv.put = kv.set;
  kv.list = ({ prefix }) =>
    Array.from(kv).filter(([key]) => key.startsWith(prefix));
  const id = uuid();
  const save = (base, patch, op = uuid(), key = id) =>
    tasks(kv, { action: 'save', id: key, base, op, patch }, 100);
  const pull = (cursor) => tasks(kv, { action: 'pull', cursor }, 100);
  return { kv, id, save, pull };
}
test('edits merge by field and conflicting subtask changes keep the current version', () => {
  const { save, pull } = setup();
  const op = uuid();
  assert.equal(save(0, draft, op).task.rev, 1);
  assert.equal(save(0, draft, op).task.rev, 1);
  assert.equal(save(1, { starred: true }).task.rev, 2);
  const steps = [{ ...step, done: true }];
  assert.equal(save(1, { steps }).task.starred, true);
  assert.equal(save(1, { steps: [] }).error, 409);
  assert.deepEqual(pull(2).tasks[0].steps, steps);
  assert.deepEqual(pull(3).tasks, []);
});
test('tasks reject invalid fields, dates and subtask IDs', () => {
  const { save } = setup();
  for (const patch of [
    { due: '2029-02-29' },
    { title: ' ' },
    { spent: -1 },
    { url: 'https://sample.test' },
    { text: 'note' },
    { steps: [step, step] },
    { steps: [{ ...step, title: 'x'.repeat(201) }] },
    { steps: Array.from({ length: 51 }, () => ({ ...step, id: uuid() })) }
  ])
    assert.equal(save(0, { ...draft, ...patch }).error, 400);
});
test('a single timer can run or pause, only on an open task and step', () => {
  const { save } = setup();
  assert.equal(save(0, { ...draft, timer }).task.rev, 1);
  assert.equal(
    save(1, { timer: { ...timer, started: null, elapsed: 30000 } }).task.rev,
    2
  );
  const other = uuid();
  assert.equal(save(0, { ...draft, timer }, uuid(), other).reason, 'timer');
  for (const patch of [
    { done: true },
    { deleted: true },
    { steps: [] },
    { steps: [{ ...step, done: true }] },
    { timer: { ...timer, target: uuid() } },
    { timer: { ...timer, elapsed: -1 } },
    { timer: { ...timer, mode: 'custom', duration: 0 } }
  ])
    assert.equal(save(2, patch).error, 400);
  assert.equal(save(2, { timer: null, spent: 30000 }).task.rev, 3);
  assert.equal(save(0, { ...draft, timer }, uuid(), other).task.rev, 4);
});
test('purging tasks resets stale feeds without disturbing the notes cursor or records', () => {
  const { kv, id, save, pull } = setup();
  library(
    kv,
    { action: 'save', id, op: uuid(), base: 0, patch: { text: 'same id' } },
    100
  );
  save(0, draft);
  save(1, { deleted: true });
  assert.equal(save(1, { title: 'reappear' }).error, 409);
  assert.equal(save(2, { deleted: false }).task.deleted, false);
  save(3, { deleted: true });
  assert.equal(sweepTasks(kv, 100 + 29 * DAY), 100 + 30 * DAY);
  assert.equal(sweepTasks(kv, 100 + 30 * DAY), Infinity);
  assert.deepEqual(pull(4), { cursor: 5, full: true, tasks: [] });
  assert.equal(save(4, { deleted: false }).error, 409);
  assert.equal(library(kv, { action: 'pull' }, 100).notes[0].text, 'same id');
  assert.equal(library(kv, { action: 'pull' }, 100).cursor, 1);
});
