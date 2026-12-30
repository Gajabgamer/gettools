import { withActivity } from '../../components/experience/activity';
import React, { useRef, useState, useMemo, useEffect } from 'react';
import {
  TimerOutlined,
  CloseRounded,
  PauseRounded,
  PlayArrowRounded,
  StopRounded,
  RemoveRounded,
  NotificationsOutlined,
  NotificationsActiveOutlined,
  OpenInFullRounded,
  DragIndicatorRounded
} from '@mui/icons-material';
import { webPort, View } from './timer/client';
import { display, elapsed, Command, deadline } from './timer/clock';
import { unlock } from './timer/tones';
export type FocusRequest = { label: string; board: string; start: boolean };
type Association = { label: string; board: string; id: string };
type History = Omit<Association, 'label'> & { end: number; minutes: number };
function stored<T>(key: string, defaultValue: T): T {
  try {
    return JSON.parse(localStorage.getItem(key) || 'null') ?? defaultValue;
  } catch {
    return defaultValue;
  }
}
export function focusHistory(account: string) {
  return stored<History[]>('bw.duration.' + account, []);
}
export function BoardFocus({
  account,
  board,
  request,
  consume,
  record
}: {
  account: string;
  board: string;
  request?: FocusRequest;
  consume: () => void;
  record: () => void;
}) {
  const port = useMemo(
    () => webPort(account === 'this-device' ? undefined : account, false),
    [account]
  );
  const key = 'bw.focus.' + account;
  const [state, show] = useState<'off' | 'mini' | 'open'>('off'),
    [view, set] = useState<View>(),
    [error, warn] = useState(''),
    [other, ask] = useState<FocusRequest>(),
    [source, link] = useState<Association>(),
    [pos, move] = useState<{ left: number; top: number }>(),
    [tick, refresh] = useState(Date.now()),
    [busy, lock] = useState(false);
  const skew = useRef(0),
    flight = useRef(false),
    queued = useRef<{
      command: Command;
      origin?: FocusRequest;
      rev?: number;
    }>(),
    started = useRef<FocusRequest>(),
    mounted = useRef(true);
  const s = view?.timer;
  useEffect(() => {
    const reset = () => move(undefined);
    window.addEventListener('resize', reset);
    return () => window.removeEventListener('resize', reset);
  }, []);
  const [minutes, customize] = useState(0);
  async function read(
    command?: Command,
    origin?: FocusRequest,
    rev = view?.timer.rev
  ) {
    if (flight.current) {
      if (command) {
        queued.current = { command, origin, rev };
        lock(true);
      }
      return;
    }
    flight.current = true;
    if (command) lock(true);
    try {
      const v = await port.read(command, rev);
      if (!mounted.current) return;
      skew.current = v.now - Date.now();
      set(v);
      refresh(Date.now());
      warn(v.alertError || '');
      const t = v.timer;
      let assoc = stored<Association | null>(key, null);
      if (command?.type === 'start' && origin) {
        assoc = { id: t.id, label: origin.label, board: origin.board };
        localStorage.setItem(
          key,
          JSON.stringify({ id: t.id, board: origin.board })
        );
        sessionStorage.setItem(
          key,
          JSON.stringify({ id: t.id, label: origin.label })
        );
      }
      if (!t.id || assoc?.id !== t.id) assoc = null;
      if (assoc) {
        const label = JSON.parse(sessionStorage.getItem(key) || 'null');
        assoc.label = label?.id === assoc.id ? label.label : 'Focus';
      }
      link(assoc || undefined);
      if (t.id && !t.finished) show((old) => (old === 'off' ? 'mini' : old));
      if (assoc && t.finished && t.ended && t.mode === 'focus') {
        const past = focusHistory(account);
        if (!past.some((i) => i.id === t.id)) {
          localStorage.setItem(
            'bw.duration.' + account,
            JSON.stringify(
              [
                {
                  id: assoc.id,
                  board: assoc.board,
                  end: t.ended,
                  minutes: Math.round(t.duration / 60000)
                },
                ...past
              ].slice(0, 365)
            )
          );
          record();
          show('open');
        }
      }
    } catch (e) {
      warn((e as Error).message);
    } finally {
      flight.current = false;
      const next = queued.current;
      queued.current = undefined;
      if (next && mounted.current)
        void read(next.command, next.origin, next.rev);
      else lock(false);
    }
  }
  useEffect(() => {
    mounted.current = true;
    void read();
    const check = () => {
      if (!document.hidden) void read();
    };
    const id = setInterval(check, account === 'this-device' ? 2200 : 6000);
    window.addEventListener('focus', check);
    window.addEventListener('storage', check);
    return () => {
      mounted.current = false;
      clearInterval(id);
      window.removeEventListener('focus', check);
      window.removeEventListener('storage', check);
    };
  }, [port]);
  useEffect(() => {
    if (!s || s.started === null) return;
    const id = setInterval(() => refresh(Date.now()), 400);
    const end = deadline(s);
    const timeout = end
      ? setTimeout(
          () => void read(),
          Math.max(25, end - Date.now() - skew.current + 30)
        )
      : undefined;
    return () => {
      clearInterval(id);
      clearTimeout(timeout);
    };
  }, [s]);
  function start(target: FocusRequest) {
    void unlock().catch(() => {});
    ask(undefined);
    void read(
      {
        type: 'start',
        mode: 'focus',
        seconds: minutes ? minutes * 60 : view!.prefs.focus
      },
      target
    );
  }
  useEffect(() => {
    if (!request || started.current === request) return;
    show('open');
    if (!view) {
      if (!flight.current) void read();
      return;
    }
    if (flight.current) return;
    started.current = request;
    consume();
    if (request.start) {
      if (s?.id && !s.finished) {
        if (source?.label !== request.label || source.board !== request.board)
          ask(request);
      } else start(request);
    } else ask(undefined);
  }, [request, view, busy]);
  if (state === 'off') return null;
  const running = s?.started != null,
    active = !!s?.id && !s.finished;
  const elapsedTime = s ? elapsed(s, tick + skew.current) : 0;
  const time = display(
    active
      ? s.mode === 'stopwatch'
        ? elapsedTime
        : s.duration - elapsedTime
      : s?.finished
        ? 0
        : (minutes ? minutes * 60 : view?.prefs.focus ?? 1500) * 1000,
    s?.mode !== 'stopwatch'
  );
  const title =
    source?.label ||
    (s?.id
      ? s.mode === 'break'
        ? 'Break'
        : s.mode === 'focus'
          ? 'Focus'
          : 'Timer'
      : 'Focus');
  const target = request || {
    label: title,
    board: source?.board || board,
    start: true
  };
  async function alerts() {
    try {
      const on = !view!.prefs.alerts;
      if (on && !(await port.enable()))
        throw Error('Notifications are blocked in this browser.');
      await port.save({ ...view!.prefs, alerts: on });
      await read();
    } catch (e) {
      warn((e as Error).message);
    }
  }
  if (state === 'mini')
    return (
      <button
        className="bp-mini"
        aria-label="Expand focus timer"
        onClick={() => show('open')}
      >
        <TimerOutlined />
        {s?.finished ? 'Done' : time}
        <OpenInFullRounded />
      </button>
    );
  return (
    <div
      className="bp-focus"
      style={pos ? { ...pos, right: 'auto', bottom: 'auto' } : {}}
      role="region"
      aria-label="Board timer"
    >
      <header
        onPointerDown={(e) => {
          if ((e.target as Element).closest('button')) return;
          const bar = e.currentTarget,
            rect = bar.parentElement!.getBoundingClientRect(),
            dx = e.clientX - rect.left,
            dy = e.clientY - rect.top;
          bar.setPointerCapture(e.pointerId);
          bar.onpointermove = (ev) =>
            move({
              left: Math.max(
                0,
                Math.min(innerWidth - rect.width, ev.clientX - dx)
              ),
              top: Math.max(
                0,
                Math.min(innerHeight - rect.height, ev.clientY - dy)
              )
            });
          bar.onlostpointercapture = () => {
            bar.onpointermove = null;
          };
        }}
      >
        <DragIndicatorRounded />
        <b>{title}</b>
        <button aria-label="Minimize timer" onClick={() => show('mini')}>
          <RemoveRounded />
        </button>
        <button
          aria-label="Close timer"
          onClick={() => show(active ? 'mini' : 'off')}
        >
          <CloseRounded />
        </button>
      </header>
      <div className="bp-clock">
        <strong>{time}</strong>
        <button
          aria-label={
            running ? 'Pause focus' : active ? 'Resume focus' : 'Start focus'
          }
          disabled={!view || busy}
          className="bp-orange"
          onClick={() => {
            if (!active) start(target);
            else {
              void unlock().catch(() => {});
              void read({ type: running ? 'pause' : 'resume' });
            }
          }}
        >
          {running ? <PauseRounded /> : <PlayArrowRounded />}
        </button>
        <button
          aria-label="Stop focus"
          disabled={!s?.id || busy}
          onClick={() => {
            ask(undefined);
            void read({ type: 'reset' });
          }}
        >
          <StopRounded />
        </button>
        <button
          aria-label="Timer notifications"
          aria-pressed={view?.prefs.alerts}
          disabled={!view || busy}
          onClick={withActivity(alerts)}
        >
          {view?.prefs.alerts ? (
            <NotificationsActiveOutlined />
          ) : (
            <NotificationsOutlined />
          )}
        </button>
      </div>
      {!active && (
        <div className="bp-presets">
          {Array.from(
            new Set([Math.round((view?.prefs.focus || 1500) / 60), 15, 25, 45])
          )
            .filter((x) => x > 0)
            .map((m) => (
              <button
                key={m}
                aria-pressed={
                  m ===
                  (minutes || Math.round((view?.prefs.focus || 1500) / 60))
                }
                onClick={() => customize(m)}
              >
                {m} min
              </button>
            ))}
        </div>
      )}
      {s?.finished && <small role="status">Session complete</small>}
      {other && active && (
        <div className="bp-switch">
          Switch to {other.label}?{' '}
          <button onClick={() => start(other)}>Switch</button>
          <button onClick={() => ask(undefined)}>Keep current</button>
        </div>
      )}
      {error && <small role="alert">{error}</small>}
    </div>
  );
}
