import {
  apply,
  blank,
  defaults,
  settle,
  title,
  type Preferences,
  type Snapshot,
  type Command
} from './clock';
import { play, customTone } from './tones';
export type View = Snapshot & {
  owner: string;
  shared: boolean;
  prefs: Preferences;
  alertError?: string;
  error?: string;
};
export type Port = {
  read: (command?: Command, rev?: number) => Promise<View>;
  save: (prefs: Preferences) => Promise<void>;
  enable: () => Promise<boolean>;
  test: (preview: boolean) => Promise<string | undefined>;
  connect?: (remove: boolean) => Promise<void>;
  push?: (key: string, enabled: boolean) => Promise<void>;
};
const key = 'desk.timer.v1.';
function get<T>(name: string, fallback: T): T {
  const text = localStorage.getItem(key + name);
  return text ? JSON.parse(text) : fallback;
}
function put(name: string, obj: unknown) {
  localStorage.setItem(key + name, JSON.stringify(obj));
}
async function registration() {
  const reg = await navigator.serviceWorker?.getRegistration(
    location.pathname === '/extensions/desk' ? '/extensions/desk' : '/desk/app'
  );
  return reg?.active ? reg : undefined;
}
async function notify(
  p: Preferences,
  text: string,
  tag: string,
  skipBanner = false
) {
  window.dispatchEvent(new CustomEvent('desk-timer-banner', { detail: text }));
  const issues: string[] = [];
  const cue = skipBanner
    ? Promise.resolve()
    : play(p).catch(() =>
        issues.push('Audio blocked. Preview your tone to enable playback.')
      );
  if (p.alerts && !skipBanner) {
    try {
      if (
        typeof Notification === 'undefined' ||
        Notification.permission !== 'granted'
      )
        throw Error();
      const opts = {
        body:
          tag === 'test'
            ? 'Check the banner and sound.'
            : 'Open Timer to continue.',
        icon: '/images/desk/app-192.png',
        silent: p.tone !== 'System default',
        tag: 'timer-' + (tag === 'test' ? crypto.randomUUID() : tag),
        requireInteraction: tag !== 'test',
        data: { timer: true }
      };
      const sw = await registration();
      if (sw) await sw.showNotification(text, opts);
      else new Notification(text, opts);
    } catch {
      issues.push(
        'Notifications unavailable. Check permissions and system settings.'
      );
    }
  }
  await cue;
  return issues.join(' ');
}
export const demoPreferences: Preferences = {
  ...defaults,
  mode: 'custom',
  custom: 10
};
export function webPort(account?: string, demo = false): Port {
  let sample = blank(),
    options = { ...demoPreferences };
  const prefs = () => (demo ? options : { ...defaults, ...get('prefs', {}) });
  let owner = '';
  const device = () => {
    if (!owner) {
      owner = get('owner', '') || crypto.randomUUID();
      put('owner', owner);
    }
    return owner;
  };
  async function request(
    action: string,
    extra: object = {}
  ): Promise<Snapshot> {
    const r = await fetch('/api/timer', {
      method: 'POST',
      headers: { 'X-Desk': '1', 'Content-Type': 'application/json' },
      cache: 'no-store',
      redirect: 'error',
      body: JSON.stringify({ account, owner: device(), action, ...extra }),
      signal: AbortSignal.timeout(9000)
    });
    if (!r.ok)
      throw Error(
        r.status === 409
          ? 'Changed on another device. Check the latest time.'
          : r.status === 401
            ? 'Sign in to Desk again.'
            : 'Desk unavailable. Check your connection.'
      );
    return r.json();
  }
  const lock = <T>(fn: () => Promise<T>) =>
    navigator.locks ? navigator.locks.request(key + 'state', fn) : fn();
  const shared = !!account;
  return {
    async read(command, rev) {
      if (demo) {
        const now = Date.now();
        sample = settle(sample, now);
        if (command) sample = apply(sample, command, now, 'demo');
        return {
          timer: sample,
          owner: 'demo',
          now,
          shared: false,
          prefs: options
        };
      }
      const info = account
        ? await request(command ? 'command' : 'pull', { command, rev })
        : await lock(async () => {
            const now = Date.now();
            const old = get('session', blank());
            let timer = settle(old, now);
            if (command) {
              if (timer.rev !== rev) throw Error('Timer changed. Try again.');
              timer = apply(timer, command, now, device());
            }
            if (timer !== old) put('session', timer);
            return { timer, now } as Snapshot;
          });
      const { timer } = info,
        p = prefs();
      if (timer.finished && timer.owner === device()) {
        const tag = 'done.' + (account ? 'cloud' : 'local');
        const alert = await lock(async () => {
          if (get(tag, '') === timer.id) return false;
          put(tag, timer.id);
          return !!timer.ended && info.now - timer.ended < 120000;
        });
        if (alert)
          put(
            'issue',
            await notify(
              p,
              title(timer.mode),
              timer.id,
              info.push && !info.pushFailed
            )
          );
      }
      return {
        ...info,
        prefs: p,
        owner: device(),
        shared,
        alertError: get('issue', '')
      };
    },
    async save(value) {
      if (demo) options = value;
      else {
        put('prefs', value);
        put('issue', '');
      }
    },
    async enable() {
      return (
        typeof Notification !== 'undefined' &&
        (await Notification.requestPermission()) === 'granted'
      );
    },
    async test(preview) {
      const p = prefs();
      if (preview && customTone(p)) {
        await play(p);
        return;
      }
      if (preview && p.tone === 'Silent') return;
      const result = await notify(p, 'Timer test', 'test');
      if (!demo) put('issue', result);
      return result;
    },
    async push(key, enabled) {
      if (!enabled) {
        await request('unsubscribe');
        return;
      }
      const sw = await registration();
      if (!sw || !sw.pushManager)
        throw Error('Open the installed Desk app to enable background alerts.');
      const subscription = await sw.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: key
      });
      await request('subscribe', { subscription: subscription.toJSON() });
    }
  };
}
