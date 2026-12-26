import { describe, expect, it } from 'vitest';
import { apply, blank, display, settle, deadline, elapsed } from './clock';
import {
  timerAction,
  finishTimer,
  nextTimer
} from '../../../../worker/timer.mjs';
const owner = '00000000-0000-4000-8000-000000000001';
const begin = { type: 'start', mode: 'custom', seconds: 10 } as const;
describe('Standalone timer', () => {
  it('handles pause, resume, extend and late wake without drifting', () => {
    const a = apply(blank(), begin, 1000, owner);
    const b = apply(a, { type: 'pause' }, 4400, owner);
    expect(elapsed(b, 99000)).toBe(3400);
    const c = apply(b, { type: 'resume' }, 8100, owner);
    expect(deadline(c)).toBe(14700);
    const d = apply(c, { type: 'extend' }, 8800, owner);
    expect(deadline(d)).toBe(74700);
    const done = settle(d, 91000);
    expect(done.ended).toBe(74700);
    expect(settle(done, 92000)).toBe(done);
    expect(() => apply(done, { type: 'resume' }, 93000, owner)).toThrow();
    expect(display(19, true)).toBe('00:01');
  });
  it('times open-ended sessions independently', () => {
    const s = apply(blank(), { ...begin, mode: 'stopwatch' }, 1000, owner);
    expect(deadline(s)).toBeNull();
    expect(display(elapsed(s, 3602000))).toBe('01:00:01');
    expect(() => apply(s, { type: 'extend' }, 1500, owner)).toThrow();
  });
  it('requires a current revision and cancels a pending completion on reset', async () => {
    const map = new Map();
    const kv = {
      get: map.get.bind(map),
      put: map.set.bind(map),
      delete: map.delete.bind(map)
    };
    const send = (rev: number, type: string, now: number) =>
      timerAction(
        kv,
        { action: 'command', rev, command: { ...begin, type }, owner },
        now,
        's',
        false,
        {}
      );
    send(0, 'start', 1000);
    expect(nextTimer(kv)).toBe(11000);
    expect(send(0, 'pause', 2000)).toEqual({ error: 409 });
    send(1, 'pause', 3000);
    expect(nextTimer(kv)).toBe(Infinity);
    send(2, 'resume', 4000);
    expect(nextTimer(kv)).toBe(12000);
    send(3, 'reset', 5000);
    await finishTimer(kv, {}, 12000);
    expect(nextTimer(kv)).toBe(Infinity);
    expect(send(2, 'resume', 12000)).toEqual({ error: 409 });
  });
  it('refuses arbitrary push destinations', () => {
    const kv = new Map();
    const result = timerAction(
      kv,
      {
        owner,
        action: 'subscribe',
        subscription: {
          endpoint: 'https://example.org/test',
          keys: { auth: 'a'.repeat(22), p256dh: 'a'.repeat(87) }
        }
      },
      1000,
      's',
      false,
      { TIMER_VAPID_PRIVATE_KEY: 'test', TIMER_VAPID_PUBLIC_KEY: 'test' }
    );
    expect(result).toEqual({ error: 400 });
  });
});
