import { withActivity } from '../../../components/experience/activity';
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState
} from 'react';
import {
  blank,
  defaults,
  display,
  elapsed,
  deadline,
  title,
  type Mode,
  type Command,
  type Preferences
} from './clock';
import { demoPreferences, webPort, type View, type Port } from './client';
import { unlock, customTone } from './tones';
import './timer.css';

const paths = {
  share:
    'M21 5a3 3 0 1 1-6 0 3 3 0 1 1 6 0ZM9 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0ZM21 19a3 3 0 1 1-6 0 3 3 0 1 1 6 0ZM8.6 10.5l6.8-4m-6.8 7 6.8 4',
  bell: 'M18 8a6 6 0 1 0-12 0c0 6-3 6-3 9h18c0-3-3-3-3-9M10 21q2 2 4 0',
  off: 'M3 3l18 18M9 3a6 6 0 0 1 9 5l1 5M6 7c0 7-3 7-3 10h14M10 21q2 2 4 0',
  tune: 'M3 6h7m4 0h7M3 18h11m4 0h3M3 12h2m4 0h12M10 4v4m-5 2v4m9 2v4',
  close: 'M6 6l12 12M18 6 6 18',
  play: 'M7 4l12 8-12 8Z',
  pause: 'M8 5v14M16 5v14',
  reset: 'M3 11a9 9 0 1 1 3 8M3 5v6h6',
  edit: 'M4 16 16 4a3 3 0 0 1 4 4L8 20l-5 1zM14 6l4 4',
  add: 'M4 12h16M12 4v16',
  flag: 'M5 21V4c5-4 9 4 15 0v10c-6 4-10-4-15 0',
  cloud: 'M6 18a5 5 0 1 1 .4-10 6 6 0 0 1 11.5 2A4 4 0 1 1 18 18Z',
  speaker: 'M3 9h4l5-4v14l-5-4H3zM16 9q3 3 0 6m3-9q6 6 0 12',
  clock: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l3 2',
  check: 'M4 13l5 5L20 6'
};
function Glyph({ name }: { name: keyof typeof paths }) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      stroke="currentColor"
      strokeWidth={name === 'pause' ? 4 : 1.8}
      fill={name === 'play' ? 'currentColor' : 'none'}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={paths[name]} />
    </svg>
  );
}
const modes = [
  ['focus', 'Focus'],
  ['custom', 'Countdown'],
  ['stopwatch', 'Stopwatch']
] as const;
const tones: Preferences['tone'][] = [
  'Chime',
  'Bell',
  'Soft beep',
  'System default',
  'Silent'
];
const duration = (prefs: Preferences, mode: Mode) =>
  mode === 'stopwatch' ? 1 : prefs[mode === 'break' ? 'rest' : mode];
const lapText = (ms: number) =>
  display(ms) + '.' + String(Math.floor(ms / 10) % 100).padStart(2, '0');
type Props = {
  extension?: Port;
  account?: string;
  demo?: boolean;
  active?: boolean;
};
export default function Timer({
  extension,
  account,
  demo = false,
  active = true
}: Props) {
  const port = useMemo(
    () => extension || webPort(account, demo),
    [account, demo, extension]
  );
  const [data, set] = useState<View>({
    timer: blank(),
    prefs: demo ? demoPreferences : defaults,
    owner: '',
    shared: false,
    now: Date.now()
  });
  const [error, warn] = useState(''),
    [busy, lock] = useState(false),
    [panel, show] = useState<'settings' | 'alerts' | 'time' | null>(null);
  const [offer, setOffer] = useState(false),
    [tested, test] = useState(false),
    [connection, setConnection] = useState(false);
  const [pending, confirm] = useState<Mode | 'reset' | null>(null);
  const [tick, refresh] = useState(Date.now()),
    skew = useRef(0),
    reading = useRef(false),
    generation = useRef(0);
  const [laps, record] = useState<number[]>([]);
  const [feedback, answer] = useState<'yes' | 'no' | null>(null);
  const { timer: s, prefs: p } = data;
  const mode = s.id ? s.mode : p.mode,
    running = s.started !== null,
    stopwatch = mode === 'stopwatch',
    ready = !s.id;
  const now = tick + skew.current;
  const ms = ready ? 0 : elapsed(s, now);
  const total = ready ? duration(p, mode) * 1000 : s.duration;
  const value = stopwatch ? display(ms) : display(total - ms, true);
  const ended = s.finished || (!stopwatch && running && ms >= total);
  const task = useCallback(
    async (command?: Command, rev?: number) => {
      if (reading.current && !command) return;
      const job = ++generation.current;
      reading.current = true;
      if (command) lock(true);
      try {
        const next = await port.read(command, rev);
        if (generation.current !== job) return;
        skew.current = next.now - Date.now();
        refresh(Date.now());
        set(next);
        if (command) warn('');
        else
          warn((message) =>
            message === 'Desk unavailable. Check your connection.' ||
            message === 'Failed to fetch'
              ? ''
              : message
          );
      } catch (e) {
        if (generation.current === job) warn((e as Error).message);
      } finally {
        if (generation.current === job) {
          reading.current = false;
          lock(false);
        }
      }
    },
    [port]
  );
  useEffect(() => {
    void task();
    const read = () => {
      if (!document.hidden) void task();
    };
    const storage = (e: StorageEvent) => {
      if (e.key?.startsWith('desk.timer.')) read();
    };
    window.addEventListener('focus', read);
    window.addEventListener('storage', storage);
    document.addEventListener('visibilitychange', read);
    const poll = window.setInterval(
      () => {
        if (active && (account || extension)) read();
      },
      account || data.shared ? 5000 : 2000
    );
    const invalidate = () => {
      generation.current++;
      reading.current = false;
    };
    return () => {
      clearInterval(poll);
      invalidate();
      window.removeEventListener('focus', read);
      window.removeEventListener('storage', storage);
      document.removeEventListener('visibilitychange', read);
    };
  }, [task, extension, active, account, data.shared]);
  useEffect(() => {
    if (!running) return;
    const end = deadline(s);
    const id = window.setInterval(
      () => refresh(Date.now()),
      stopwatch ? 80 : 240
    );
    const finish = end
      ? window.setTimeout(
          () => void task(),
          Math.max(20, end - Date.now() - skew.current + 20)
        )
      : undefined;
    return () => {
      clearInterval(id);
      clearTimeout(finish);
    };
  }, [s, task, stopwatch, running]);
  useEffect(() => {
    if (demo || !s.id || s.mode !== 'stopwatch') {
      record([]);
      return;
    }
    try {
      const last = JSON.parse(
        localStorage.getItem('desk.timer.laps') || 'null'
      );
      record(last?.id === s.id && Array.isArray(last.times) ? last.times : []);
    } catch {
      record([]);
    }
  }, [s.id, s.mode, demo]);
  function lap() {
    const times = [elapsed(s, Date.now() + skew.current), ...laps];
    record(times);
    if (!demo)
      try {
        localStorage.setItem(
          'desk.timer.laps',
          JSON.stringify({ id: s.id, times })
        );
      } catch {
        warn('Laps are available until you close this view.');
      }
  }
  useEffect(() => {
    if (!active) show(null);
  }, [active]);
  async function attempt(fn: () => Promise<void>) {
    warn('');
    try {
      await fn();
    } catch (e) {
      warn((e as Error).message || 'Try again.');
    }
  }
  async function save(patch: Partial<Preferences>) {
    const prefs = { ...p, ...patch };
    set({ ...data, prefs, alertError: '' });
    await port.save(prefs);
  }
  const act = useCallback(
    (command: Command) => {
      if (
        (command.type === 'start' || command.type === 'resume') &&
        !extension &&
        !demo &&
        customTone(p)
      )
        void unlock().catch(() => {});
      void task(command, s.rev);
    },
    [demo, extension, p, s.rev, task]
  );
  function change(next: Mode | 'reset', approved = false) {
    if (s.id && !ended && !approved) {
      confirm(next);
      return;
    }
    confirm(null);
    if (next !== 'reset') void attempt(() => save({ mode: next }));
    if (s.id) act({ type: 'reset' });
    setOffer(false);
  }
  async function permission() {
    const ok = await port.enable();
    await save({ alerts: ok });
    if (!ok)
      throw Error(
        'Notifications blocked. Check browser or system permissions.'
      );
    setOffer(false);
  }
  useEffect(() => {
    if (!active || extension || demo || !data.owner) return;
    const key = 'desk.note.focus',
      source = sessionStorage.getItem(key);
    if (!source) return;
    sessionStorage.removeItem(key);
    const info = JSON.parse(source);
    if (
      info.account !== (account || 'this-device') ||
      Date.now() - info.at > 15000
    )
      return;
    if (!ready) {
      warn('Finish your current timer before starting a new focus session.');
      return;
    }
    act({ type: 'start', mode: 'focus', seconds: duration(p, 'focus') });
  }, [active, data.owner, account, extension, demo, ready, act, p]);
  function begin() {
    const next = ended
      ? mode === 'focus'
        ? 'break'
        : mode === 'break'
          ? 'focus'
          : mode
      : mode;
    if (!demo && !stopwatch && !p.alerts && !p.floating && ready)
      setOffer(true);
    act({ type: 'start', mode: next, seconds: duration(p, next) });
  }
  function settings(which: typeof panel) {
    show(which);
    warn('');
    test(false);
    answer(null);
  }
  const muted =
    p.tone === 'Silent' || (p.volume === 0 && p.tone !== 'System default');
  const progress = stopwatch ? (ms % 60000) / 60000 : 1 - ms / total;
  const state = ended
    ? title(mode)
    : running
      ? mode === 'break'
        ? 'Break'
        : stopwatch
          ? 'Elapsed'
          : mode === 'focus'
            ? 'Focusing'
            : 'Remaining'
      : ready
        ? mode === 'focus'
          ? 'Focus session'
          : stopwatch
            ? 'Elapsed'
            : 'Countdown'
        : 'Paused';
  const startText = ended
    ? mode === 'focus'
      ? 'Start break'
      : mode === 'break'
        ? 'Start focus'
        : 'Repeat'
    : running
      ? 'Pause'
      : ready
        ? 'Start'
        : 'Resume';
  function icon(name: keyof typeof paths, label: string, action: () => void) {
    return (
      <button
        type="button"
        title={label}
        aria-label={label}
        onClick={action}
        className="tm-icon"
      >
        <Glyph name={name} />
      </button>
    );
  }
  return (
    <div className="tm" data-popup={!!extension} data-ready={ready}>
      <header className="tm-head">
        {extension ? (
          <>
            <img src="icons/icon-48.png" width="27" height="27" alt="" />
            <b>
              Tool<span>so.me</span>
            </b>
            <strong>Timer</strong>
          </>
        ) : (
          <span className="tm-label">
            {demo ? 'Preview' : data.shared ? 'Synced timer' : 'Timer'}
          </span>
        )}
        <div className="tm-actions">
          {panel ? (
            icon('close', 'Close settings', () => settings(null))
          ) : (
            <>
              {!demo &&
                icon(
                  p.alerts || p.floating ? 'bell' : 'off',
                  p.alerts || p.floating ? 'Alerts on' : 'Alerts off',
                  () => settings('alerts')
                )}
              {icon('tune', 'Timer settings', () => settings('settings'))}
            </>
          )}
        </div>
      </header>
      {panel ? (
        <div className="tm-panel">
          <h3>
            {panel === 'alerts'
              ? 'Alerts and sound'
              : panel === 'time'
                ? 'Set duration'
                : 'Timer settings'}
          </h3>
          {panel !== 'alerts' && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const f = new FormData(e.currentTarget);
                const patch = {
                  focus: Number(f.get('focus')) * 60,
                  rest: Number(f.get('rest')) * 60,
                  custom:
                    Number(f.get('minutes')) * 60 + Number(f.get('seconds'))
                };
                if (!patch.custom) {
                  warn('Set at least one second.');
                  return;
                }
                void attempt(async () => {
                  await save(patch);
                  settings(null);
                });
              }}
            >
              <label>
                Focus · minutes
                <input
                  type="number"
                  name="focus"
                  min="1"
                  max="180"
                  required
                  defaultValue={p.focus / 60}
                />
              </label>
              <label>
                Break · minutes
                <input
                  type="number"
                  name="rest"
                  min="1"
                  max="60"
                  required
                  defaultValue={p.rest / 60}
                />
              </label>
              <div className="tm-field">
                Countdown
                <span>
                  <input
                    aria-label="Countdown minutes"
                    name="minutes"
                    type="number"
                    min="0"
                    max="1439"
                    required
                    defaultValue={Math.floor(p.custom / 60)}
                  />
                  :
                  <input
                    aria-label="Countdown seconds"
                    name="seconds"
                    type="number"
                    min="0"
                    max="59"
                    required
                    defaultValue={p.custom % 60}
                  />
                </span>
              </div>
              {!ready && <small>Changes apply to the next timer.</small>}
              <button className="tm-primary" type="submit">
                Save
              </button>
            </form>
          )}
          {panel === 'alerts' && (
            <>
              <button
                className="tm-field"
                onClick={withActivity(() =>
                  attempt(async () => {
                    if (p.floating) {
                      await save({ floating: false, alerts: false });
                      return;
                    }
                    if (!p.alerts) return permission();
                    if (data.push) await port.push?.('', false);
                    await save({ alerts: false });
                    await task();
                  })
                )}
              >
                <span>
                  {p.floating
                    ? 'Floating banner'
                    : p.alerts
                      ? 'System notifications'
                      : 'Enable alerts'}
                </span>
                <span className="tm-switch" data-on={p.alerts || p.floating}>
                  {p.alerts || p.floating ? 'On' : 'Off'}
                </span>
              </button>
              {extension && (
                <button
                  className="tm-secondary"
                  onClick={withActivity(() =>
                    attempt(async () => {
                      if (p.floating) {
                        const ok = await port.enable();
                        if (!ok) throw Error('System notifications blocked.');
                        await save({ floating: false, alerts: true });
                      } else await save({ floating: true, alerts: false });
                    })
                  )}
                >
                  {p.floating
                    ? 'Use system notifications'
                    : 'Use floating banner'}
                </button>
              )}
              <div className="tm-tones">
                {tones.map((t) => (
                  <button
                    key={t}
                    aria-pressed={p.tone === t}
                    onClick={() => {
                      test(false);
                      void attempt(() => save({ tone: t }));
                    }}
                  >
                    {t}
                    {p.tone === t && <Glyph name="check" />}
                  </button>
                ))}
              </div>
              {p.tone !== 'Silent' && p.tone !== 'System default' && (
                <label>
                  Volume
                  <input
                    type="range"
                    min="0"
                    max="100"
                    value={p.volume}
                    onChange={(e) =>
                      void attempt(() =>
                        save({ volume: Number(e.target.value) })
                      )
                    }
                  />
                  {p.volume}%
                </label>
              )}
              <div className="tm-choices">
                {!muted && p.tone !== 'System default' && (
                  <button
                    onClick={withActivity(() =>
                      attempt(async () => {
                        await port.test(true);
                      })
                    )}
                  >
                    <Glyph name="speaker" />
                    Preview
                  </button>
                )}
                <button
                  className="tm-primary"
                  onClick={withActivity(() =>
                    attempt(async () => {
                      answer(null);
                      if (!extension && customTone(p))
                        void unlock().catch(() => {});
                      if (!p.alerts && !p.floating) await permission();
                      const issue = await port.test(false);
                      if (issue) throw Error(issue);
                      test(true);
                    })
                  )}
                >
                  Test alert
                </button>
              </div>
              {tested && (
                <div className="tm-feedback" role="status">
                  {feedback === 'yes' ? (
                    'Alert confirmed on this device.'
                  ) : feedback === 'no' ? (
                    extension && !p.floating ? (
                      'Try the floating banner above if system notifications are hidden.'
                    ) : (
                      'Check browser permissions, system notifications, Focus mode and volume.'
                    )
                  ) : (
                    <>
                      Did you see the{' '}
                      {p.floating ? 'floating banner' : 'system notification'}
                      {muted || (p.floating && p.tone === 'System default')
                        ? ''
                        : ' and hear the tone'}
                      ?
                      <div className="tm-choices">
                        <button onClick={() => answer('yes')}>Yes</button>
                        <button onClick={() => answer('no')}>No</button>
                      </div>
                    </>
                  )}
                </div>
              )}
              {data.pushKey && port.push && (
                <>
                  <small>
                    Background alerts use the network and send this browser’s
                    push subscription to Desk. System sound settings apply.
                  </small>
                  <button
                    className="tm-secondary"
                    onClick={withActivity(() =>
                      attempt(async () => {
                        if (!p.alerts && !data.push) await permission();
                        await port.push!(data.pushKey!, !data.push);
                        await task();
                      })
                    )}
                  >
                    {data.push
                      ? 'Disable background alerts'
                      : 'Enable background alerts'}
                  </button>
                </>
              )}
              {!extension && !data.push && (
                <small>
                  Keep Desk open for alerts. Your device can delay or silence
                  them.
                </small>
              )}
            </>
          )}
          {panel === 'settings' && !demo && (
            <>
              <button
                className="tm-secondary"
                onClick={() => settings('alerts')}
              >
                <Glyph name="bell" />
                Alerts and sound
              </button>
              {port.connect && (
                <button
                  className="tm-secondary"
                  onClick={withActivity(() =>
                    attempt(async () => {
                      await port.connect!(data.shared);
                      setConnection(!data.shared);
                      await task();
                    })
                  )}
                >
                  <Glyph name="cloud" />
                  {data.shared ? 'Disconnect Desk' : 'Connect to Desk'}
                </button>
              )}
              {extension && (
                <button
                  className="tm-secondary"
                  onClick={() =>
                    window.open(
                      'https://toolso.me/extensions/timer#share',
                      '_blank',
                      'noopener,noreferrer'
                    )
                  }
                >
                  <Glyph name="share" /> Share Timer extension
                </button>
              )}
              {connection && !data.shared && (
                <small>Approve Timer in the Desk tab.</small>
              )}
            </>
          )}
        </div>
      ) : (
        <>
          <div className="tm-modes">
            {modes.map(([id, label]) => (
              <button
                key={id}
                aria-pressed={
                  mode === id || (mode === 'break' && id === 'focus')
                }
                onClick={() => {
                  if (mode !== id) change(id);
                }}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="tm-dial">
            <svg viewBox="0 0 240 240" aria-hidden="true">
              <circle
                cx="120"
                cy="120"
                r="112"
                stroke="var(--tm-line)"
                strokeWidth="10"
              />
              <circle
                cx="120"
                cy="120"
                r="112"
                pathLength="1"
                stroke="var(--tm-orange)"
                strokeDasharray={progress + ' 1'}
                strokeLinecap="round"
                strokeWidth="10"
                transform="rotate(-90 120 120)"
              />
              {Array.from({ length: 60 }, (_, i) => (
                <path
                  key={i}
                  d={'M120 20v' + (i % 5 ? 3 : 7)}
                  stroke="currentColor"
                  strokeWidth={i % 5 ? 1 : 2.5}
                  strokeLinecap="round"
                  opacity={i % 5 ? 0.36 : 0.95}
                  transform={'rotate(' + i * 6 + ' 120 120)'}
                />
              ))}
            </svg>
            <span className="tm-phase">{state}</span>
            <output role="timer" data-long={value.length > 5}>
              {value}
            </output>
            {ready && !stopwatch ? (
              <button className="tm-adjust" onClick={() => settings('time')}>
                <Glyph name="edit" />
                Adjust
              </button>
            ) : (
              <span className="tm-sub">
                {stopwatch
                  ? '.' + String(Math.floor(ms / 10) % 100).padStart(2, '0')
                  : ended
                    ? mode === 'focus'
                      ? display(p.rest * 1000) + ' break next'
                      : 'Finished'
                    : mode === 'custom'
                      ? 'Countdown'
                      : mode === 'break'
                        ? 'Recovery'
                        : 'Pomodoro'}
              </span>
            )}
          </div>
          {ready && mode === 'custom' && (
            <div className="tm-choices">
              {[5, 10, 15, 30].map((n) => (
                <button
                  key={n}
                  aria-pressed={p.custom === n * 60}
                  onClick={withActivity(() =>
                    attempt(() => save({ custom: n * 60 }))
                  )}
                >
                  {n}m
                </button>
              ))}
            </div>
          )}
          {pending ? (
            <div className="tm-confirm">
              <strong>
                {pending === 'reset'
                  ? 'Reset this timer?'
                  : 'End the current session?'}
              </strong>
              <div className="tm-choices">
                <button onClick={() => confirm(null)}>Cancel</button>
                <button
                  className="tm-primary"
                  onClick={() => change(pending, true)}
                >
                  {pending === 'reset' ? 'Reset' : 'Switch'}
                </button>
              </div>
            </div>
          ) : (
            <div className="tm-controls">
              {!ready && icon('reset', 'Reset timer', () => change('reset'))}
              <button
                className="tm-primary"
                disabled={busy || !data.owner}
                aria-busy={busy}
                data-gt-busy={busy ? '' : undefined}
                onClick={() =>
                  running && !ended
                    ? act({ type: 'pause' })
                    : !ready && !ended
                      ? act({ type: 'resume' })
                      : begin()
                }
              >
                <Glyph name={running && !ended ? 'pause' : 'play'} />
                {startText}
              </button>
              {!ready &&
                !ended &&
                mode === 'custom' &&
                icon('add', 'Add one minute', () => act({ type: 'extend' }))}
              {running &&
                stopwatch &&
                laps.length < 100 &&
                icon('flag', 'Record lap', lap)}
            </div>
          )}
          {offer && !ended && !p.alerts && !p.floating && (
            <div className="tm-offer">
              <button onClick={withActivity(() => attempt(permission))}>
                <Glyph name="bell" />
                Enable alerts
              </button>
              {icon('close', 'Dismiss', () => setOffer(false))}
            </div>
          )}
          {data.shared &&
            !ready &&
            !ended &&
            !stopwatch &&
            s.owner !== data.owner && (
              <button
                className="tm-secondary"
                onClick={() => act({ type: 'transfer' })}
              >
                Move alerts here
              </button>
            )}
          {laps.length > 0 && stopwatch && (
            <ol className="tm-laps">
              {laps.map((v, i) => (
                <li key={laps.length - i}>
                  <span>Lap {laps.length - i}</span>
                  <span>+{lapText(v - (laps[i + 1] || 0))}</span>
                  {lapText(v)}
                </li>
              ))}
            </ol>
          )}
        </>
      )}
      {(error || data.error || data.alertError) && (
        <div className="tm-error" role="alert">
          {error || data.error || data.alertError}
        </div>
      )}
    </div>
  );
}
