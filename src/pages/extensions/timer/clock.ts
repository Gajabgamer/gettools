import { deadline, elapsed, type Clock } from '../todo/model';
export { deadline, elapsed };
export type Mode = Clock['mode'];
export type Session = Clock & {
  id: string;
  rev: number;
  owner: string;
  finished: boolean;
  ended?: number;
};
export type Command =
  | { type: 'start'; mode: Mode; seconds: number }
  | { type: 'reset' | 'pause' | 'resume' | 'extend' | 'transfer' };
export type Snapshot = {
  timer: Session;
  now: number;
  pushKey?: string;
  push?: boolean;
  pushFailed?: boolean;
};
export type Preferences = {
  tone: 'Chime' | 'Bell' | 'Soft beep' | 'System default' | 'Silent';
  volume: number;
  alerts: boolean;
  floating?: boolean;
  focus: number;
  rest: number;
  custom: number;
  mode: Mode;
};
export const defaults: Preferences = {
  tone: 'Chime',
  volume: 55,
  alerts: false,
  focus: 1500,
  rest: 300,
  custom: 600,
  mode: 'focus'
};
export function blank(rev = 0): Session {
  return {
    mode: 'focus',
    id: '',
    rev,
    owner: '',
    started: null,
    elapsed: 0,
    duration: 0,
    finished: false,
    target: null
  };
}
export function settle(s: Session, now: number): Session {
  const end = deadline(s);
  if (!end || now < end) return s;
  return {
    ...s,
    rev: s.rev + 1,
    elapsed: s.duration,
    started: null,
    finished: true,
    ended: end
  };
}
export function apply(
  s: Session,
  c: Command,
  now: number,
  owner: string
): Session {
  const rev = s.rev + 1;
  if (c.type === 'reset') return blank(rev);
  if (c.type === 'start') {
    if (
      !['focus', 'break', 'custom', 'stopwatch'].includes(c.mode) ||
      !Number.isInteger(c.seconds) ||
      c.seconds > 86400 ||
      c.seconds < 1
    )
      throw Error('Invalid timer duration');
    return {
      ...blank(rev),
      id: crypto.randomUUID(),
      owner,
      mode: c.mode,
      started: now,
      duration: c.mode === 'stopwatch' ? 0 : c.seconds * 1000
    };
  }
  if (!s.id || s.finished || settle(s, now) !== s) throw Error('Session ended');
  if (c.type === 'pause' && s.started !== null)
    return { ...s, rev, elapsed: elapsed(s, now), started: null };
  if (c.type === 'resume' && s.started === null)
    return { ...s, rev, started: now };
  if (c.type === 'extend' && s.mode === 'custom' && s.duration <= 86340000)
    return { ...s, rev, duration: s.duration + 60000 };
  if (c.type === 'transfer' && s.duration) return { ...s, rev, owner };
  throw Error('Invalid timer action');
}
export function title(mode: Mode) {
  return mode === 'break'
    ? 'Break over'
    : mode === 'focus'
      ? 'Focus complete'
      : 'Time’s up';
}
export function display(ms: number, down = false) {
  const seconds = Math.max(
    0,
    down ? Math.ceil(ms / 1000) : Math.floor(ms / 1000)
  );
  return [
    ...(seconds >= 3600 ? [Math.floor(seconds / 3600)] : []),
    Math.floor(seconds / 60) % 60,
    seconds % 60
  ]
    .map((n) => String(n).padStart(2, '0'))
    .join(':');
}
