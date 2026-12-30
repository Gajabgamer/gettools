import { withActivity } from '../../components/experience/activity';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AddRounded,
  ArrowBackIosNewRounded,
  ArrowForwardIosRounded,
  CalendarMonthOutlined,
  CheckRounded,
  ChecklistRounded,
  CloseRounded,
  DragIndicatorRounded,
  ExpandMoreRounded,
  ScheduleRounded,
  TimerOutlined,
  TodayOutlined,
  UndoRounded
} from '@mui/icons-material';
import {
  createTask,
  fields,
  finish,
  today,
  type Task,
  type Fields,
  type Feed
} from './todo/model';
import { noteTones, name } from './noteTools';
import { focusHistory } from './BoardFocus';
import type { Note } from './DeskNotes';
import type { Api, Rect } from './NoteWorkspace';

function date(d: string) {
  return new Date(d + 'T12:00:00');
}
function key(d: Date) {
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, '0'),
    String(d.getDate()).padStart(2, '0')
  ].join('-');
}
function shift(d: string, i: number) {
  const now = date(d);
  now.setDate(now.getDate() + i);
  return key(now);
}
function fmt(d: string, opt: Intl.DateTimeFormatOptions) {
  return date(d).toLocaleDateString('en-US', opt);
}
const short = (d: string) => fmt(d, { month: 'short', day: 'numeric' });
export function useAgenda(
  api: Api,
  account: string,
  enabled: boolean,
  notify: (msg: string) => void
) {
  const [data, set] = useState<Task[]>([]);
  const version = useRef(0);
  const refresh = useCallback(async () => {
    const i = ++version.current;
    try {
      const { tasks } = await api<Feed>('pull', { account }, '/api/tasks');
      if (i === version.current) set(tasks.filter((t) => !t.deleted));
    } catch {
      if (i === version.current)
        notify('Could not load To-Do. Reconnect to refresh.');
    }
  }, [api, account, notify]);
  useEffect(() => {
    if (!enabled) return;
    const check = () => {
      if (!document.hidden) void refresh();
    };
    check();
    window.addEventListener('focus', check);
    const id = setInterval(check, 12000);
    return () => {
      ++version.current;
      window.removeEventListener('focus', check);
      clearInterval(id);
    };
  }, [enabled, refresh]);
  async function save(task: Task, patch: Partial<Fields>) {
    try {
      ++version.current;
      const result = await api<{ task: Task }>(
        'save',
        {
          account,
          id: task.id,
          base: task.rev,
          op: crypto.randomUUID(),
          patch
        },
        '/api/tasks'
      );
      ++version.current;
      set((rows) => [result.task, ...rows.filter((t) => t.id !== task.id)]);
      return result.task;
    } catch (e) {
      notify((e as Error).message);
      void refresh();
      return undefined;
    }
  }
  return { data, save, refresh };
}
type Agenda = ReturnType<typeof useAgenda>;
export function matches(r: Rect, t: Task) {
  if (r.taskIds) return r.taskIds.includes(t.id);
  return !r.list || r.list === t.list;
}
type Base = { agenda: Agenda; start: (label: string) => void };
function TaskRow({
  task: t,
  agenda,
  start,
  calendar = false
}: { task: Task; calendar?: boolean } & Base) {
  const [pendingDone, pending] = useState<boolean>();
  const [open, toggle] = useState(false),
    [draft, write] = useState(''),
    [title, rename] = useState(t.title);
  useEffect(() => rename(t.title), [t.title]);
  const save = (patch: Partial<Fields>) => agenda.save(t, patch);
  return (
    <div className="bp-task" data-task={t.id}>
      <div className="bp-row">
        {
          <span
            draggable="true"
            className="bp-drag"
            onDragStart={(e) => {
              e.dataTransfer.setData('application/x-board-task', t.id);
              e.dataTransfer.effectAllowed = 'move';
            }}
          >
            <DragIndicatorRounded />
          </span>
        }
        <input
          aria-label={'Complete ' + t.title}
          type="checkbox"
          checked={pendingDone ?? t.done}
          disabled={pendingDone !== undefined}
          onChange={async () => {
            pending(!t.done);
            await save({ ...(t.timer ? finish(t) : {}), done: !t.done });
            pending(undefined);
          }}
        />
        <button
          className="bp-subject"
          aria-expanded={open}
          onClick={() => toggle(!open)}
        >
          <span style={{ textDecoration: t.done ? 'line-through' : '' }}>
            {t.title}
          </span>
          {(t.steps.length > 0 || (!calendar && t.due)) && (
            <small>
              {!calendar && t.due ? short(t.due) + '  ' : ''}
              {t.steps.length
                ? t.steps.filter((s) => s.done).length + ' / ' + t.steps.length
                : ''}
            </small>
          )}
        </button>
        <button
          className="bp-heat"
          aria-label={'Focus on ' + t.title}
          title="Start focus timer"
          onClick={() => start(t.title)}
        >
          <TimerOutlined />
        </button>
      </div>
      {open && (
        <div className="bp-details">
          <input
            type="text"
            aria-label="Task title"
            value={title}
            maxLength={350}
            onChange={(e) => rename(e.target.value)}
            onBlur={() => {
              if (title.trim() && title.trim() !== t.title)
                void save({ title: title.trim() });
              else rename(t.title);
            }}
          />
          <label>
            Due{' '}
            <input
              type="date"
              aria-label={'Due date for ' + t.title}
              value={t.due}
              onChange={(e) => void save({ due: e.target.value })}
            />
          </label>
          {t.steps.map((s) => (
            <div key={s.id} className="bp-row">
              <label>
                <input
                  type="checkbox"
                  checked={s.done}
                  onChange={() => {
                    const patch = t.timer?.target === s.id ? finish(t) : {};
                    void save({
                      ...patch,
                      steps: (patch.steps || t.steps).map((v) =>
                        v.id === s.id ? { ...v, done: !v.done } : v
                      )
                    });
                  }}
                />
                {s.title}
              </label>
              <button
                aria-label={'Remove ' + s.title}
                onClick={withActivity(() =>
                  save({
                    steps: t.steps.filter((v) => v.id !== s.id),
                    ...(t.timer?.target === s.id ? { timer: null } : {})
                  })
                )}
              >
                <CloseRounded />
              </button>
            </div>
          ))}
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (
                draft.trim() &&
                (await save({
                  steps: [
                    ...t.steps,
                    {
                      id: crypto.randomUUID(),
                      title: draft.trim(),
                      spent: 0,
                      done: false
                    }
                  ]
                }))
              )
                write('');
            }}
          >
            <input
              type="text"
              placeholder="Add subtask"
              aria-label="Add subtask"
              maxLength={180}
              value={draft}
              onChange={(e) => write(e.target.value)}
            />
            <button aria-label="Save subtask">
              <AddRounded />
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
function NewTask({
  agenda,
  day = '',
  list = '',
  added
}: {
  agenda: Agenda;
  day?: string;
  list?: string;
  added?: (id: string) => void;
}) {
  const [text, write] = useState(''),
    [busy, lock] = useState(false);
  return (
    <form
      className="bp-composer"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!text.trim() || busy) return;
        lock(true);
        const task = createTask(text, list || 'Personal', day);
        const saved = await agenda.save(task, fields(task));
        lock(false);
        if (saved) {
          write('');
          added?.(task.id);
        }
      }}
    >
      <input
        type="text"
        aria-label="New task"
        value={text}
        onChange={(e) => write(e.target.value)}
        placeholder={day ? 'Add task for ' + short(day) : 'Add a task'}
        maxLength={350}
      />
      <button
        disabled={busy || !text.trim()}
        data-gt-busy={busy ? '' : undefined}
        aria-busy={busy}
        aria-label="Add task"
      >
        <AddRounded />
      </button>
    </form>
  );
}
type TaskProps = Base & { r: Rect; update: (patch: Partial<Rect>) => void };
export function TaskWidget({ r, agenda, start, update }: TaskProps) {
  const [options, show] = useState(false);
  const list = agenda.data.filter((t) => matches(r, t));
  return (
    <div className="bp-inner bp-todo">
      <div className="bp-row">
        <button
          onClick={() => show(!options)}
          aria-label="Choose tasks"
          aria-expanded={options}
        >
          {r.taskIds ? 'Selected tasks' : r.list || 'All tasks'}{' '}
          <ExpandMoreRounded />
        </button>
        <small>{list.filter((t) => !t.done).length} open</small>
      </div>
      {options ? (
        <div className="bp-picker">
          <div className="bp-row">
            {[
              '',
              ...new Set([
                'Personal',
                'Work',
                ...agenda.data.map((t) => t.list).filter(Boolean)
              ])
            ].map((s) => (
              <button
                key={s}
                onClick={() => {
                  update({ list: s, taskIds: undefined });
                  show(false);
                }}
              >
                {s || 'All tasks'}
              </button>
            ))}
          </div>
          {agenda.data.map((t) => (
            <label key={t.id}>
              <input
                type="checkbox"
                checked={!!r.taskIds?.includes(t.id)}
                onChange={(e) =>
                  update({
                    list: undefined,
                    taskIds: e.target.checked
                      ? [...(r.taskIds || []), t.id]
                      : r.taskIds?.filter((id) => id !== t.id)
                  })
                }
              />
              {t.title}
            </label>
          ))}
          <button onClick={() => show(false)}>Done</button>
        </div>
      ) : (
        <>
          <NewTask
            agenda={agenda}
            list={r.list}
            added={(id) => {
              if (r.taskIds) update({ taskIds: [...r.taskIds, id] });
            }}
          />
          {list
            .sort(
              (a, b) =>
                Number(a.done) - Number(b.done) ||
                a.title.localeCompare(b.title)
            )
            .map((t) => (
              <TaskRow key={t.id} task={t} agenda={agenda} start={start} />
            ))}
          {!list.length && (
            <div className="bp-empty">
              <ChecklistRounded />
              No tasks yet
            </div>
          )}
        </>
      )}
    </div>
  );
}
type PlanProps = Base & {
  r: Rect;
  notes: Note[];
  rect: (id: string) => Rect;
  account: string;
  jump: (id: string) => void;
  schedule: (id: string, day: string) => void;
};
export function Calendar({
  r,
  notes,
  rect,
  account,
  jump,
  schedule,
  agenda,
  start
}: PlanProps) {
  const storage = 'bw.date.' + account + '.' + r.board;
  const [day, pick] = useState(() => {
      const saved = sessionStorage.getItem(storage);
      return saved && Number.isFinite(+date(saved)) ? saved : today();
    }),
    [tray, show] = useState(false),
    [review, weekReview] = useState(false),
    [undo, offer] = useState<() => void>(),
    [expanded, expand] = useState(false);
  useEffect(() => {
    sessionStorage.setItem(storage, day);
  }, [day, storage]);
  const month = r.w >= 665 && r.h >= 415,
    small = r.h < 210 && !expanded;
  useEffect(() => {
    if (r.h < 210) expand(false);
  }, [r.h]);
  const base = month ? day.slice(0, 8) + '01' : day;
  const mon = shift(base, -((date(base).getDay() + 6) % 7)),
    days = Array.from({ length: month ? 42 : 7 }, (_, i) => shift(mon, i));
  const selected = agenda.data.filter((t) => t.due === day);
  const notesOn = (d: string) => notes.filter((n) => rect(n.id).day === d);
  const sessions = focusHistory(account).filter((s) => s.board === r.board);
  const minutes = (d: string) =>
    sessions.reduce(
      (total, s) => total + (key(new Date(s.end)) === d ? s.minutes : 0),
      0
    );
  const chosen = notesOn(day);
  const monday = shift(day, -((date(day).getDay() + 6) % 7));
  const weekDays = Array.from({ length: 7 }, (_, i) => shift(monday, i));
  const open = agenda.data.filter((t) => weekDays.includes(t.due) && !t.done);
  async function reschedule(t: Task, d: string) {
    if (t.due === d) return;
    const next = await agenda.save(t, { due: d });
    if (next) offer(() => () => void agenda.save(next, { due: t.due }));
  }
  function setNote(n: Note, d: string) {
    const old = rect(n.id).day || '';
    schedule(n.id, d);
    offer(() => () => schedule(n.id, old));
  }
  function move(delta: number) {
    if (!month) return pick(shift(day, delta * 7));
    const d = date(base);
    d.setMonth(d.getMonth() + delta);
    pick(key(d));
  }
  return (
    <div className="bp-inner bp-cal">
      <div className="bp-row bp-monthbar">
        <button aria-label="Previous period" onClick={() => move(-1)}>
          <ArrowBackIosNewRounded />
        </button>
        <b>{fmt(day, { month: 'long', year: 'numeric' })}</b>
        <button aria-label="Next period" onClick={() => move(1)}>
          <ArrowForwardIosRounded />
        </button>
        <button aria-label="Today" title="Today" onClick={() => pick(today())}>
          <TodayOutlined />
        </button>
        <button
          aria-label="Review week"
          title="Review week"
          aria-pressed={review}
          onClick={() => {
            weekReview(!review);
            show(false);
            expand(true);
          }}
        >
          <ScheduleRounded />
        </button>
      </div>
      <div className={month ? 'bp-month' : 'bp-week'}>
        <div className="bp-dates">
          {days.map((d, i) => {
            const tasks = agenda.data.filter((t) => t.due === d),
              ns = notesOn(d),
              spent = minutes(d);
            return (
              <button
                key={d}
                data-day={d}
                className={
                  (d === today() ? 'is-today ' : '') +
                  (month && d.slice(0, 7) !== day.slice(0, 7) ? 'is-fade' : '')
                }
                aria-label={
                  fmt(d, { weekday: 'long', month: 'long', day: 'numeric' }) +
                  ', ' +
                  tasks.length +
                  ' tasks, ' +
                  ns.length +
                  ' notes, ' +
                  spent +
                  ' minutes'
                }
                aria-pressed={d === day}
                onClick={() => {
                  pick(d);
                  expand(true);
                  weekReview(false);
                }}
                onDragOver={(e) => {
                  if (
                    e.dataTransfer.types.includes('application/x-board-task')
                  ) {
                    e.stopPropagation();
                    e.preventDefault();
                    e.currentTarget.classList.add('bp-over');
                  }
                }}
                onDragLeave={(e) => e.currentTarget.classList.remove('bp-over')}
                onDrop={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  e.currentTarget.classList.remove('bp-over');
                  const t = agenda.data.find(
                    (t) =>
                      t.id ===
                      e.dataTransfer.getData('application/x-board-task')
                  );
                  if (t) {
                    pick(d);
                    void reschedule(t, d);
                  }
                }}
              >
                {(!month || i < 7) && (
                  <small>{fmt(d, { weekday: 'short' })}</small>
                )}
                <b>{date(d).getDate()}</b>
                <span>
                  {tasks.slice(0, 3).map((t) => (
                    <i key={t.id} className={t.done ? 'bp-done' : ''} />
                  ))}
                  {ns.slice(0, 2).map((n) => (
                    <i
                      key={n.id}
                      style={{
                        background: noteTones[n.tone].band,
                        borderRadius: 1
                      }}
                    />
                  ))}
                  {spent > 0 && <i className="bp-spent" />}
                </span>
              </button>
            );
          })}
        </div>
        {!small && (
          <section>
            <div className="bp-row bp-agenda">
              <b>
                {review
                  ? 'Week of ' + short(monday)
                  : fmt(day, {
                      weekday: 'short',
                      month: 'short',
                      day: 'numeric'
                    })}
              </b>
              <small>
                {review
                  ? weekDays.reduce((a, d) => a + minutes(d), 0)
                  : minutes(day)}{' '}
                min focus
              </small>
              <button
                aria-label="Schedule items"
                title="Schedule items"
                aria-expanded={tray}
                onClick={() => {
                  show(!tray);
                  weekReview(false);
                }}
              >
                <CalendarMonthOutlined />
              </button>
            </div>
            {undo && (
              <button
                className="bp-undo"
                onClick={() => {
                  undo();
                  offer(undefined);
                }}
              >
                <UndoRounded />
                Undo schedule
              </button>
            )}
            {review ? (
              <>
                <small>
                  {
                    agenda.data.filter(
                      (t) => weekDays.includes(t.due) && t.done
                    ).length
                  }{' '}
                  complete · {open.length} unfinished
                </small>
                {agenda.data
                  .filter((t) => weekDays.includes(t.due))
                  .map((t) => (
                    <div className="bp-row" key={t.id}>
                      <span>{t.title}</span>
                      {t.done ? (
                        <CheckRounded />
                      ) : (
                        <button
                          onClick={withActivity(() =>
                            reschedule(t, shift(t.due, 7))
                          )}
                        >
                          Move to {short(shift(t.due, 7))}
                        </button>
                      )}
                    </div>
                  ))}
              </>
            ) : tray ? (
              <div className="bp-picker">
                {notes.map((n) => (
                  <button
                    key={n.id}
                    onClick={() => {
                      setNote(n, day);
                      show(false);
                    }}
                  >
                    <i style={{ background: noteTones[n.tone].band }} />
                    {name(n)}
                  </button>
                ))}
                {agenda.data
                  .filter((t) => !t.done && t.due !== day)
                  .map((t) => (
                    <button
                      key={t.id}
                      onClick={() => {
                        void reschedule(t, day);
                        show(false);
                      }}
                    >
                      <ChecklistRounded />
                      {t.title}
                    </button>
                  ))}
                {!notes.length && !agenda.data.length && (
                  <small>No items to schedule</small>
                )}
              </div>
            ) : (
              <>
                <NewTask day={day} agenda={agenda} />
                {selected.map((t) => (
                  <TaskRow
                    key={t.id}
                    task={t}
                    agenda={agenda}
                    start={start}
                    calendar
                  />
                ))}
                {chosen.map((n) => (
                  <div className="bp-row bp-ref" key={n.id}>
                    <button onClick={() => jump(n.id)}>
                      <i style={{ background: noteTones[n.tone].band }} />
                      {name(n)}
                    </button>
                    <button
                      aria-label={'Remove date for ' + name(n)}
                      onClick={() => setNote(n, '')}
                    >
                      <CloseRounded />
                    </button>
                  </div>
                ))}
                {!selected.length && !chosen.length && (
                  <button className="bp-empty" onClick={() => show(true)}>
                    Schedule a note or task
                  </button>
                )}
              </>
            )}
          </section>
        )}
      </div>
    </div>
  );
}
export function Planner({
  tasks,
  agenda,
  close,
  notes,
  schedule
}: {
  tasks: Task[];
  agenda: Agenda;
  close: () => void;
  notes: Note[];
  schedule: (items: Record<string, string>) => void;
}) {
  const [from, setFrom] = useState(today),
    [to, setTo] = useState(today(4)),
    [busy, lock] = useState(false),
    [message, say] = useState('');
  const days = Math.round((+date(to) - +date(from)) / 86400000);
  const rows = [...notes, ...tasks.filter((t) => !t.done && !t.due)];
  const valid = !!from && !!to && days >= 0 && rows.length > 0;
  const when = (i: number) =>
    shift(from, Math.floor(((days + 1) * i) / rows.length));
  return (
    <div className="bp-plan">
      <div className="bp-row">
        <label>
          From
          <input
            type="date"
            value={from}
            onChange={(e) => setFrom(e.target.value)}
          />
        </label>
        <label>
          Through
          <input
            type="date"
            value={to}
            onChange={(e) => setTo(e.target.value)}
          />
        </label>
      </div>
      {valid &&
        rows.map((v, i) => (
          <div className="bp-row" key={v.id}>
            <span>{'text' in v ? name(v) : v.title}</span>
            <small>{short(when(i))}</small>
          </div>
        ))}
      {!rows.length && (
        <small>No undated notes or linked tasks in this frame.</small>
      )}
      {message && <p role="alert">{message}</p>}
      <button
        disabled={!valid || busy}
        data-gt-busy={busy ? '' : undefined}
        aria-busy={busy}
        onClick={withActivity(async () => {
          lock(true);
          const changes: Record<string, string> = {};
          for (const [i, v] of rows.entries()) {
            if ('text' in v) changes[v.id] = when(i);
            else if (!(await agenda.save(v, { due: when(i) }))) {
              say(
                'Some dates were saved. Review the remaining tasks and try again.'
              );
              lock(false);
              return;
            }
          }
          if (Object.keys(changes).length) schedule(changes);
          close();
        })}
      >
        Apply dates
      </button>
    </div>
  );
}
