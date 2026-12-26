import React, { useEffect, useRef, useState } from 'react';
import {
  Change,
  Clock,
  Fields,
  Step,
  Task,
  clockText,
  createTask,
  elapsed,
  fields,
  finish,
  start,
  today
} from './model';
import './tasks.css';

const glyphs = {
  plus: 'M5 12h14M12 5v14',
  check: 'm5 12 4 4L19 6',
  star: 'm12 3 2.8 5.8 6.4.9-4.6 4.5 1.1 6.3-5.7-3-5.7 3 1.1-6.3-4.6-4.5 6.4-.9z',
  play: 'M7 4v16l13-8z',
  pause: 'M8 5v14M16 5v14',
  stop: 'M5 5h14v14H5z',
  down: 'm6 9 6 6 6-6',
  up: 'm6 15 6-6 6 6',
  close: 'M6 6l12 12M6 18 18 6',
  find: 'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0Zm-2 5 6 6',
  trash: 'M3 6h18M10 3h4M6 6l1 15h10l1-15M10 10v7m4-7v7',
  clock: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM12 7v5l3 2',
  edit: 'm4 16 12-12 4 4-12 12-5 1zm10-10 4 4',
  grip: 'M9 6h.1M9 12h.1M9 18h.1M15 6h.1M15 12h.1M15 18h.1'
};
function Icon({ name }: { name: keyof typeof glyphs }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={name === 'grip' ? 3 : 1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={glyphs[name]} />
    </svg>
  );
}
function Action({
  name,
  label,
  click,
  pressed,
  disabled
}: {
  name: keyof typeof glyphs;
  label: string;
  click: () => void;
  pressed?: boolean;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      className={'td-icon td-' + name}
      title={label}
      aria-label={label}
      aria-pressed={pressed}
      disabled={disabled}
      onClick={click}
    >
      <Icon name={name} />
    </button>
  );
}
function Box({
  done,
  title,
  toggle
}: {
  done: boolean;
  title: string;
  toggle: () => void;
}) {
  return (
    <button
      className="td-box"
      type="button"
      role="checkbox"
      aria-checked={done}
      aria-label={title}
      onClick={toggle}
    >
      <span>{done && <Icon name="check" />}</span>
    </button>
  );
}

function Timer({
  task,
  save
}: {
  task: Task;
  save: (patch: Partial<Fields>) => void;
}) {
  const c = task.timer!;
  const [now, tick] = useState(Date.now);
  useEffect(() => {
    tick(Date.now());
    if (c.started === null) return;
    const id = setInterval(() => tick(Date.now()), 500);
    return () => clearInterval(id);
  }, [c.started]);
  const used = elapsed(c, now),
    ended = !!c.duration && used >= c.duration;
  const label =
    c.mode === 'break'
      ? 'Break'
      : c.mode === 'focus'
        ? 'Pomodoro'
        : c.mode === 'custom'
          ? 'Countdown'
          : 'Stopwatch';
  return (
    <section className="td-clockbar" aria-label="Focus timer">
      <div className="td-readout">
        <div>
          <small>
            {label} · {ended ? 'Finished' : c.started ? 'Running' : 'Paused'}
          </small>
          <strong>
            {task.steps.find((s) => s.id === c.target)?.title || task.title}
          </strong>
        </div>
        <b role="timer">
          {clockText(
            c.duration ? Math.ceil((c.duration - used) / 1000) * 1000 : used
          )}
        </b>
      </div>
      {!!c.duration && <progress max={c.duration} value={used} />}
      <div className="td-tools">
        {ended && c.mode === 'focus' && (
          <button
            onClick={() =>
              save({ ...finish(task), timer: start('break', null) })
            }
          >
            Start 5 min break
          </button>
        )}
        {ended && c.mode === 'break' && (
          <button onClick={() => save({ timer: start('focus', null) })}>
            Next Pomodoro
          </button>
        )}
        {!ended && (
          <button
            onClick={() =>
              save({
                timer: {
                  ...c,
                  elapsed: elapsed(c, Date.now()),
                  started: c.started ? null : Date.now()
                }
              })
            }
          >
            <Icon name={c.started ? 'pause' : 'play'} />
            {c.started ? 'Pause' : 'Resume'}
          </button>
        )}
        <button onClick={() => save(finish(task))}>
          <Icon name={ended ? 'check' : 'stop'} />
          {ended ? 'Done' : 'Stop'}
        </button>
      </div>
    </section>
  );
}

function Starter({
  launch,
  cancel
}: {
  launch: (mode: Clock['mode'], minutes: number) => void;
  cancel: () => void;
}) {
  const [mode, setMode] = useState<Clock['mode']>('focus'),
    [minutes, setMinutes] = useState('15');
  return (
    <form
      className="td-starter"
      onSubmit={(e) => {
        e.preventDefault();
        launch(mode, Number(minutes));
      }}
    >
      <select
        aria-label="Timer mode"
        value={mode}
        onChange={(e) => setMode(e.target.value as Clock['mode'])}
      >
        <option value="focus">Pomodoro · 25 min</option>
        <option value="custom">Countdown</option>
        <option value="stopwatch">Stopwatch</option>
      </select>
      {mode === 'custom' && (
        <input
          type="number"
          aria-label="Minutes"
          min={1}
          max={180}
          step={1}
          required
          value={minutes}
          onChange={(e) => setMinutes(e.target.value)}
        />
      )}
      <button className="td-primary">Start</button>
      <Action name="close" label="Cancel timer" click={cancel} />
    </form>
  );
}

type Props = {
  tasks: Task[];
  change: (command: Change) => Promise<void>;
  draft?: string;
  saveDraft?: (s: string) => void;
  autoFocus?: boolean;
  localIds?: Set<string>;
};
export default function TaskBoard({
  tasks,
  change,
  draft = '',
  saveDraft,
  autoFocus,
  localIds
}: Props) {
  const [entry, setEntry] = useState(draft),
    [open, expand] = useState(''),
    [query, search] = useState(''),
    [showSearch, show] = useState(false);
  const [view, filter] = useState('All'),
    [list, pick] = useState(''),
    [error, warn] = useState(''),
    [busy, lock] = useState(false);
  const [undo, offer] = useState<{
    id: string;
    patch: Partial<Fields>;
    expected: Partial<Fields>;
    label: string;
  } | null>(null);
  const [target, choose] = useState<{ id: string; step: string | null } | null>(
    null
  );
  const draftRef = useRef<HTMLInputElement>(null);
  const timerRef = useRef<HTMLDivElement>(null);
  const [date, setDate] = useState(today());
  useEffect(() => {
    const id = setInterval(() => setDate(today()), 30000);
    return () => clearInterval(id);
  }, []);
  useEffect(() => {
    if (!undo) return;
    const id = setTimeout(() => offer(null), 7000);
    return () => clearTimeout(id);
  }, [undo]);
  const active = tasks.filter((t) => !t.deleted && !t.done);
  const running = tasks.find((t) => t.timer);
  const lists = [
    ...new Set([
      'Personal',
      'Work',
      ...tasks.map((t) => t.list).filter(Boolean)
    ])
  ];
  const visible = tasks
    .filter((t) => {
      if (t.deleted !== (view === 'Trash') || (list && t.list !== list))
        return false;
      if (view !== 'Trash' && t.done !== (view === 'Done')) return false;
      if (view === 'Today' && (!t.due || t.due > date)) return false;
      if (view === 'Upcoming' && t.due <= date) return false;
      return [t.title, t.list, ...t.steps.map((s) => s.title)]
        .join(' ')
        .toLowerCase()
        .includes(query.trim().toLowerCase());
    })
    .sort(
      (a, b) =>
        Number(b.starred) - Number(a.starred) ||
        (a.due || 'z').localeCompare(b.due || 'z') ||
        b.updated - a.updated
    );
  async function commit(task: Task, patch: Partial<Fields>, purge = false) {
    if (busy) return false;
    lock(true);
    warn('');
    try {
      await change({ task, patch, purge });
      return true;
    } catch (e) {
      warn(e instanceof Error ? e.message : 'Could not save. Try again.');
      return false;
    } finally {
      lock(false);
    }
  }
  async function add() {
    if (!entry.trim()) return;
    const t = createTask(
      entry,
      list,
      view === 'Today' ? date : view === 'Upcoming' ? today(1) : ''
    );
    if (await commit(t, fields(t))) {
      if (draftRef.current?.value === entry) {
        setEntry('');
        saveDraft?.('');
      }
      search('');
      if (['Done', 'Trash'].includes(view)) filter('All');
      requestAnimationFrame(() => draftRef.current?.focus());
    }
  }
  function play(t: Task, step: string | null) {
    if (running) {
      warn('Stop the current timer before starting another.');
      return;
    }
    choose({ id: t.id, step });
  }
  const starter = (t: Task, step: string | null) =>
    target?.id === t.id && target.step === step && !running ? (
      <Starter
        cancel={() => choose(null)}
        launch={async (mode, min) => {
          if (await commit(t, { timer: start(mode, step, min) })) {
            choose(null);
            requestAnimationFrame(
              () =>
                timerRef.current
                  ?.querySelector('section')
                  ?.scrollIntoView({ block: 'nearest' })
            );
          }
        }}
      />
    ) : null;
  const prior =
    undo &&
    tasks.find(
      (t) =>
        t.id === undo.id &&
        Object.entries(undo.expected).every(
          ([k, v]) => JSON.stringify(t[k as keyof Fields]) === JSON.stringify(v)
        )
    );
  const done = tasks.filter((t) => t.done && !t.deleted).length;
  return (
    <div className="td-board" aria-busy={busy}>
      <div ref={timerRef}>
        {tasks
          .filter((t) => t.timer)
          .map((task) => (
            <Timer
              key={task.id}
              task={task}
              save={(patch) => void commit(task, patch)}
            />
          ))}
      </div>
      <form
        className="td-compose"
        onSubmit={(e) => {
          e.preventDefault();
          void add();
        }}
      >
        <Icon name="plus" />
        <input
          type="text"
          autoComplete="off"
          aria-label="Add a task"
          ref={draftRef}
          autoFocus={autoFocus}
          placeholder="Add a task…"
          value={entry}
          maxLength={350}
          onChange={(e) => {
            setEntry(e.target.value);
            saveDraft?.(e.target.value);
          }}
        />
        <button className="td-primary" disabled={!entry.trim() || busy}>
          Add
        </button>
      </form>
      <div className="td-tabs">
        {['All', 'Today', 'Upcoming', 'Done', 'Trash'].map((v) => (
          <button
            key={v}
            aria-pressed={view === v}
            onClick={() => {
              filter(v);
              choose(null);
              expand('');
            }}
          >
            {v}
          </button>
        ))}
      </div>
      <div className="td-filter">
        <select
          aria-label="Filter by list"
          value={list}
          onChange={(e) => pick(e.target.value)}
        >
          <option value="">All lists</option>
          {lists.map((l) => (
            <option key={l}>{l}</option>
          ))}
        </select>
        <small>
          {active.length} open · {done} done
        </small>
        <Action
          name={showSearch ? 'close' : 'find'}
          label={showSearch ? 'Close search' : 'Search tasks'}
          click={() => {
            show(!showSearch);
            search('');
          }}
        />
      </div>
      {showSearch && (
        <input
          className="td-search"
          type="search"
          autoFocus
          placeholder="Search tasks and subtasks"
          aria-label="Search tasks and subtasks"
          value={query}
          onChange={(e) => search(e.target.value)}
        />
      )}
      {error && (
        <div className="td-alert" role="alert">
          {error}
          <Action name="close" label="Dismiss" click={() => warn('')} />
        </div>
      )}
      {undo && prior && (
        <div className="td-undo" role="status">
          {undo.label}
          <button
            onClick={async () => {
              if (await commit(prior, undo.patch)) offer(null);
            }}
          >
            Undo
          </button>
        </div>
      )}
      {view === 'Trash' && (
        <p className="td-help">Deleted tasks can be restored for 30 days.</p>
      )}
      {!visible.length && (
        <div className="td-empty">
          <span>
            <Icon name="check" />
          </span>
          <strong>
            {query || list
              ? 'No matching tasks'
              : view === 'Today'
                ? 'You’re clear for today'
                : view === 'Upcoming'
                  ? 'Nothing scheduled yet'
                  : view === 'Done'
                    ? 'No completed tasks yet'
                    : view === 'Trash'
                      ? 'Trash is empty'
                      : 'What’s next?'}
          </strong>
          {view === 'All' && !query && !list && (
            <small>Add a task, then open it to plan steps or set a date.</small>
          )}
        </div>
      )}
      {visible.map((t) => {
        const count = t.steps.filter((s) => s.done).length,
          expanded = open === t.id;
        const save = (patch: Partial<Fields>) => commit(t, patch);
        const toggle = async () => {
          if (
            !t.done &&
            count < t.steps.length &&
            !confirm('Mark this task and its remaining steps complete?')
          )
            return;
          const stopped = finish(t);
          const prev = stopped.steps || t.steps;
          const next = {
            done: !t.done,
            ...(!t.done && prev.length
              ? { steps: prev.map((s) => ({ ...s, done: true })) }
              : {})
          };
          if (await save({ ...stopped, ...next })) {
            offer({
              id: t.id,
              label: t.done ? 'Task reopened' : 'Task completed',
              expected: next,
              patch: { done: t.done, ...(next.steps ? { steps: prev } : {}) }
            });
          }
        };
        return (
          <article
            key={t.id}
            className="td-task"
            data-expanded={expanded}
            data-done={t.done}
          >
            <div className="td-row">
              {!t.deleted && (
                <Box
                  title={t.title}
                  done={t.done}
                  toggle={() => void toggle()}
                />
              )}
              <button
                className="td-title"
                aria-expanded={expanded}
                onClick={() => {
                  expand(expanded ? '' : t.id);
                  choose(null);
                }}
              >
                <strong dir="auto">{t.title}</strong>
                <span className="td-meta">
                  {t.steps.length > 0 && (
                    <span>
                      <progress max={t.steps.length} value={count} />
                      {count}/{t.steps.length}
                    </span>
                  )}
                  {t.due && (
                    <span data-late={t.due < date && !t.done}>
                      {t.due === date
                        ? 'Today'
                        : t.due === today(1)
                          ? 'Tomorrow'
                          : new Date(t.due + 'T12:00').toLocaleDateString(
                              undefined,
                              { month: 'short', day: 'numeric' }
                            )}
                    </span>
                  )}
                  {t.list && <span>{t.list}</span>}
                  {t.spent > 0 && <span>{clockText(t.spent)}</span>}
                  {localIds?.has(t.id) && <span>Local</span>}
                </span>
              </button>
              {t.deleted ? (
                <>
                  <button onClick={() => void save({ deleted: false })}>
                    Restore
                  </button>
                  <Action
                    name="trash"
                    label="Delete forever"
                    click={() => {
                      if (
                        confirm(
                          'Permanently delete this task and its subtasks?'
                        )
                      )
                        void commit(t, {}, true);
                    }}
                  />
                </>
              ) : (
                <>
                  {!t.done && !running && (
                    <Action
                      name="play"
                      label={'Focus on ' + t.title}
                      click={() => play(t, null)}
                    />
                  )}
                  <Action
                    name="star"
                    label={t.starred ? 'Unstar' : 'Star'}
                    pressed={t.starred}
                    click={() => void save({ starred: !t.starred })}
                  />
                  <Action
                    name={expanded ? 'up' : 'down'}
                    label={expanded ? 'Collapse task' : 'Task details'}
                    click={() => {
                      expand(expanded ? '' : t.id);
                      choose(null);
                    }}
                  />
                </>
              )}
            </div>
            {starter(t, null)}
            {expanded &&
              (t.deleted ? (
                <ul>
                  {t.steps.map((s) => (
                    <li key={s.id}>{s.title}</li>
                  ))}
                </ul>
              ) : (
                <Details
                  task={t}
                  save={save}
                  lists={lists}
                  play={running ? undefined : play}
                  starter={starter}
                  remove={async () => {
                    if (
                      await save({
                        deleted: true,
                        ...(t.timer ? finish(t) : {})
                      })
                    )
                      offer({
                        id: t.id,
                        label: 'Moved to trash',
                        expected: { deleted: true },
                        patch: { deleted: false }
                      });
                  }}
                />
              ))}
          </article>
        );
      })}
    </div>
  );
}

function Details({
  task: t,
  save,
  lists,
  play,
  starter,
  remove
}: {
  task: Task;
  save: (patch: Partial<Fields>) => Promise<boolean>;
  lists: string[];
  play?: (t: Task, id: string) => void;
  starter: (t: Task, id: string) => React.ReactNode;
  remove: () => void;
}) {
  const [step, setStep] = useState(''),
    [editing, setEditing] = useState(false);
  const [name, rename] = useState(t.title),
    [due, date] = useState(t.due),
    [list, assign] = useState(t.list);
  const [editStep, setEditStep] = useState(''),
    [stepTitle, setStepTitle] = useState('');
  const original = useRef(t),
    originalStep = useRef('');
  const changed =
    original.current.title !== t.title ||
    original.current.list !== t.list ||
    original.current.due !== t.due;
  const drag = useRef(-1);
  function reorder(from: number, to: number) {
    if (
      from >= t.steps.length ||
      from < 0 ||
      to < 0 ||
      to >= t.steps.length ||
      from === to
    )
      return;
    const steps = t.steps.slice();
    steps.splice(to, 0, ...steps.splice(from, 1));
    void save({ steps });
  }
  function update(s: Step, patch: Partial<Step> | null) {
    const stop =
      s.id === t.timer?.target && (!patch || patch.done) ? finish(t) : {};
    return save({
      ...stop,
      ...(patch?.done === false ? { done: false } : {}),
      steps: (stop.steps || t.steps).flatMap((item) =>
        item.id === s.id ? (patch ? [{ ...item, ...patch }] : []) : [item]
      )
    });
  }
  return (
    <div className="td-details">
      <div className="td-actions">
        <button
          onClick={() => {
            original.current = t;
            rename(t.title);
            date(t.due);
            assign(t.list);
            setEditing(!editing);
          }}
        >
          <Icon name="edit" />
          Edit task
        </button>
        <button onClick={remove}>
          <Icon name="trash" />
          Trash
        </button>
      </div>
      {editing && (
        <form
          className="td-edit"
          onSubmit={async (e) => {
            e.preventDefault();
            if (
              !changed &&
              name.trim() &&
              (await save({ title: name.trim(), due, list: list.trim() }))
            )
              setEditing(false);
          }}
        >
          <input
            aria-label="Task title"
            autoFocus
            value={name}
            required
            maxLength={350}
            onChange={(e) => rename(e.target.value)}
          />
          <label>
            Due date
            <input
              aria-label="Due date"
              type="date"
              value={due}
              onChange={(e) => date(e.target.value)}
            />
          </label>
          <label>
            List
            <input
              list="td-lists"
              aria-label="List"
              placeholder="Personal"
              value={list}
              maxLength={48}
              onChange={(e) => assign(e.target.value)}
            />
          </label>
          <datalist id="td-lists">
            {lists.map((l) => (
              <option key={l} value={l} />
            ))}
          </datalist>
          {changed && (
            <small role="alert">
              This task changed elsewhere. Copy your edits and reopen it to
              review.
            </small>
          )}
          <button className="td-primary" disabled={changed}>
            Save task
          </button>
          <button type="button" onClick={() => setEditing(false)}>
            Cancel
          </button>
        </form>
      )}
      {t.steps.map((s, i) => (
        <React.Fragment key={s.id}>
          <div
            className="td-row td-step"
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              reorder(drag.current, i);
              drag.current = -1;
            }}
          >
            <span
              draggable
              onDragStart={(e) => {
                drag.current = i;
                e.dataTransfer.setData('text/plain', s.id);
              }}
              onDragEnd={() => (drag.current = -1)}
            >
              <Icon name="grip" />
            </span>
            <Box
              done={s.done}
              title={s.title}
              toggle={() => void update(s, { done: !s.done })}
            />
            {editStep === s.id ? (
              <form
                className="td-subform"
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (
                    originalStep.current === s.title &&
                    stepTitle.trim() &&
                    (await update(s, { title: stepTitle.trim() }))
                  )
                    setEditStep('');
                }}
              >
                <input
                  autoFocus
                  value={stepTitle}
                  maxLength={200}
                  aria-label="Edit subtask"
                  onChange={(e) => setStepTitle(e.target.value)}
                />
                {originalStep.current !== s.title ? (
                  <small role="alert">Step changed. Reopen to review.</small>
                ) : (
                  <button>Save</button>
                )}
                <Action
                  name="close"
                  label="Cancel edit"
                  click={() => setEditStep('')}
                />
              </form>
            ) : (
              <>
                <button
                  className="td-title"
                  data-done={s.done}
                  onClick={() => {
                    originalStep.current = s.title;
                    setEditStep(s.id);
                    setStepTitle(s.title);
                  }}
                >
                  {s.title}
                  {s.spent > 0 && <small> · {clockText(s.spent)}</small>}
                </button>
                {play && !s.done && !t.done && (
                  <Action
                    name="play"
                    label={'Focus on ' + s.title}
                    click={() => play(t, s.id)}
                  />
                )}
                {i > 0 && (
                  <Action
                    name="up"
                    label="Move subtask up"
                    click={() => reorder(i, i - 1)}
                  />
                )}
                {i < t.steps.length - 1 && (
                  <Action
                    name="down"
                    label="Move subtask down"
                    click={() => reorder(i, i + 1)}
                  />
                )}
                <Action
                  name="close"
                  label={'Remove ' + s.title}
                  click={() => {
                    if (confirm('Remove this subtask?')) void update(s, null);
                  }}
                />
              </>
            )}
          </div>
          {starter(t, s.id)}
        </React.Fragment>
      ))}
      {t.steps.length < 50 && !t.done && (
        <form
          className="td-subform"
          onSubmit={async (e) => {
            e.preventDefault();
            if (
              step.trim() &&
              (await save({
                steps: [
                  ...t.steps,
                  {
                    id: crypto.randomUUID(),
                    title: step.trim(),
                    done: false,
                    spent: 0
                  }
                ]
              }))
            )
              setStep((current) => (current === step ? '' : current));
          }}
        >
          <input
            aria-label="Add a subtask"
            placeholder="Add a subtask…"
            value={step}
            maxLength={200}
            onChange={(e) => setStep(e.target.value)}
          />
          <button disabled={!step.trim()}>Add step</button>
        </form>
      )}
    </div>
  );
}
