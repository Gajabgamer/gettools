import VoiceInput from '../../../voice/VoiceInput';
import { withActivity } from '../../../components/experience/activity';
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
  left: 'm15 5-7 7 7 7',
  right: 'm9 5 7 7-7 7',
  subtask: 'M4 5h16M4 11h10M4 17h5m7-4v8m-4-4h8',
  today: 'M4 5h16v16H4zM8 3v4m8-4v4M4 10h16M9 14h3v3H9z',
  calendar: 'M3 5h18v16H3zM7 3v4m10-4v4M3 10h18m-13 5h8m-3-3 3 3-3 3',
  complete: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM8 12l3 3 5-6',
  folder:
    'M3 6a2 2 0 0 1 2-2h5l2 3h7a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z',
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
  grip: 'M9 6h.1M9 12h.1M9 18h.1M15 6h.1M15 12h.1M15 18h.1',
  share:
    'M21 5a3 3 0 1 1-6 0 3 3 0 1 1 6 0ZM9 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0ZM21 19a3 3 0 1 1-6 0 3 3 0 1 1 6 0ZM8.6 10.5l6.8-4m-6.8 7 6.8 4',
  external:
    'M14 4h6v6M20 4 10 14M10 5H5a1 1 0 0 0-1 1v13a1 1 0 0 0 1 1h13a1 1 0 0 0 1-1v-5',
  todo: 'm3 6 2 2 4-5m-6 10 2 2 4-5M13 6h8m-8 7h8M3 20h18',
  note: 'M4 5a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v10l-6 6H6a2 2 0 0 1-2-2zM14 21v-5a1 1 0 0 1 1-1h5M8 8h8M8 12h4',
  more: 'M5 12h.01M12 12h.01M19 12h.01',
  device:
    'M7 2.5h10a1 1 0 0 1 1 1v17a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1v-17a1 1 0 0 1 1-1ZM11 18.5h2',
  laptop: 'M4 17V5h16v12M2 19h20',
  cloud: 'M6 18a4 4 0 0 1-1-7.9A7 7 0 0 1 18.5 9 4.6 4.6 0 0 1 18 18H6',
  sliders:
    'M3 7h5m4 0h9M3 17h9m4 0h5M8 7a2 2 0 1 1 4 0 2 2 0 1 1-4 0Zm4 10a2 2 0 1 1 4 0 2 2 0 1 1-4 0Z',
  moon: 'M21 13A9 9 0 1 1 11 3a7.4 7.4 0 0 0 10 10Z',
  sun: 'M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5',
  receive: 'M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4'
};
export function Icon({ name }: { name: keyof typeof glyphs }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={['grip', 'more', 'pause'].includes(name) ? 3.4 : 1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={glyphs[name]} />
    </svg>
  );
}
export function Actions({
  trigger,
  persistent = false,
  label,
  children
}: {
  label: string;
  trigger?: React.ReactNode;
  persistent?: boolean;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    const outside = (e: Event) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    const escape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        toggle.current?.focus();
      }
    };
    // Listen after React dispatches the action, including controls rendered through a portal.
    const select = (e: MouseEvent) => {
      if (
        root.current &&
        e.composedPath().includes(root.current) &&
        (e.target as Element).closest('button,a') !== toggle.current
      ) {
        setOpen(false);
        if (root.current.contains(document.activeElement))
          toggle.current?.focus();
      }
    };
    document.addEventListener('click', select);
    document.addEventListener('pointerdown', outside);
    document.addEventListener('focusin', outside);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('click', select);
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('focusin', outside);
      document.removeEventListener('keydown', escape);
    };
  }, [open]);
  return (
    <div className="td-actions" ref={root}>
      <button
        type="button"
        className="td-icon"
        aria-label={label}
        title={label}
        ref={toggle}
        aria-expanded={open}
        onClick={() => {
          if (!open && toggle.current) {
            const box = toggle.current.getBoundingClientRect();
            const above =
              innerHeight - box.bottom < 200 &&
              box.top > innerHeight - box.bottom;
            root.current!.dataset.above = String(above);
            root.current!.style.setProperty(
              '--space',
              Math.max(90, (above ? box.top : innerHeight - box.bottom) - 6) +
                'px'
            );
          }
          setOpen(!open);
        }}
      >
        {trigger || <Icon name="more" />}
      </button>
      {(open || persistent) && (
        <div hidden={!open} className="td-menu">
          {children}
        </div>
      )}
    </div>
  );
}

type FilterChoice = { value: string; label: string; icon: keyof typeof glyphs };
const taskViews: FilterChoice[] = [
  { value: 'All', label: 'All tasks', icon: 'todo' },
  { value: 'Today', label: 'Today', icon: 'today' },
  { value: 'Upcoming', label: 'Upcoming', icon: 'calendar' },
  { value: 'Done', label: 'Done', icon: 'complete' },
  { value: 'Trash', label: 'Trash', icon: 'trash' }
];

function FilterMenu({
  label,
  value,
  choices,
  onChange,
  children,
  title
}: {
  label: string;
  value: string;
  choices: FilterChoice[];
  onChange: (value: string) => void;
  children: React.ReactNode;
  title: string;
}) {
  const [open, setOpen] = useState(false);
  const id = React.useId();
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const selected = choices.findIndex((choice) => choice.value === value);
  const current = choices[selected]?.label || value;
  const isView = label === 'Task view';
  const firstFocus = useRef(0);
  function show(index: number) {
    firstFocus.current = index;
    setOpen(true);
  }
  function close() {
    setOpen(false);
    trigger.current?.focus({ preventScroll: true });
  }
  React.useLayoutEffect(() => {
    if (!open) return;
    const menu = panel.current!;
    const button = trigger.current!;
    const position = () => {
      const rect = button.getBoundingClientRect();
      const footer = document.querySelector('.desk-app .desk-status');
      const bottom = footer?.getBoundingClientRect().top ?? window.innerHeight;
      const below = bottom - rect.bottom - 12;
      const above = rect.top - 12;
      const flip =
        below < Math.min(menu.scrollHeight + 2, 330) && above > below;
      menu.dataset.above = String(flip);
      menu.style.maxHeight =
        Math.max(88, Math.min(330, flip ? above : below)) + 'px';
    };
    position();
    const item = menu.children[firstFocus.current] as HTMLButtonElement;
    item?.focus({ preventScroll: true });
    if (item)
      menu.scrollTop =
        item.offsetTop - (menu.clientHeight - item.offsetHeight) / 2;
    const outside = (e: Event) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('focusin', outside);
    window.addEventListener('resize', position);
    window.addEventListener('scroll', position, true);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('focusin', outside);
      window.removeEventListener('resize', position);
      window.removeEventListener('scroll', position, true);
    };
  }, [open]);
  function navigate(e: React.KeyboardEvent<HTMLButtonElement>, index: number) {
    const count = choices.length;
    let next = index;
    switch (e.key) {
      case 'Escape':
        e.preventDefault();
        close();
        return;
      case 'ArrowUp':
        next = (index + count - 1) % count;
        break;
      case 'ArrowDown':
        next = (index + 1) % count;
        break;
      case 'Home':
        next = 0;
        break;
      case 'End':
        next = count - 1;
        break;
      default:
        if (
          e.key.length !== 1 ||
          e.key === ' ' ||
          e.ctrlKey ||
          e.metaKey ||
          e.altKey
        )
          return;
        for (let i = 1; i <= count; i++) {
          const n = (index + i) % count;
          if (choices[n].label.toLowerCase().startsWith(e.key.toLowerCase())) {
            next = n;
            break;
          }
        }
    }
    e.preventDefault();
    (panel.current?.children[next] as HTMLButtonElement)?.focus();
  }
  return (
    <div ref={root} className={isView ? 'td-view' : 'td-lists'}>
      <button
        ref={trigger}
        type="button"
        className="td-trigger"
        aria-label={label}
        title={title}
        aria-description={current}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        onClick={() => (open ? close() : show(Math.max(0, selected)))}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault();
            show(e.key === 'ArrowUp' ? choices.length - 1 : 0);
          }
        }}
      >
        {children}
      </button>
      {open && (
        <div
          role="menu"
          id={id}
          ref={panel}
          className="td-picker"
          aria-label={label}
        >
          {choices.map(({ value: key, label: name, icon }, index) => (
            <button
              type="button"
              key={key}
              role="menuitemradio"
              aria-checked={value === key}
              tabIndex={-1}
              onKeyDown={(e) => navigate(e, index)}
              onClick={() => {
                if (value !== key) onChange(key);
                close();
              }}
            >
              <Icon name={icon} />
              <span dir="auto">{name}</span>
              {value === key && <Icon name="check" />}
            </button>
          ))}
        </div>
      )}
    </div>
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
    <section
      className="td-clockbar"
      aria-label="Focus timer"
      title={
        label + ' · ' + (ended ? 'Finished' : c.started ? 'Running' : 'Paused')
      }
    >
      <svg aria-hidden="true" viewBox="0 0 24 24" className="td-ring">
        <circle cx="12" cy="12" r="9" opacity=".27" />
        <circle
          cx="12"
          cy="12"
          r="9"
          pathLength="100"
          strokeDasharray="100"
          strokeDashoffset={
            c.duration ? Math.min(100, (used / c.duration) * 100) : 25
          }
        />
      </svg>
      <b role="timer">
        {clockText(
          c.duration ? Math.ceil((c.duration - used) / 1000) * 1000 : used
        )}
      </b>
      <strong>
        {c.mode === 'break'
          ? 'Break'
          : task.steps.find((s) => s.id === c.target)?.title || task.title}
      </strong>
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
            aria-label={c.started ? 'Pause' : 'Resume'}
            title={c.started ? 'Pause' : 'Resume'}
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
          </button>
        )}
        <button
          aria-label={ended ? 'Done' : 'Stop'}
          title={ended ? 'Done' : 'Stop'}
          onClick={() => save(finish(task))}
        >
          <Icon name={ended ? 'check' : 'stop'} />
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
// Measure every row at its natural width in one layout pass. Titles, metadata
// and translated dates all compete with the controls for the same space.
function useTaskLayout(
  tasks: Task[],
  view: string,
  list: string,
  query: string,
  editing: string,
  date: string,
  localIds?: Set<string>
) {
  const board = useRef<HTMLDivElement>(null);
  React.useLayoutEffect(() => {
    const root = board.current!;
    const measure = () => {
      if (!root.isConnected) return;
      const rows = Array.from(
        root.querySelectorAll<HTMLElement>('.td-main-row')
      );
      root.dataset.measuring = 'true';
      const fits = rows.map((row) => row.scrollWidth <= row.clientWidth);
      delete root.dataset.measuring;
      rows.forEach((row, i) => {
        row.dataset.inline = String(fits[i]);
      });
    };
    measure();
    let width = root.clientWidth;
    const observer = new ResizeObserver(() => {
      if (width !== root.clientWidth) {
        width = root.clientWidth;
        measure();
      }
    });
    observer.observe(root);
    document.fonts.addEventListener('loadingdone', measure);
    const mobile = matchMedia('(max-width:760px)');
    mobile.addEventListener('change', measure);
    return () => {
      observer.disconnect();
      document.fonts.removeEventListener('loadingdone', measure);
      mobile.removeEventListener('change', measure);
    };
  }, [tasks, view, list, query, editing, date, localIds]);
  return board;
}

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
    [editingId, edit] = useState(''),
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
  useEffect(() => {
    if (!document.querySelector('.desk-app')) return;
    function focusResult() {
      const id = sessionStorage.getItem('desk.jump.task');
      if (!id) return;
      const t = tasks.find((t) => t.id === id && !t.deleted);
      if (!t) return;
      sessionStorage.removeItem('desk.jump.task');
      filter(t.done ? 'Done' : 'All');
      pick('');
      search('');
      show(false);
      expand(t.id);
      edit('');
      requestAnimationFrame(
        () =>
          document
            .querySelector('[data-task-id="' + CSS.escape(t.id) + '"]')
            ?.scrollIntoView({ block: 'center' })
      );
    }
    focusResult();
    window.addEventListener('desk-jump-task', focusResult);
    return () => window.removeEventListener('desk-jump-task', focusResult);
  }, [tasks]);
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
  const board = useTaskLayout(
    tasks,
    view,
    list,
    query,
    editingId,
    date,
    localIds
  );
  const newStep = useRef<HTMLInputElement>(null);
  const done = tasks.filter((t) => t.done && !t.deleted).length;
  return (
    <div ref={board} className="td-board" aria-busy={busy}>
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
        <input
          type="text"
          autoComplete="off"
          aria-label="Add a task"
          ref={draftRef}
          autoFocus={autoFocus}
          placeholder="Add a task"
          value={entry}
          maxLength={350}
          onChange={(e) => {
            setEntry(e.target.value);
            saveDraft?.(e.target.value);
          }}
        />
        <VoiceInput value={entry} limit={350} change={value=>{setEntry(value);saveDraft?.(value)}}/>
        <button
          className="td-primary"
          aria-label="Add"
          title="Add task"
          disabled={!entry.trim() || busy}
          data-gt-busy={busy && entry.trim() ? '' : undefined}
          aria-busy={busy}
        >
          <Icon name="plus" />
        </button>
      </form>
      <div className="td-filter">
        <FilterMenu
          label="Task view"
          choices={taskViews}
          value={view}
          title={active.length + ' open · ' + done + ' done'}
          onChange={(next) => {
            filter(next);
            choose(null);
            expand('');
            edit('');
          }}
        >
          {view === 'All' ? 'All tasks' : view}
          <Icon name="down" />
        </FilterMenu>
        <Action
          name={showSearch ? 'close' : 'find'}
          label={showSearch ? 'Close search' : 'Search tasks'}
          click={() => {
            show(!showSearch);
            search('');
          }}
        />
        <FilterMenu
          label="Filter by list"
          value={list}
          title={list || 'Filter by list'}
          onChange={pick}
          choices={[
            { value: '', label: 'All lists', icon: 'sliders' },
            ...lists.map((l) => ({
              value: l,
              label: l,
              icon: 'folder' as const
            }))
          ]}
        >
          <span>{list}</span>
          <Icon name="sliders" />
        </FilterMenu>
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
            onClick={withActivity(async () => {
              if (await commit(prior, undo.patch)) offer(null);
            })}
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
                      : 'No tasks yet'}
          </strong>
          <button
            type="button"
            className="td-start"
            onClick={() => {
              search('');
              pick('');
              filter('All');
              draftRef.current?.focus();
            }}
          >
            {query || list || view !== 'All'
              ? 'Show all tasks'
              : 'Create a task'}
          </button>
        </div>
      )}
      {visible.map((t) => {
        const count = t.steps.filter((s) => s.done).length,
          expanded = open === t.id;
        const save = (patch: Partial<Fields>) => commit(t, patch);
        const remove = async () => {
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
        };
        const details = () => {
          edit('');
          expand(expanded ? '' : t.id);
          choose(null);
        };
        const editing = expanded && editingId === t.id;
        const changeTitle = () => {
          edit(t.id);
          expand(t.id);
          choose(null);
        };
        const addStep = () => {
          edit('');
          expand(t.id);
          choose(null);
          requestAnimationFrame(() => newStep.current?.focus());
        };
        const star = () => void save({ starred: !t.starred });
        const canAdd = !t.done && t.steps.length < 50;
        const canFocus = !t.done && !running;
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
            data-task-id={t.id}
            data-expanded={expanded}
            data-done={t.done}
            data-editing={editing}
          >
            {!editing && (
              <div className={t.deleted ? 'td-row' : 'td-row td-main-row'}>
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
                  onClick={details}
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
                    <button
                      onClick={withActivity(() => save({ deleted: false }))}
                    >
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
                    {t.timer && !t.timer.target && <Icon name="clock" />}
                    <div className="td-quick">
                      <Action
                        name="edit"
                        label="Edit task"
                        click={changeTitle}
                      />
                      {canAdd && (
                        <Action
                          name="subtask"
                          label="Add subtask"
                          click={addStep}
                        />
                      )}
                      {canFocus && (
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
                        click={star}
                      />
                      <Action name="trash" label="Trash" click={remove} />
                    </div>
                    {t.starred && (
                      <span className="td-star td-flag" title="Starred">
                        <Icon name="star" />
                      </span>
                    )}
                    <Actions label={'Options for ' + t.title}>
                      {canFocus && (
                        <button
                          aria-label={'Focus on ' + t.title}
                          onClick={() => play(t, null)}
                        >
                          <Icon name="play" />
                          Start timer
                        </button>
                      )}
                      <button onClick={details}>
                        <Icon name="todo" />
                        {expanded ? 'Collapse task' : 'Task details'}
                      </button>
                      {canAdd && (
                        <button onClick={addStep}>
                          <Icon name="subtask" />
                          Add subtask
                        </button>
                      )}
                      <button onClick={changeTitle}>
                        <Icon name="edit" />
                        Edit task
                      </button>
                      <button onClick={star}>
                        <Icon name="star" />
                        {t.starred ? 'Unstar' : 'Star'}
                      </button>
                      <button onClick={withActivity(remove)}>
                        <Icon name="trash" />
                        Trash
                      </button>
                    </Actions>
                  </>
                )}
              </div>
            )}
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
                  editing={editing}
                  inputRef={newStep}
                  cancel={() => edit('')}
                />
              ))}
          </article>
        );
      })}
    </div>
  );
}

function EditList({
  value,
  lists,
  change
}: {
  value: string;
  lists: string[];
  change: (name: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [cursor, setCursor] = useState(-1);
  const root = useRef<HTMLDivElement>(null);
  const id = React.useId();
  const options = lists.filter(
    (l) =>
      !value ||
      lists.includes(value) ||
      l.toLowerCase().includes(value.toLowerCase())
  );
  const expanded = open && options.length > 0;
  React.useLayoutEffect(() => {
    if (!expanded || !root.current) return;
    const picker = root.current.querySelector<HTMLElement>('[role=listbox]')!;
    const bounds = root.current.getBoundingClientRect();
    const bottom =
      document.querySelector('.desk-app .desk-status')?.getBoundingClientRect()
        .top ?? innerHeight;
    const space = bottom - bounds.bottom;
    picker.dataset.above = String(
      space < picker.offsetHeight + 8 && bounds.top > space
    );
  }, [expanded, options.length]);
  function select(name: string) {
    change(name);
    setCursor(-1);
    setOpen(false);
  }
  useEffect(() => {
    if (!open) return;
    const outside = (e: Event) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', outside);
    return () => document.removeEventListener('pointerdown', outside);
  }, [open]);
  return (
    <div
      ref={root}
      className="td-edit-list"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false);
      }}
    >
      <div className="td-field">
        <Icon name="folder" />
        <input
          aria-label="List"
          role="combobox"
          aria-autocomplete="list"
          autoComplete="off"
          aria-expanded={expanded}
          aria-controls={expanded ? id : undefined}
          aria-activedescendant={
            expanded && cursor >= 0 ? id + '-' + cursor : undefined
          }
          placeholder="List"
          value={value}
          maxLength={48}
          onClick={() => setOpen(true)}
          onChange={(e) => {
            change(e.target.value);
            setOpen(true);
            setCursor(-1);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Escape' && open) {
              e.stopPropagation();
              setOpen(false);
            }
            if (e.key === 'Enter' && expanded && cursor >= 0) {
              e.preventDefault();
              select(options[cursor]);
            }
            if (
              (e.key === 'ArrowDown' || e.key === 'ArrowUp') &&
              options.length
            ) {
              e.preventDefault();
              setOpen(true);
              const next =
                e.key === 'ArrowDown'
                  ? (cursor + 1) % options.length
                  : cursor <= 0
                    ? options.length - 1
                    : cursor - 1;
              setCursor(next);
              requestAnimationFrame(
                () =>
                  document
                    .getElementById(id + '-' + next)
                    ?.scrollIntoView({ block: 'nearest' })
              );
            }
          }}
        />
        <Action
          name={expanded ? 'up' : 'down'}
          label="Choose list"
          click={() => {
            setCursor(-1);
            setOpen(!open);
            root.current?.querySelector('input')?.focus();
          }}
        />
      </div>
      {expanded && (
        <div
          className="td-picker"
          role="listbox"
          id={id}
          aria-label="Task lists"
        >
          {options.map((l, i) => (
            <button
              type="button"
              key={l}
              role="option"
              aria-selected={value === l}
              id={id + '-' + i}
              tabIndex={-1}
              data-active={cursor === i}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => select(l)}
            >
              <Icon name="folder" />
              <span>{l}</span>
              {value === l && <Icon name="check" />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function EditDate({
  value,
  change
}: {
  value: string;
  change: (date: string) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [month, setMonth] = useState(
    () => new Date((value || today()) + 'T12:00')
  );
  const y = month.getFullYear(),
    m = month.getMonth();
  const first = (new Date(y, m, 1).getDay() + 6) % 7;
  const length = new Date(y, m + 1, 0).getDate();
  function select(date: string) {
    change(date);
    dialog.current?.close();
  }
  const formatted =
    value &&
    new Date(value + 'T12:00').toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric'
    });
  return (
    <>
      <button
        className="td-field"
        type="button"
        aria-label="Due date"
        aria-description={formatted || 'No due date'}
        aria-haspopup="dialog"
        onClick={() => {
          setMonth(new Date((value || today()) + 'T12:00'));
          dialog.current?.showModal();
        }}
      >
        <Icon name="today" />
        <span>{formatted || 'Due date'}</span>
        <Icon name="down" />
      </button>
      <dialog
        ref={dialog}
        className="td-calendar"
        aria-label="Choose due date"
        onKeyDown={(e) => e.stopPropagation()}
        onClick={(e) => {
          if (e.target === dialog.current) dialog.current?.close();
        }}
      >
        <div>
          <div className="td-month">
            <Action
              name="left"
              label="Previous month"
              click={() => setMonth(new Date(y, m - 1, 1))}
            />
            <strong aria-live="polite">
              {month.toLocaleDateString(undefined, {
                month: 'long',
                year: 'numeric'
              })}
            </strong>
            <Action
              name="right"
              label="Next month"
              click={() => setMonth(new Date(y, m + 1, 1))}
            />
          </div>
          <div className="td-days">
            {['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'].map((d) => (
              <small key={d}>{d}</small>
            ))}
            {Array.from({ length }, (_, i) => {
              const iso = [
                y,
                String(m + 1).padStart(2, '0'),
                String(i + 1).padStart(2, '0')
              ].join('-');
              return (
                <button
                  type="button"
                  key={iso}
                  style={i === 0 ? { gridColumnStart: first + 1 } : undefined}
                  aria-label={iso}
                  aria-pressed={iso === value}
                  aria-current={iso === today() ? 'date' : undefined}
                  onClick={() => select(iso)}
                >
                  {i + 1}
                </button>
              );
            })}
          </div>
          <div className="td-month">
            <button type="button" onClick={() => select(today())}>
              Today
            </button>
            <button type="button" onClick={() => select('')}>
              Clear
            </button>
            <button type="button" onClick={() => dialog.current?.close()}>
              Cancel
            </button>
          </div>
        </div>
      </dialog>
    </>
  );
}

function Details({
  task: t,
  save,
  lists,
  play,
  starter,
  editing,
  inputRef,
  cancel
}: {
  task: Task;
  save: (patch: Partial<Fields>) => Promise<boolean>;
  lists: string[];
  play?: (t: Task, id: string) => void;
  starter: (t: Task, id: string) => React.ReactNode;
  editing: boolean;
  inputRef: React.RefObject<HTMLInputElement>;
  cancel: () => void;
}) {
  const [step, setStep] = useState('');
  const [name, rename] = useState(t.title),
    [due, date] = useState(t.due),
    [list, assign] = useState(t.list);
  const [editStep, setEditStep] = useState(''),
    [stepTitle, setStepTitle] = useState('');
  const original = useRef(t),
    originalStep = useRef('');
  useEffect(() => {
    if (!editing) {
      original.current = t;
      rename(t.title);
      date(t.due);
      assign(t.list);
    }
  }, [editing, t]);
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
      {editing && (
        <form
          className="td-edit"
          onKeyDown={(e) => {
            if (e.key === 'Escape') cancel();
          }}
          onSubmit={async (e) => {
            e.preventDefault();
            if (
              !changed &&
              name.trim() &&
              (await save({ title: name.trim(), due, list: list.trim() }))
            )
              cancel();
          }}
        >
          <div className="td-edit-heading">
            <Icon name="edit" />
            <input
              autoComplete="off"
              aria-label="Task title"
              autoFocus
              value={name}
              required
              maxLength={350}
              onChange={(e) => rename(e.target.value)}
            />
          </div>
          <div className="td-fields">
            <EditDate value={due} change={date} />
            <EditList value={list} lists={lists} change={assign} />
          </div>
          {changed && (
            <small role="alert">
              This task changed elsewhere. Copy your edits and reopen it to
              review.
            </small>
          )}
          <div className="td-edit-footer">
            <button type="button" onClick={cancel}>
              Cancel
            </button>
            <button
              className="td-primary"
              aria-label="Save task"
              disabled={changed || !name.trim()}
            >
              <Icon name="check" />
              Save
            </button>
          </div>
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
                {t.timer?.target === s.id && <Icon name="clock" />}
                <Actions label={'Subtask options for ' + s.title}>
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
                </Actions>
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
          <Icon name="plus" />
          <input
            ref={inputRef}
            aria-label="Add a subtask"
            placeholder="Add subtask"
            value={step}
            maxLength={200}
            onChange={(e) => setStep(e.target.value)}
          />
          <VoiceInput value={step} limit={200} change={setStep}/>
          {step.trim() && (
            <button aria-label="Add step" title="Add step">
              <Icon name="check" />
            </button>
          )}
        </form>
      )}
    </div>
  );
}
