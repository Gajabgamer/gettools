import { Pending } from '../../components/experience/Feedback';
import { useState, useRef, useEffect } from 'react';
import { Portal, useTheme } from '@mui/material';
import { Helmet } from 'react-helmet';
import { get, set } from 'idb-keyval';
import {
  Add,
  PlayArrowRounded,
  PauseRounded,
  PushPinOutlined,
  Done,
  Close,
  ArrowOutward,
  AccessTimeRounded,
  LocalCafeOutlined
} from '@mui/icons-material';
import {
  Desk,
  Item,
  create,
  empty,
  recommend,
  pause,
  clock,
  safeLink,
  parseBackup
} from './model';
import './desk.css';

const key = 'toolso.desk.1';
const stamp = (d: string) =>
  new Date(d).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit'
  });
export default function Workspace() {
  const [db, render] = useState<Desk>(empty),
    ref = useRef(empty),
    [status, setStatus] = useState('Opening Desk…'),
    [warning, warn] = useState(''),
    [undo, remember] = useState<Desk>(),
    [chosen, choose] = useState(''),
    [budget, time] = useState(0),
    [override, timer] = useState<number>(),
    [tab, switchTab] = useState('Tasks'),
    [now, tick] = useState(Date.now()),
    [focus, hide] = useState(false),
    [link, url] = useState(''),
    [settings, settingsOpen] = useState(false),
    [message, tell] = useState(''),
    [breakEnd, rest] = useState(0);
  const theme = useTheme(),
    notified = useRef(0),
    nextInput = useRef<HTMLInputElement>(null);
  function write(d: Desk, saveUndo = false) {
    if (status) return;
    if (saveUndo) remember(pause(ref.current, Date.now()));
    else remember(undefined);
    ref.current = d;
    render(d);
    set(key, d).catch(() =>
      warn('Unable to save. Export a backup before leaving.')
    );
  }
  useEffect(() => {
    const root = document.getElementById('root');
    if (root) root.inert = true;
    let dead = false,
      release = () => {};
    const lock = new Promise<void>((r) => {
      release = r;
    });
    const open = async () => {
      const d: Desk = (await get(key)) ?? empty;
      if (dead) return;
      ref.current = d;
      render(d);
      setStatus('');
      await lock;
    };
    if (navigator.locks)
      navigator.locks
        .request(key, async () => {
          await open();
        })
        .catch(() =>
          setStatus('Storage unavailable. Allow site storage and reload.')
        );
    else
      void open().catch(() =>
        setStatus('Storage unavailable. Allow site storage and reload.')
      );
    const delay = setTimeout(() => {
      if (!dead)
        setStatus((x) =>
          x === 'Opening Desk…'
            ? 'Waiting for Desk in another tab. Close that tab to continue.'
            : x
        );
    }, 1700);
    const interval = setInterval(() => tick(Date.now()), 1000);
    function pagehide() {
      release();
    }
    function pageshow(e: PageTransitionEvent) {
      if (e.persisted) location.reload();
    }
    window.addEventListener('pagehide', pagehide);
    window.addEventListener('pageshow', pageshow);
    return () => {
      if (root) root.inert = false;
      dead = true;
      release();
      clearTimeout(delay);
      clearInterval(interval);
      window.removeEventListener('pagehide', pagehide);
      window.removeEventListener('pageshow', pageshow);
    };
  }, []);
  const { items, session: s, draft } = db;
  const matches = recommend(items, budget);
  const active =
    items.find((i) => i.id === s?.id) ||
    items.find((i) => i.id === chosen && !i.done) ||
    matches[0];
  const duration =
    override ??
    (budget
      ? Math.min(active?.minutes || budget, budget)
      : active?.minutes || 25);
  useEffect(() => timer(undefined), [active?.id, budget]);
  const passed = s ? Math.max(0, now - s.start) : 0,
    limit = s ? s.duration * 60000 : 0;
  const overdue = items.filter(
    (i) => !i.done && i.due && Date.parse(i.due) <= now
  );
  useEffect(() => {
    if (s && limit && passed >= limit && notified.current !== s.start) {
      notified.current = s.start;
      tell('Time’s up. Keep going or pause when ready.');
      if ('Notification' in window && Notification.permission === 'granted')
        try {
          new Notification('Desk · Focus time complete');
        } catch {
          /* in-page alert remains */
        }
    }
    if (breakEnd && now >= breakEnd) {
      rest(0);
      tell('Break complete. Ready to resume?');
    }
  }, [s, limit, passed, breakEnd, now]);
  useEffect(() => {
    url('');
  }, [active?.id]);
  function patch(t: Item, change: Partial<Item>, reversible = false) {
    const d = ref.current;
    write(
      {
        ...d,
        items: d.items.map((i) => (i.id === t.id ? { ...i, ...change } : i))
      },
      reversible
    );
  }
  function add(note = false) {
    if (!draft.trim()) return;
    const t = create(draft.trim(), note),
      href = safeLink(t.title);
    if (href) {
      t.links = [href];
      t.title = new URL(href).hostname;
    }
    write({ ...db, draft: '', items: [t, ...items] }, true);
    switchTab(note ? 'Notes' : 'Tasks');
    if (!s) {
      choose(t.id);
      time(0);
    } else tell('Saved for later.');
  }
  function stop() {
    if (!s) return;
    write(pause(db, Date.now()));
    hide(false);
    choose(s.id);
    tell('Paused. Leave a next step for when you return.');
    nextInput.current?.focus();
  }
  function finish(t: Item) {
    const d = t.id === s?.id ? pause(db, Date.now()) : db;
    write(
      {
        ...d,
        items: d.items.map((i) => (i.id === t.id ? { ...i, done: !i.done } : i))
      },
      true
    );
    choose('');
    hide(false);
    tell(t.done ? 'Restored.' : 'Completed.');
  }
  function start(t: Item) {
    document.querySelector('.desk')?.scrollTo(0, 0);
    const at = Date.now();
    tick(at);
    tell('');
    rest(0);
    choose(t.id);
    hide(true);
    write({ ...db, session: { id: t.id, start: at, duration } });
  }
  function backup() {
    const blob = URL.createObjectURL(
      new Blob([JSON.stringify(pause(db, Date.now()))], {
        type: 'application/json'
      })
    );
    const a = document.createElement('a');
    a.href = blob;
    a.download = 'Desk-backup.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(blob), 1000);
  }
  async function restore(file: File) {
    try {
      if (file.size > 10000000) throw Error();
      const rows = parseBackup(await file.text());
      write({ ...ref.current, items: [...rows, ...ref.current.items] }, true);
      tell('Imported ' + rows.length + ' items.');
      settingsOpen(false);
    } catch {
      tell('Choose a valid Desk backup under 10 MB.');
    }
  }
  const list = items
    .filter((t) =>
      tab === 'Done' ? t.done : !t.done && t.note === (tab === 'Notes')
    )
    .sort((a, b) => Number(b.pin) - Number(a.pin));
  const minutes = [10, 25, 45, 60];
  return (
    <Portal>
      <div
        className={
          'desk ' + theme.palette.mode + (focus ? ' concentrating' : '')
        }
      >
        <Helmet>
          <title>Desk | Toolso.me</title>
          <meta name="robots" content="noindex" />
        </Helmet>
        <header>
          <a href="/">
            <img src="/favicon.png" width="29" height="29" alt="" />
            Toolso.me
          </a>
          <b>Desk</b>
          <span className="desk-spacer" />
          {undo && (
            <button
              onClick={() => {
                write(undo);
                hide(false);
                tell('Undone.');
              }}
            >
              Undo
            </button>
          )}
          {s && (
            <button onClick={() => hide(!focus)}>
              {focus ? 'Show desk' : 'Focus view'}
            </button>
          )}
          <button
            onClick={() => settingsOpen(!settings)}
            aria-expanded={settings}
          >
            Storage
          </button>
        </header>
        <main>
          {settings && (
            <section className="desk-tools">
              <p>
                Saved in this browser only. Clearing site data removes your
                work. Export a backup before switching devices. Import adds
                copies.
              </p>
              <button disabled={!!status} onClick={backup}>
                Export backup
              </button>
              <label>
                Import backup{' '}
                <input
                  type="file"
                  accept=".json"
                  disabled={!!status}
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) void restore(file);
                    e.target.value = '';
                  }}
                />
              </label>
            </section>
          )}
          {status === 'Opening Desk…' ? (
            <Pending kind="form" label="Opening Desk" />
          ) : status ? (
            <p role="status">{status}</p>
          ) : (
            <>
              {warning && <p role="alert">{warning}</p>}
              {message && (
                <div className="desk-alert" role="status">
                  {message}
                  <button aria-label="Dismiss" onClick={() => tell('')}>
                    <Close />
                  </button>
                </div>
              )}
              {!focus && (
                <>
                  <div className="desk-top">
                    <div>
                      <small>
                        {new Date(now).toLocaleDateString(undefined, {
                          weekday: 'long',
                          month: 'long',
                          day: 'numeric'
                        })}
                      </small>
                      <h1>My desk</h1>
                    </div>
                    <button
                      onClick={() => {
                        stop();
                        tell('');
                        rest(breakEnd ? 0 : Date.now() + 300000);
                      }}
                    >
                      <LocalCafeOutlined />
                      {breakEnd
                        ? 'End break · ' + clock(breakEnd - now)
                        : '5 min break'}
                    </button>
                  </div>
                  <form
                    className="desk-capture"
                    onSubmit={(e) => {
                      e.preventDefault();
                      add();
                    }}
                  >
                    <Add />
                    <input
                      aria-label="Quick capture"
                      value={draft}
                      maxLength={450}
                      onChange={(e) => write({ ...db, draft: e.target.value })}
                      placeholder="Add a task, note or link…"
                    />
                    <button
                      type="button"
                      disabled={!draft.trim()}
                      onClick={() => add(true)}
                    >
                      Save note
                    </button>
                    <button className="primary" disabled={!draft.trim()}>
                      Add task
                    </button>
                  </form>
                  {!s && (
                    <div className="desk-options">
                      <b>Time available</b>
                      {[0, ...minutes].map((m) => (
                        <button
                          key={m}
                          aria-pressed={budget === m}
                          onClick={() => {
                            time(m);
                            choose('');
                          }}
                        >
                          {m ? m + 'm' : 'Any'}
                        </button>
                      ))}
                    </div>
                  )}
                  {!!overdue.length && (
                    <div className="desk-alert">
                      {overdue.length} overdue
                      <button
                        disabled={!!s}
                        onClick={() => choose(overdue[0].id)}
                      >
                        Review · {overdue[0].title}
                      </button>
                    </div>
                  )}
                </>
              )}
              <div className="desk-grid">
                <section className="desk-card">
                  {active ? (
                    <div key={active.id}>
                      <div className="desk-line">
                        <small>
                          {active.note
                            ? 'Note'
                            : s
                              ? 'In focus'
                              : chosen
                                ? 'Selected'
                                : budget
                                  ? 'Fits your time'
                                  : active.last
                                    ? 'Continue working'
                                    : 'Up next'}
                        </small>
                        <span className="desk-spacer" />
                        <button
                          aria-label="Pin"
                          aria-pressed={active.pin}
                          onClick={() => patch(active, { pin: !active.pin })}
                        >
                          <PushPinOutlined />
                        </button>
                        <button onClick={() => finish(active)}>
                          <Done />
                          Done
                        </button>
                      </div>
                      <input
                        className="desk-title"
                        aria-label="Title"
                        value={active.title}
                        maxLength={450}
                        onChange={(e) =>
                          patch(active, { title: e.target.value })
                        }
                        onBlur={() => {
                          if (!active.title.trim())
                            patch(active, { title: 'Untitled' });
                        }}
                      />
                      {!active.note && (
                        <>
                          {!s && (
                            <p>
                              {active.elapsed
                                ? clock(active.elapsed) + ' spent · '
                                : ''}
                              {active.minutes
                                ? active.minutes + ' min next step'
                                : 'No estimate'}
                              {active.due ? ' · Due ' + stamp(active.due) : ''}
                            </p>
                          )}
                          <div className="desk-fields">
                            <label>
                              Next step
                              <input
                                ref={nextInput}
                                onFocus={() => choose(active.id)}
                                value={active.next}
                                onChange={(e) =>
                                  patch(active, { next: e.target.value })
                                }
                                placeholder="Where should you pick up?"
                              />
                            </label>
                            <label>
                              Minutes
                              <input
                                type="number"
                                onFocus={() => choose(active.id)}
                                min="1"
                                max="1440"
                                value={active.minutes || ''}
                                placeholder="—"
                                onChange={(e) =>
                                  patch(active, {
                                    minutes: Math.max(
                                      0,
                                      Math.min(
                                        1440,
                                        Math.floor(+e.target.value)
                                      )
                                    )
                                  })
                                }
                              />
                            </label>
                          </div>
                          <div className="desk-timer">
                            {s ? (
                              <>
                                <strong>
                                  {limit && passed > limit ? '+' : ''}
                                  {clock(limit ? limit - passed : passed)}
                                </strong>
                                <button className="primary" onClick={stop}>
                                  <PauseRounded />
                                  Pause
                                </button>
                              </>
                            ) : (
                              <>
                                <AccessTimeRounded />
                                <select
                                  aria-label="Session length"
                                  value={duration}
                                  onChange={(e) => timer(+e.target.value)}
                                >
                                  {[
                                    ...new Set([
                                      0,
                                      ...minutes,
                                      active.minutes,
                                      duration,
                                      budget
                                    ])
                                  ].map((n) => (
                                    <option key={n} value={n}>
                                      {n ? n + ' min' : 'Open timer'}
                                    </option>
                                  ))}
                                </select>
                                <button
                                  className="primary"
                                  onClick={() => start(active)}
                                >
                                  <PlayArrowRounded />
                                  {active.last ? 'Resume' : 'Start focus'}
                                </button>
                              </>
                            )}
                          </div>
                        </>
                      )}
                      <label>
                        {active.note ? 'Note content' : 'Scratchpad'}
                        <textarea
                          aria-label={
                            active.note ? 'Note content' : 'Scratchpad'
                          }
                          rows={active.note ? 7 : 3}
                          placeholder="Write here. Saved as you type."
                          value={active.text}
                          onChange={(e) =>
                            patch(active, { text: e.target.value })
                          }
                        />
                      </label>
                      {active.links.map((l) => (
                        <div className="desk-line" key={l}>
                          <a href={l} target="_blank" rel="noopener noreferrer">
                            {l} <ArrowOutward />
                          </a>
                          <button
                            aria-label="Remove link"
                            onClick={() =>
                              patch(
                                active,
                                { links: active.links.filter((v) => v !== l) },
                                true
                              )
                            }
                          >
                            <Close />
                          </button>
                        </div>
                      ))}
                      <form
                        className="desk-line"
                        onSubmit={(e) => {
                          e.preventDefault();
                          const l = safeLink(link);
                          if (!l)
                            return tell('Enter a full http or https link.');
                          patch(active, {
                            links: [...new Set([...active.links, l])]
                          });
                          url('');
                        }}
                      >
                        <input
                          aria-label="Reference link"
                          placeholder="https://…"
                          value={link}
                          onChange={(e) => url(e.target.value)}
                        />
                        <button disabled={!link}>Add link</button>
                      </form>
                      {!focus && (
                        <div className="desk-bottom">
                          {active.note ? (
                            <button
                              onClick={() => {
                                patch(active, { note: false }, true);
                                switchTab('Tasks');
                              }}
                            >
                              Turn into task
                            </button>
                          ) : (
                            <label>
                              Due date
                              <input
                                type="datetime-local"
                                onFocus={() => choose(active.id)}
                                value={active.due}
                                onChange={(e) =>
                                  patch(active, { due: e.target.value })
                                }
                              />
                            </label>
                          )}
                          <button
                            onClick={() => {
                              write(
                                {
                                  ...db,
                                  items: items.filter(
                                    (i) => i.id !== active.id
                                  ),
                                  session: s?.id === active.id ? undefined : s
                                },
                                true
                              );
                              choose('');
                              tell('Removed.');
                            }}
                          >
                            Remove
                          </button>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="desk-empty">
                      <div className="desk-sun">
                        <i />
                        <i />
                        <i />
                      </div>
                      <h2>
                        {budget
                          ? 'No estimated steps fit yet'
                          : 'What’s on your mind?'}
                      </h2>
                      <p>
                        {budget
                          ? 'Choose a task manually or add a shorter next step.'
                          : 'Capture a task above, add the links you need and start a focus session.'}
                      </p>
                      {budget ? (
                        <button onClick={() => time(0)}>Show everything</button>
                      ) : (
                        <button
                          onClick={() => {
                            const t = create('Plan my next study session');
                            t.minutes = 10;
                            t.next =
                              'Choose one topic and list three questions';
                            write({ ...db, items: [t, ...items] }, true);
                            choose(t.id);
                            switchTab('Tasks');
                          }}
                        >
                          Try a sample task
                        </button>
                      )}
                    </div>
                  )}
                </section>
                {!focus && (
                  <aside>
                    <div className="desk-tabs">
                      {['Tasks', 'Notes', 'Done'].map((t) => (
                        <button
                          key={t}
                          aria-pressed={tab === t}
                          onClick={() => switchTab(t)}
                        >
                          {t}
                        </button>
                      ))}
                    </div>
                    {!list.length && (
                      <p>
                        {tab === 'Notes'
                          ? 'Save a thought above and pin it here.'
                          : tab === 'Tasks'
                            ? 'Your upcoming tasks will appear here.'
                            : 'Finished items will appear here.'}
                      </p>
                    )}
                    {list.map((t) => (
                      <div
                        className={
                          'desk-row ' + (t === active ? 'selected' : '')
                        }
                        key={t.id}
                      >
                        <button
                          disabled={!!s && !t.done}
                          onClick={() => (t.done ? finish(t) : choose(t.id))}
                        >
                          <b>
                            {t.pin ? '★ ' : ''}
                            {t.title}
                          </b>
                          <span>
                            {t.done
                              ? 'Restore'
                              : t.note
                                ? t.text.slice(0, 80) || 'Note'
                                : [
                                    t.minutes ? t.minutes + ' min' : '',
                                    t.next,
                                    t.due ? stamp(t.due) : ''
                                  ]
                                    .filter(Boolean)
                                    .join(' · ') || 'Add next step'}
                          </span>
                        </button>
                      </div>
                    ))}
                    {s && <p>Pause to switch tasks.</p>}
                  </aside>
                )}
              </div>
              <footer>
                Saved on this device · Timers run until paused · Due dates
                appear here while Desk is open
              </footer>
            </>
          )}
        </main>
      </div>
    </Portal>
  );
}
