import { withActivity } from '../../components/experience/activity';
import { DeskSidebar } from './DeskSidebar';
import { useMediaQuery } from '@mui/material';
import { Navigation } from './DeskJourney';
import { requestedBoard } from './boardLocation';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  startAuthentication,
  startRegistration
} from '@simplewebauthn/browser';
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  Stack,
  TextField
} from '@mui/material';
import {
  CheckRounded,
  CloudDoneOutlined,
  DeleteOutlineRounded,
  DevicesRounded,
  DownloadRounded,
  KeyRounded,
  PushPinOutlined,
  PushPinRounded,
  RestoreFromTrashRounded,
  SyncRounded
} from '@mui/icons-material';
import './desk-notes.css';
import './note-trash.css';
import { MoreHorizRounded } from '@mui/icons-material';
import NoteWorkspace, { SharedBoard } from './NoteWorkspace';
import {
  standalone,
  invitation,
  publicView,
  deviceRoute
} from './boardLocation';
import type { Design } from './noteCanvas';
import * as files from './noteFiles';
import * as paper from './noteTools';
function defaultPaper() {
  try {
    const { font, size } = JSON.parse(
      localStorage.getItem('sticky.style') || '{}'
    );
    return {
      font: ['clean', 'hand', 'serif', 'mono'].includes(font) ? font : 'clean',
      size: ['small', 'regular', 'large'].includes(size) ? size : 'regular'
    };
  } catch {
    return { font: 'clean', size: 'regular' };
  }
}
import Timer from './timer/Timer';
import TaskBoard, { Icon } from './todo/TaskBoard';
import { createPortal } from 'react-dom';
import { deviceId, deviceRequest } from './mobile/device';
import { CloudOffOutlined, LogoutRounded } from '@mui/icons-material';
import {
  Change,
  Task,
  Feed as TaskFeed,
  fields as taskFields,
  mergeFeed,
  exportTasks
} from './todo/model';
export const DeskMenu = React.createContext<HTMLElement | null>(null);
function DeskTools({ children }: { children: React.ReactNode }) {
  const menu = React.useContext(DeskMenu);
  return menu ? createPortal(children, menu) : <>{children}</>;
}
const todoId = 'dncfopkafgdjhifbnmabcnkhdcgmcalb';

export type Note = paper.NoteStyle & {
  design?: Design;
  title?: string;
  id: string;
  text: string;
  pinned: boolean;
  tone: number;
  deleted: boolean;
  link: null | { kind: string; origin: string };
  rev: number;
  updated: number;
};
type Device = {
  id: string;
  current: boolean;
  extension: boolean;
  product?: string;
  last: number;
};
type Session = { account: string; devices: Device[] };
type Feed = { full: boolean; cursor: number; notes: Note[] };
const extId = 'nbmaahjadljjfedhbpgjkonehinpgppj';
const colors = paper.noteTones.map((tone) => tone.name);
const label = (account: string) => 'Desk ' + account.slice(0, 6);
const scope = (note: Note) =>
  note.link
    ? note.link.kind + ' · ' + new URL(note.link.origin).host
    : 'Quick note';
const protectedPage = document.documentElement.dataset.privateDesk === 'yes';

class Failure extends Error {
  constructor(public status: number) {
    super(
      (
        {
          401: 'Sign in again to continue.',
          409: 'This note changed on another device. Review the latest version before saving.',
          422: 'Your Desk holds up to 300 notes. Empty some trash to add more.',
          507: 'Could not save on this device. Check browser storage and available space.',
          429: 'Too many requests. Try again in a minute.'
        } as Record<number, string>
      )[status] || 'Could not reach Desk. Check your connection and try again.'
    );
  }
}
async function request<T>(
  action: string,
  fields: object = {},
  endpoint = '/api/notes'
): Promise<T> {
  if ('account' in fields && fields.account === deviceId) {
    let result;
    try {
      result = await deviceRequest(endpoint, { action, ...fields });
    } catch {
      throw new Failure(507);
    }
    if (result.error) throw new Failure(result.error);
    return result as T;
  }
  const res = await fetch(endpoint, {
    method: 'POST',
    credentials: 'same-origin',
    cache: 'no-store',
    redirect: 'error',
    headers: { 'X-Desk': '1', 'Content-Type': 'application/json' },
    body: JSON.stringify({ action, ...fields }),
    signal: AbortSignal.timeout(15000)
  });
  if (!res.ok) {
    if (endpoint === '/api/tasks') {
      if (res.status === 409)
        throw Error(
          (await res.json()).reason === 'timer'
            ? 'Another timer is active. Stop it first.'
            : 'Task changed on another device. Review the latest version and try again.'
        );
      if (res.status === 422)
        throw Error('Desk holds up to 300 tasks. Empty trash to add more.');
    }
    throw new Failure(res.status);
  }
  return res.json();
}

async function bridge(payload: object, id = extId) {
  const runtime = (
    window as Window & {
      chrome?: {
        runtime?: {
          sendMessage: (
            id: string,
            p: object
          ) => Promise<{ challenge?: string; ok?: boolean }>;
        };
      };
    }
  ).chrome?.runtime;
  const result = await runtime?.sendMessage(id, payload);
  if (!result?.ok) throw Error('Connection expired');
  return result;
}

type LinkReply = {
  intent?: { owner: string; id?: string; board?: string };
  ids?: string[];
  ok?: boolean;
  file?: Awaited<ReturnType<typeof files.localTransfer>>;
  snapshot?: { install: string; files: Record<string, string[]> };
  version?: string;
  retry?: boolean;
  error?: string;
  unchanged?: boolean;
  disabled?: boolean;
};
async function contactBoard(action: string, data: object = {}) {
  const chrome = (
    window as Window & {
      chrome?: {
        runtime?: {
          sendMessage: (id: string, data: object) => Promise<LinkReply>;
        };
      };
    }
  ).chrome;
  return chrome?.runtime
    ?.sendMessage(extId, { type: 'localBoard', action, ...data })
    .catch(() => undefined);
}
import { Pending, ErrorBoundary } from '../../components/experience/Feedback';
export default function DeskNotes({ app = false }: { app?: boolean }) {
  useEffect(() => {
    if (!standalone) return;
    // Fragment links can open in the current tab without a document navigation.
    const navigate = () => location.reload();
    window.addEventListener('hashchange', navigate);
    return () => window.removeEventListener('hashchange', navigate);
  }, []);
  const scopeParam = new URLSearchParams(location.search).get('space');
  const syncOnly =
    (!!requestedBoard && !deviceRoute) ||
    location.hash === '#sync' ||
    scopeParam === 'sync';
  const [local, setLocal] = useState(
    () =>
      app &&
      !syncOnly &&
      (!navigator.onLine || deviceRoute || scopeParam === 'device')
  );
  const [needConnection, explain] = useState(false);
  useEffect(() => {
    if (standalone) return;
    const check = (e: MouseEvent) => {
      const link = (e.target as Element)?.closest<HTMLAnchorElement>('a[href]');
      if (
        !navigator.onLine &&
        link &&
        link.origin === location.origin &&
        /^\/boards?(?:\/|$)/.test(link.pathname)
      ) {
        e.preventDefault();
        explain(true);
      }
    };
    window.addEventListener('click', check, true);
    return () => window.removeEventListener('click', check, true);
  }, []);
  const [offline, setOffline] = useState(!navigator.onLine);

  const [reload, refresh] = useState(0);
  useEffect(() => {
    if (!app) return;
    function check() {
      setOffline(!navigator.onLine);
      if (navigator.onLine) refresh((n) => n + 1);
    }
    window.addEventListener('online', check);
    window.addEventListener('offline', check);
    return () => {
      window.removeEventListener('online', check);
      window.removeEventListener('offline', check);
    };
  }, [app]);
  const mode = () =>
    standalone
      ? 'notes'
      : ['#timer', '#connect-timer'].includes(location.hash)
        ? 'timer'
        : ['#tasks', '#connect-todo'].includes(location.hash)
          ? 'tasks'
          : location.hash === '#boards'
            ? 'boards'
            : location.hash === '#trash'
              ? 'trash'
              : location.hash === '#notes' || location.hash === '#connect'
                ? 'notes'
                : location.hash === '#today' || !location.hash
                  ? 'today'
                  : 'notes';
  const [tab, setMode] = useState(mode);
  const gallery = tab === 'boards';
  useEffect(() => {
    if (!app || !gallery) return;
    const previous = document.title;
    document.title = 'Boards · Toolso.me Desk';
    return () => {
      document.title = previous;
    };
  }, [app, gallery]);
  const todo = tab === 'tasks',
    timing = tab === 'timer';
  const [pairTimer, setPairTimer] = useState(
    location.hash === '#connect-timer'
  );
  const [paired, markPaired] = useState(false);
  const [syncTimer, setSyncTimer] = useState(false);
  const [banner, setBanner] = useState('');
  useEffect(() => {
    let timeout: number;
    const announce = (event: Event) => {
      clearTimeout(timeout);
      setBanner((event as CustomEvent<string>).detail);
      timeout = window.setTimeout(() => setBanner(''), 15000);
    };
    window.addEventListener('desk-timer-banner', announce);
    return () => {
      clearTimeout(timeout);
      window.removeEventListener('desk-timer-banner', announce);
    };
  }, []);
  useEffect(() => {
    const change = () => {
      if (mode() === 'timer' && sessionStorage.getItem('desk.note.focus'))
        setSyncTimer(true);
      setMode(mode());
      setPairTimer(location.hash === '#connect-timer');
      requestAnimationFrame(
        () => document.querySelector('.dn')?.scrollIntoView({ block: 'start' })
      );
    };
    window.addEventListener('hashchange', change);
    const openTimer = (event: MessageEvent) => {
      if (event.data?.type === 'open-timer') location.hash = 'timer';
    };
    navigator.serviceWorker?.addEventListener('message', openTimer);
    return () => {
      window.removeEventListener('hashchange', change);
      navigator.serviceWorker?.removeEventListener('message', openTimer);
    };
  }, []);
  const [session, setSession] = useState<Session | null>(null);
  const [checking, checkSession] = useState(protectedPage);
  const [busy, setBusy] = useState(protectedPage);
  const [error, setError] = useState('');
  const [create, setCreate] = useState(false);
  useEffect(() => {
    if (!protectedPage || publicView) return;
    let live = true;
    if (app && !navigator.onLine) {
      checkSession(false);
      setBusy(false);
      setLocal(!syncOnly);
    } else
      request<Session>('session')
        .then((s) => {
          if (live) {
            setSession(s);
            setError('');
          }
        })
        .catch((e) => {
          if (!live) return;
          if (e.status === 401) setSession(null);
          if (app && !reload && !invitation && !syncOnly) setLocal(true);
          if (e.status !== 401)
            setError(
              'Desk is unavailable. Check your connection and try again.'
            );
        })
        .finally(() => {
          if (live) {
            checkSession(false);
            setBusy(false);
          }
        });
    const clear = () => {
      setSession(null);
      setBusy(false);
    };
    const restore = (e: PageTransitionEvent) => {
      if (e.persisted) window.location.reload();
    };
    window.addEventListener('pagehide', clear);
    window.addEventListener('pageshow', restore);
    return () => {
      live = false;
      window.removeEventListener('pagehide', clear);
      window.removeEventListener('pageshow', restore);
    };
  }, [app, reload]);
  async function login(register: boolean) {
    setCreate(false);
    setBusy(true);
    setError('');
    try {
      if (!window.PublicKeyCredential) throw Error('Passkeys unavailable');
      const { options } = await request<{
        options: Parameters<typeof startRegistration>[0]['optionsJSON'];
      }>('begin', { create: register });
      const credential = register
        ? await startRegistration({ optionsJSON: options })
        : await startAuthentication({ optionsJSON: options });
      await request('finish', { credential });
      setSession(await request<Session>('session'));
    } catch (e) {
      setError(
        e instanceof Failure && e.status !== 401
          ? e.message
          : !window.PublicKeyCredential
            ? 'Use a browser with passkey support.'
            : 'Sign-in did not finish. Try your saved passkey or create a new Desk if this is your first visit.'
      );
    } finally {
      setBusy(false);
    }
  }
  useEffect(() => {
    if (!app || !protectedPage || invitation || publicView) return;
    let alive = true,
      inFlight = false;
    async function listen() {
      if (document.hidden || inFlight) return;
      inFlight = true;
      const reply = await contactBoard('hello');
      inFlight = false;
      if (!alive || !reply?.intent) return;
      const { owner, id, board } = reply.intent;
      if (owner !== 'device' && owner !== session?.account) {
        setError('Sign in to the same Desk account to open that board.');
        return;
      }
      sessionStorage.setItem(
        'board.destination',
        JSON.stringify({
          account: owner === 'device' ? deviceId : owner,
          id,
          board,
          at: Date.now()
        })
      );
      setLocal(owner === 'device');
      if (!standalone) location.hash = 'notes';
      window.dispatchEvent(new Event('desk-board-open'));
    }
    if (busy) return;
    void listen();
    const t = setInterval(listen, 1200);
    document.addEventListener('visibilitychange', listen);
    return () => {
      alive = false;
      clearInterval(t);
      document.removeEventListener('visibilitychange', listen);
    };
  }, [app, session?.account, busy]);
  const onDevice = app && local && !invitation;
  useEffect(() => {
    if (!standalone || !onDevice) return;
    // A passkey may have been approved in another tab during Share.
    const checkAccount = () => {
      if (!document.hidden && navigator.onLine) refresh((n) => n + 1);
    };
    document.addEventListener('visibilitychange', checkAccount);
    return () => document.removeEventListener('visibilitychange', checkAccount);
  }, [onDevice]);
  const current = onDevice ? { account: deviceId, devices: [] } : session;
  const synced = !!session && (app ? !onDevice : syncTimer);
  async function approveTimer() {
    if (!session) return;
    setBusy(true);
    setError('');
    try {
      const id = 'aajanfncjccimdmljdkdnciicmiplpda';
      const { challenge } = await bridge({ type: 'challenge' }, id);
      const { code } = await request<{ code: string }>(
        'connect',
        { account: session.account, challenge },
        '/api/timer'
      );
      await bridge({ type: 'authorize', code }, id);
      history.replaceState(history.state, '', location.pathname + '#timer');
      setPairTimer(false);
      markPaired(true);
      setSyncTimer(true);
    } catch {
      setError(
        'Connection expired. Open Timer and choose Connect to Desk again.'
      );
    } finally {
      setBusy(false);
    }
  }
  const wideDesk = useMediaQuery('(min-width:801px)');
  if (publicView) return <SharedBoard api={request} code={publicView} />;
  return (
    <section
      id={tab}
      className="dn"
      aria-label={
        timing
          ? 'Timer'
          : todo
            ? 'My tasks'
            : tab === 'today'
              ? 'Today'
              : gallery
                ? 'Boards'
                : tab === 'trash'
                  ? 'Trash'
                  : 'My notes'
      }
    >
      {(gallery || needConnection) && offline && (
        <Alert
          severity="info"
          onClose={gallery ? undefined : () => explain(false)}
        >
          Reconnect to open Boards. Your device notes are available here.
        </Alert>
      )}
      {banner &&
        createPortal(
          <div role="alert" className="tm-banner">
            <img
              width="36"
              height="36"
              alt=""
              src="/images/extensions/icons/timer.svg"
            />
            <a href="#timer" onClick={() => setBanner('')}>
              <span>Desk Timer</span>
              {banner}
            </a>
            <button
              aria-label="Dismiss timer banner"
              onClick={() => setBanner('')}
            >
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                aria-hidden="true"
              >
                <path d="M6 6l12 12M18 6 6 18" />
              </svg>
            </button>
          </div>,
          document.body
        )}
      {!standalone &&
        (app && wideDesk ? (
          <DeskSidebar
            key={current?.account || 'signed-out'}
            api={request}
            local={onDevice}
            tab={tab}
            account={current?.account}
          >
            <Navigation tab={tab} local={onDevice} />
          </DeskSidebar>
        ) : (
          <Navigation tab={tab} local={onDevice} />
        ))}
      {wideDesk &&
        app &&
        !standalone &&
        ['tasks', 'timer', 'trash'].includes(tab) && (
          <h2 className="dj-page-title">
            {todo ? 'To-Do' : timing ? 'Timer' : 'Trash'}
          </h2>
        )}
      {app && !standalone && (
        <>
          <footer className="desk-status">
            <button
              onClick={() => {
                setLocal(!onDevice);
                if (onDevice && navigator.onLine) refresh((n) => n + 1);
              }}
              aria-label={
                onDevice ? 'Switch to synced Desk' : 'Switch to this device'
              }
            >
              <Icon name={onDevice ? 'device' : 'cloud'} />
              <span>{onDevice ? 'On this device' : 'Synced Desk'}</span>
              <Icon name="down" />
            </button>
            {onDevice && session && !offline && !timing ? (
              <CopyToDesk
                key={session.account + todo}
                account={session.account}
                todo={todo}
                expired={() => setSession(null)}
              />
            ) : onDevice && offline ? (
              <Stack
                direction="row"
                alignItems="center"
                gap={0.75}
                color="text.secondary"
                fontSize={13}
              >
                <CloudOffOutlined fontSize="small" />
                Offline
              </Stack>
            ) : onDevice && session ? (
              <span>Local timer</span>
            ) : onDevice ? (
              <button
                aria-label="Sign in to sync"
                onClick={() => {
                  setLocal(false);
                  refresh((n) => n + 1);
                }}
              >
                <Icon name="cloud" /> <span>Sync</span>
              </button>
            ) : session ? (
              <span>{label(session.account)}</span>
            ) : null}
          </footer>
          {offline && !onDevice && (
            <Alert severity="info">
              Synced Desk needs a connection. Switch to this device to work
              offline.
            </Alert>
          )}
        </>
      )}
      {!standalone && (
        <div
          className="tm-frame"
          hidden={!timing || pairTimer || (app && !current)}
        >
          <Timer
            key={synced ? session?.account : 'local'}
            account={synced ? session?.account : undefined}
            active={timing}
          />
          {timing && !app && session && (
            <Stack alignItems="center" mt={2}>
              <Button
                size="small"
                onClick={() => setSyncTimer(!syncTimer)}
                startIcon={<Icon name={synced ? 'device' : 'cloud'} />}
              >
                {synced ? 'Use local timer' : 'Open synced timer'}
              </Button>
              {paired && (
                <small role="status">
                  Timer connected. You can close this tab.
                </small>
              )}
            </Stack>
          )}
        </div>
      )}
      {timing && pairTimer && session ? (
        <Stack spacing={1} alignItems="flex-start">
          <h2>Connect Timer?</h2>
          <p>
            Allow the Timer extension to control your shared timer. Notes, tasks
            and local sessions stay separate.
          </p>
          <Button
            variant="contained"
            disabled={busy}
            onClick={withActivity(approveTimer)}
          >
            Allow Timer
          </Button>
          {error && <Alert severity="warning">{error}</Alert>}
        </Stack>
      ) : timing && current ? null : checking && !current && app ? (
        <Pending
          kind={standalone ? 'board' : todo ? 'list' : 'form'}
          label="Opening workspace"
        />
      ) : current ? (
        <Library
          key={current.account + todo}
          tab={tab}
          todo={todo}
          syncedAccount={session?.account}
          session={current}
          update={setSession}
        />
      ) : (
        <>
          {standalone && (
            <a href="/board" className="bw-return">
              Toolso.me Board
            </a>
          )}
          {standalone && !busy && (
            <div className="dj-heading">
              <Button href="/boards#device">Device boards</Button>
              <Button onClick={() => refresh((n) => n + 1)}>Retry</Button>
            </div>
          )}
          <div className="dn-welcome" aria-busy={checking}>
            <div>
              <h2>
                {invitation
                  ? 'Join a shared board'
                  : standalone || gallery
                    ? 'Open synced boards'
                    : timing
                      ? pairTimer
                        ? 'Connect Timer'
                        : 'Sync Timer'
                      : todo
                        ? 'My tasks'
                        : 'My notes'}
              </h2>
              <p>
                Use your passkey to sync{' '}
                {standalone || gallery
                  ? 'boards'
                  : timing
                    ? 'a timer'
                    : todo
                      ? 'tasks'
                      : 'notes'}{' '}
                across devices.
              </p>
            </div>
            {protectedPage ? (
              <Stack direction="row" gap={1} flexWrap="wrap">
                <Button
                  disabled={busy}
                  variant="contained"
                  startIcon={<KeyRounded />}
                  onClick={withActivity(() => login(false))}
                >
                  Sign in
                </Button>
                <Button
                  disabled={busy}
                  variant="outlined"
                  onClick={() => setCreate(true)}
                >
                  Create a Desk
                </Button>
              </Stack>
            ) : (
              <Button
                variant="outlined"
                onClick={() => window.location.reload()}
              >
                Open private Desk
              </Button>
            )}
          </div>
          {error && <Alert severity="warning">{error}</Alert>}
          <Dialog open={create} onClose={() => setCreate(false)}>
            <DialogTitle>Create your Desk</DialogTitle>
            <DialogContent>
              <p>
                Save a passkey in a password manager you can use on your other
                devices. You’ll need this passkey to get back in. There’s no
                email reset.
              </p>
              <p>
                Toolso.me stores synced timers, notes and tasks on Cloudflare.
                Your extension data stays local until you choose what to sync.
              </p>
              <a href="/privacy" target="_blank" rel="noreferrer">
                How we handle notes and tasks
              </a>
            </DialogContent>
            <DialogActions>
              <Button onClick={() => setCreate(false)}>Cancel</Button>
              <Button
                variant="contained"
                onClick={withActivity(() => login(true))}
              >
                Create passkey
              </Button>
            </DialogActions>
          </Dialog>
        </>
      )}
      {onDevice && !standalone && (
        <DeskTools>
          <small>Device notes stay here after sign-out.</small>
        </DeskTools>
      )}
    </section>
  );
}

function Library({
  tab,
  syncedAccount,
  todo,
  session,
  update
}: {
  tab: string;
  syncedAccount?: string;
  todo: boolean;
  session: Session;
  update: (s: Session | null) => void;
}) {
  const { account } = session;
  const local = account === deviceId;
  const [notes, setNotes] = useState<Note[]>([]);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('Connecting…');
  const [error, setError] = useState('');
  const filterKey = 'desk.search.' + account;
  const [query, search] = useState(() =>
    standalone ? '' : sessionStorage.getItem(filterKey) || ''
  );
  const [view, setView] = useState(() =>
    tab === 'trash'
      ? 'Trash'
      : standalone
        ? 'All'
        : sessionStorage.getItem(filterKey + '.mode') || 'All'
  );
  useEffect(() => {
    if (!standalone) {
      setView(
        tab === 'trash'
          ? 'Trash'
          : sessionStorage.getItem(filterKey + '.mode') || 'All'
      );
      search(tab === 'notes' ? sessionStorage.getItem(filterKey) || '' : '');
    }
  }, [tab, filterKey]);
  useEffect(() => {
    if (!standalone && tab === 'notes' && view !== 'Trash') {
      sessionStorage.setItem(filterKey, query);
      sessionStorage.setItem(filterKey + '.mode', view);
    }
  }, [query, view]);
  const [devices, showDevices] = useState(false);
  const [draft, edit] = useState<Note | null>(null);
  const [fileHost, attachHost] = useState<HTMLDivElement | null>(null);
  const [fileCount, setFileCount] = useState(0);
  const noteId = draft?.id,
    saved = !!draft?.rev;
  useEffect(() => {
    setFileCount(0);
    if (!fileHost || !noteId) return;
    return files.mount(fileHost, {
      id: noteId,
      owner: account,
      drop: fileHost.parentElement || fileHost,
      count: setFileCount,
      draft: !saved,
      design: original.current?.design,
      remote:
        local || !saved
          ? undefined
          : (action, data) =>
              request(
                action,
                { ...data, id: noteId, account },
                '/api/notes/files'
              )
    });
  }, [fileHost, noteId, saved, account, local]);
  useEffect(() => {
    if (!fileHost) return;
    const update = (e: Event) => {
      const { text, links } = (e as CustomEvent).detail;
      edit((prev) =>
        prev ? { ...prev, text, design: { ...prev.design, links } } : prev
      );
    };
    fileHost.addEventListener('note-links', update);
    return () => fileHost.removeEventListener('note-links', update);
  }, [fileHost]);
  useEffect(() => {
    fileHost?.dispatchEvent(
      new CustomEvent('note-design', { detail: draft?.design || {} })
    );
  }, [fileHost, draft?.design]);
  useEffect(() => {
    if (todo) return;
    const check = () => {
      for (const n of notes)
        if (!n.deleted && n.design?.remind && n.design.remind <= Date.now()) {
          const interval =
            n.design.repeat === 'daily'
              ? 86400000
              : n.design.repeat === 'weekly'
                ? 604800000
                : 0;
          const tick = interval
            ? Math.floor((Date.now() - n.design.remind) / interval)
            : 0;
          const key = 'desk-alert:' + account + ':' + n.id;
          const tag = String(n.design.remind + interval * tick);
          if (localStorage.getItem(key) === tag) continue;
          localStorage.setItem(key, tag);
          setError('Reminder · ' + paper.name(n));
          if (
            typeof Notification !== 'undefined' &&
            Notification.permission === 'granted'
          )
            void navigator.serviceWorker
              ?.getRegistration()
              .then((reg) =>
                reg
                  ? reg.showNotification('Sticky Notes', {
                      body: paper.name(n),
                      tag: n.id,
                      silent: !n.design?.sound
                    })
                  : void new Notification('Sticky Notes', {
                      body: paper.name(n),
                      silent: !n.design?.sound
                    })
              )
              .catch(() => {});
        }
    };
    check();
    const t = setInterval(check, 10000);
    return () => clearInterval(t);
  }, [notes, account, todo]);
  function cancelDraft() {
    if (draft && !draft.rev) {
      if (fileCount && !confirm('Discard this draft and its files?')) return;
      void files.clearNote(account, draft.id);
    }
    edit(null);
    setError('');
  }
  const [conflict, setConflict] = useState(false);
  const [linking, link] = useState(
    !local && location.hash === (todo ? '#connect-todo' : '#connect')
  );
  const [linked, connected] = useState(false);
  const cursor = useRef<number>();
  const seq = useRef(0);
  const invalidate = useCallback(() => ++seq.current, []);
  const run = useCallback(
    async (fn: () => Promise<void>) => {
      setBusy(true);
      setError('');
      try {
        await fn();
      } catch (e) {
        if (e instanceof Failure && e.status === 401) {
          update(null);
          return;
        }
        setError(
          e instanceof Failure
            ? e.message
            : 'Connection interrupted. Try again.'
        );
      } finally {
        setBusy(false);
      }
    },
    [update]
  );
  const pull = useCallback(async () => {
    const turn = invalidate();
    try {
      const result = await request<Feed>('pull', {
        account,
        cursor: cursor.current
      });
      if (turn !== seq.current) return;
      cursor.current = result.cursor;
      if (result.full && !document.querySelector('[data-note-files]'))
        void files
          .prune(
            account,
            result.notes.map((n) => n.id)
          )
          .catch(() => {});
      setNotes((prev) => {
        const map = new Map((result.full ? [] : prev).map((n) => [n.id, n]));
        result.notes.forEach((n) => map.set(n.id, n));
        return Array.from(map.values());
      });
      setStatus(account === deviceId ? 'Saved locally' : 'Synced');
    } catch (e) {
      if (turn !== seq.current) return;
      if (e instanceof Failure && e.status === 401) update(null);
      else
        setStatus(
          account === deviceId ? 'Storage unavailable' : 'Offline · retrying'
        );
    }
  }, [account, update, invalidate]);
  useEffect(() => {
    if (todo) return;
    const check = () => {
      if (!document.hidden) void pull();
    };
    check();
    const interval = local ? undefined : setInterval(check, 15000);
    document.addEventListener('visibilitychange', check);
    window.addEventListener('online', check);
    return () => {
      invalidate();
      clearInterval(interval);
      document.removeEventListener('visibilitychange', check);
      window.removeEventListener('online', check);
    };
  }, [pull, invalidate, todo, local]);

  useEffect(() => {
    if (todo || !protectedPage) return;
    let alive = true,
      running = false,
      dirty = true,
      version: string | undefined,
      timer: number;
    const exchange = async () => {
      if (!alive || running || !local) return;
      running = true;
      const force = dirty;
      dirty = false;
      try {
        const reply = await contactBoard('read', {
          version: force ? undefined : version
        });
        if (reply?.error) throw Error(reply.error);
        if (!reply?.snapshot || !alive) return;
        const command = { action: 'linkNotes', snapshot: reply.snapshot };
        const result = await deviceRequest('/api/notes', command);
        const done = await contactBoard('commit', {
          ...result,
          version: reply.version
        });
        if (!done || done.retry || done.disabled || done.error) {
          dirty = true;
          if (done?.error) throw Error(done.error);
          return;
        }
        const { install, files: manifest } = reply.snapshot;
        if (done.ids)
          await files.mirrorFiles(install, done.ids, manifest, (data) =>
            contactBoard('file', { ...data, install })
          );
        version = reply.version;
        if (alive) {
          await pull();
          window.dispatchEvent(new Event('desk-board-refresh'));
        }
      } catch (e) {
        version = undefined;
        if (alive)
          setError(
            e instanceof Error ? e.message : 'Could not connect Sticky Notes.'
          );
      } finally {
        running = false;
      }
    };
    const editLocal = () => {
      dirty = true;
      clearTimeout(timer);
      timer = window.setTimeout(exchange, 100);
    };
    const reveal = () => {
      const dest = JSON.parse(
        sessionStorage.getItem('board.destination') || 'null'
      );
      if (dest?.account !== account || Date.now() - dest.at > 30000) return;
      setView('All');
      search('');
      void pull();
      editLocal();
    };
    reveal();
    void exchange();
    const t = local
      ? setInterval(() => {
          if (!document.hidden || dirty) void exchange();
        }, 2400)
      : undefined;
    window.addEventListener('desk-device-edit', editLocal);
    window.addEventListener('desk-board-open', reveal);
    document.addEventListener('visibilitychange', editLocal);
    return () => {
      alive = false;
      clearTimeout(timer);
      clearInterval(t);
      window.removeEventListener('desk-device-edit', editLocal);
      window.removeEventListener('desk-board-open', reveal);
      document.removeEventListener('visibilitychange', editLocal);
    };
  }, [account, local, todo, pull]);
  function change(n: Note, patch: Partial<Note>, permanent = false) {
    const command = {
      account,
      id: n.id,
      base: n.rev,
      op: crypto.randomUUID(),
      patch
    };
    void run(async () => {
      try {
        await request(permanent ? 'purge' : 'save', command);
        if (permanent) await files.clearNote(account, n.id);
        edit(null);
        setConflict(false);
        if (!n.rev) {
          setView('All');
          search('');
        }
      } catch (e) {
        if (e instanceof Failure && e.status === 409 && draft)
          setConflict(true);
        throw e;
      } finally {
        await pull();
      }
    });
  }
  function connect() {
    void run(async () => {
      const id = todo ? todoId : extId;
      const { challenge } = await bridge({ type: 'challenge' }, id);
      const { code } = await request<{ code: string }>(
        'connect',
        {
          account,
          challenge
        },
        todo ? '/api/tasks' : '/api/notes'
      );
      await bridge({ type: 'authorize', code }, id);
      link(false);
      connected(true);
      history.replaceState(
        history.state,
        '',
        location.pathname + (todo ? '#tasks' : '')
      );
    });
  }
  function exportNotes() {
    const url = URL.createObjectURL(
      new Blob([JSON.stringify({ version: 1, notes }, null, 2)], {
        type: 'application/json'
      })
    );
    const a = document.createElement('a');
    a.href = url;
    a.download = 'Toolsome-notes.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  const visible = notes
    .filter(
      (n) =>
        n.deleted === (view === 'Trash') &&
        (view !== 'Pinned' || n.pinned) &&
        (
          paper.name(n) +
          ' ' +
          n.text +
          ' ' +
          scope(n) +
          ' ' +
          (n.design?.tags || '')
        )
          .toLowerCase()
          .includes(query.trim().toLowerCase())
    )
    .sort(
      (a, b) => Number(b.pinned) - Number(a.pinned) || b.updated - a.updated
    );
  const bin = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (view !== 'Trash' || todo) return;
    let live = true;
    void (async () => {
      const index = await request<{
        value: {
          nodes: Record<string, { board: string }>;
          boards: { name: string; id: string }[];
        };
      }>('boardRead', { account })
        .then((r) => r.value)
        .catch(() => null);
      const entries = await Promise.all(
        visible.map(async (n) => ({
          id: n.id,
          title: paper.name(n),
          text: n.text,
          tone: n.tone,
          until: n.updated + 30 * 86400000,
          synced: !local,
          scope: n.link ? scope(n) : '',
          files: (await files.localMedia(account, n.id)).length,
          board:
            index?.boards.find(
              (b) => b.id === (index.nodes[n.id]?.board || 'inbox')
            )?.name || 'My board'
        }))
      );
      if (!live || !bin.current) return;
      paper.trashList(bin.current, entries, (items, purge) =>
        run(async () => {
          try {
            for (const item of items) {
              const n = visible.find((n) => n.id === item.id)!;
              await request(purge ? 'purge' : 'save', {
                account,
                id: n.id,
                op: crypto.randomUUID(),
                base: n.rev,
                patch: { deleted: false }
              });
              if (purge) await files.clearNote(account, n.id);
            }
          } finally {
            await pull();
          }
        })
      );
    })().catch(() => {
      if (live) setError('Could not load Trash.');
    });
    return () => {
      live = false;
    };
  }, [account, notes, view, query, todo, local, pull, run]);
  const latest = notes.find((n) => n.id === draft?.id);
  const original = useRef<Note>();
  const open = (note: Note) => {
    original.current = note;
    setError('');
    setConflict(false);
    edit(note);
  };
  const problem = error ? (
    <Alert severity="warning" onClose={() => setError('')}>
      {error}
    </Alert>
  ) : null;
  const filters = (
    <div className="dn-bar">
      <TextField
        label="Search notes or sites"
        autoComplete="off"
        type="search"
        size="small"
        value={query}
        onChange={(e) => search(e.target.value)}
      />
      <Stack direction="row" gap={0.5}>
        <Button
          size="small"
          onClick={(ev) => files.pocket(ev.currentTarget, account)}
        >
          Pocket
        </Button>
        {(standalone
          ? ['All', 'Pinned', 'Trash']
          : tab === 'trash'
            ? []
            : ['All', 'Pinned']
        ).map((v) => (
          <Button
            size="small"
            aria-pressed={view === v}
            key={v}
            onClick={() => setView(v)}
          >
            {v === 'Trash' && notes.some((n) => n.deleted)
              ? 'Trash (' + notes.filter((n) => n.deleted).length + ')'
              : v}
          </Button>
        ))}
      </Stack>
    </div>
  );
  return (
    <>
      {!todo &&
        ['Storage unavailable', 'Offline · retrying'].includes(status) && (
          <Alert
            severity="warning"
            action={
              <Button onClick={withActivity(() => pull())}>Try Again</Button>
            }
          >
            {status}
          </Alert>
        )}
      {!standalone && !(local && todo) && (
        <DeskTools>
          <div className="dn-top">
            <div>
              <h2>{todo ? 'My tasks' : 'My notes'}</h2>
              {!local ? (
                <small>
                  {label(account)}
                  {!todo && ' · ' + status}
                </small>
              ) : status !== 'Saved locally' ? (
                <small>{status}</small>
              ) : null}
            </div>
            <Stack
              direction="row"
              alignItems="center"
              gap={0.5}
              flexWrap="wrap"
            >
              {!todo && (
                <>
                  <IconButton
                    title="Refresh notes"
                    aria-label="Refresh notes"
                    onClick={withActivity(() => pull())}
                  >
                    <SyncRounded />
                  </IconButton>
                  <IconButton
                    title="Export notes"
                    aria-label="Export notes"
                    disabled={!notes.length}
                    onClick={exportNotes}
                  >
                    <DownloadRounded />
                  </IconButton>
                </>
              )}
              {!local && (
                <>
                  <IconButton
                    title="Devices"
                    aria-label="Devices"
                    disabled={busy}
                    onClick={withActivity(() =>
                      run(async () => {
                        update(await request<Session>('session'));
                        showDevices(true);
                      })
                    )}
                  >
                    <DevicesRounded />
                  </IconButton>
                  <Button
                    startIcon={<LogoutRounded />}
                    disabled={busy}
                    onClick={withActivity(() =>
                      run(async () => {
                        await request('logout', { account });
                        update(null);
                      })
                    )}
                  >
                    Sign out
                  </Button>
                </>
              )}
            </Stack>
          </div>
        </DeskTools>
      )}
      {linking && (
        <Alert
          severity="info"
          action={
            <Button
              disabled={busy}
              data-gt-busy={busy ? '' : undefined}
              onClick={connect}
            >
              Connect
            </Button>
          }
        >
          Connect {todo ? 'To-Do' : 'Sticky Notes'} to {label(account)} on this
          browser? The extension can read and edit your synced{' '}
          {todo ? 'tasks' : 'notes'}. Choose what to upload next.
        </Alert>
      )}
      {linked && (
        <Alert icon={<CloudDoneOutlined />}>
          {todo
            ? 'Connected. Choose local tasks in the To-Do settings tab.'
            : 'Connected. Choose local notes in the Sticky Notes sync tab.'}
        </Alert>
      )}
      {!draft && !devices && problem}
      <ErrorBoundary resetKey={tab}>
        {!todo && status === 'Connecting…' ? (
          <Pending kind={standalone ? 'board' : 'form'} label="Loading notes" />
        ) : todo ? (
          <DeskTasks account={account} update={update} />
        ) : (
          <>
            {view === 'Trash' && filters}
            {view === 'Trash' && <p>Deleted notes stay here for 30 days.</p>}
            <NoteWorkspace
              section={tab}
              filters={filters}
              syncedAccount={syncedAccount}
              trash={() => {
                search('');
                setView('Trash');
              }}
              account={account}
              local={local}
              all={notes}
              notes={visible}
              active={view !== 'Trash'}
              error={setError}
              api={request}
              pull={pull}
              open={open}
              save={change}
              fresh={() => ({
                id: crypto.randomUUID(),
                text: '',
                title: '',
                ...defaultPaper(),
                tone: 0,
                design: { paper: 'rules' },
                pinned: false,
                link: null,
                deleted: false,
                rev: 0,
                updated: 0
              })}
            />
            {view === 'Trash' && <div ref={bin} />}
            <Dialog
              fullWidth
              maxWidth="sm"
              PaperProps={
                {
                  className: 'nw-paper ns-paper',
                  'data-tone': draft?.tone,
                  style: paper.notePaint(draft?.tone),
                  sx: {
                    m: 1.5,
                    width: 'calc(100% - 24px)',
                    borderRadius: '18px'
                  }
                } as React.HTMLAttributes<HTMLDivElement>
              }
              open={!!draft}
              onClose={() => {
                if (!busy && draft === original.current) cancelDraft();
              }}
            >
              {draft && (
                <>
                  <DialogTitle
                    sx={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      pb: 1
                    }}
                  >
                    {draft.link
                      ? new URL(draft.link.origin).hostname
                      : 'Quick note'}
                    <IconButton
                      aria-label="Note options"
                      onClick={(e) => {
                        const at = e.currentTarget;
                        paper.menu(at, [
                          [
                            'Paper and reminders',
                            () =>
                              paper.customize(at, draft.design || {}, (d) =>
                                edit({ ...draft, design: d })
                              )
                          ],
                          [
                            'Change placement',
                            () =>
                              paper.placement(
                                at,
                                draft.link?.kind || 'quick',
                                (kind) => {
                                  if (kind === 'quick')
                                    edit({ ...draft, link: null });
                                  else
                                    window.alert(
                                      'Open Sticky Notes from your browser toolbar on the target website to attach this note.'
                                    );
                                }
                              )
                          ],
                          ['Share note', () => paper.shareNote(at, draft)],
                          [
                            'Back up notes and local files',
                            () => {
                              if (
                                confirm(
                                  'Download all loaded notes and their files stored here, including Pocket and Trash?'
                                )
                              )
                                void files
                                  .backup([account], notes)
                                  .catch(() =>
                                    setError('Could not create a backup.')
                                  );
                            }
                          ],
                          [
                            'Use automatic title',
                            () => edit({ ...draft, title: '' })
                          ],
                          [
                            'Delete note',
                            () => {
                              if (!draft.rev) return cancelDraft();
                              if (
                                confirm(
                                  local
                                    ? 'Move this note to Trash?'
                                    : 'Move this note to Trash on all devices?'
                                )
                              )
                                change(draft, { deleted: true });
                            }
                          ]
                        ]);
                      }}
                    >
                      <MoreHorizRounded />
                    </IconButton>
                  </DialogTitle>
                  <DialogContent>
                    <TextField
                      fullWidth
                      variant="standard"
                      placeholder={paper.autoName(draft)}
                      value={draft.title || ''}
                      inputProps={{
                        maxLength: 120,
                        dir: 'auto',
                        'aria-label': 'Note title'
                      }}
                      sx={{
                        mb: 1.5,
                        '& input': { fontWeight: 650, fontSize: 18 },
                        '& input::placeholder': { opacity: 0.72 }
                      }}
                      onKeyDown={(e) => {
                        if (e.nativeEvent.isComposing) return;
                        if (e.key === 'Escape') {
                          e.stopPropagation();
                          edit({
                            ...draft,
                            title: original.current?.title || ''
                          });
                        }
                        if (e.key === 'Enter' || e.key === 'Escape')
                          (e.target as HTMLInputElement).blur();
                      }}
                      onChange={(e) =>
                        edit({ ...draft, title: e.target.value })
                      }
                    />
                    <TextField
                      margin="dense"
                      variant="standard"
                      InputProps={{ disableUnderline: true }}
                      sx={{ '& textarea': paper.typography(draft) }}
                      autoFocus
                      fullWidth
                      multiline
                      minRows={5}
                      maxRows={12}
                      placeholder="Write a note…"
                      value={draft.text}
                      inputProps={{
                        'aria-label': 'Note',
                        readOnly: !!draft.design?.locked,
                        maxLength: 12000,
                        dir: 'auto',
                        spellCheck: false,
                        autoComplete: 'off'
                      }}
                      onChange={(e) => edit({ ...draft, text: e.target.value })}
                    />
                    <div data-note-files ref={attachHost} />
                    <div className="dn-colors">
                      {colors.map((name, tone) => (
                        <button
                          type="button"
                          data-tone={tone}
                          style={paper.notePaint(tone)}
                          aria-label={name}
                          key={name}
                          aria-pressed={draft.tone === tone}
                          onClick={() => edit({ ...draft, tone })}
                        >
                          {draft.tone === tone && (
                            <CheckRounded fontSize="small" />
                          )}
                        </button>
                      ))}
                      <Button
                        aria-label="Text style"
                        sx={{
                          minWidth: 32,
                          padding: '4px',
                          textTransform: 'none',
                          fontSize: 17,
                          ml: 'auto'
                        }}
                        onClick={(e) =>
                          paper.chooseStyle(
                            e.currentTarget,
                            draft,
                            defaultPaper(),
                            (style, save) => {
                              edit({ ...draft, ...style });
                              if (save)
                                try {
                                  localStorage.setItem(
                                    'sticky.style',
                                    JSON.stringify(style)
                                  );
                                } catch {
                                  setError('Could not save the default style.');
                                }
                            }
                          )
                        }
                      >
                        Aa
                      </Button>
                      <IconButton
                        size="small"
                        aria-label={draft.pinned ? 'Unpin' : 'Pin'}
                        title={draft.pinned ? 'Unpin' : 'Pin'}
                        color={draft.pinned ? 'primary' : 'default'}
                        aria-pressed={draft.pinned}
                        onClick={() =>
                          edit({ ...draft, pinned: !draft.pinned })
                        }
                      >
                        {draft.pinned ? (
                          <PushPinRounded fontSize="small" />
                        ) : (
                          <PushPinOutlined fontSize="small" />
                        )}
                      </IconButton>
                    </div>
                    {draft.link && (
                      <Button onClick={() => edit({ ...draft, link: null })}>
                        Detach from {new URL(draft.link.origin).host}
                      </Button>
                    )}
                    {problem}
                    {conflict && (
                      <p
                        style={{
                          whiteSpace: 'pre-wrap',
                          overflowWrap: 'anywhere'
                        }}
                      >
                        Latest version ·{' '}
                        {latest?.deleted || !latest
                          ? 'Removed on another device'
                          : [latest.title, latest.text]
                              .filter(Boolean)
                              .join('\n')}
                      </p>
                    )}
                  </DialogContent>
                  <DialogActions>
                    <Button disabled={busy} onClick={cancelDraft}>
                      Cancel
                    </Button>
                    <Button
                      variant="contained"
                      disabled={busy || (!draft.text.trim() && !fileCount)}
                      data-gt-busy={busy ? '' : undefined}
                      aria-busy={busy}
                      onClick={() => {
                        const source = conflict
                          ? { ...draft, id: crypto.randomUUID(), rev: 0 }
                          : draft;
                        const patch: Partial<Note> = {
                          title: draft.title?.trim() || '',
                          font: draft.font,
                          size: draft.size,
                          text: draft.text,
                          tone: draft.tone,
                          pinned: draft.pinned,
                          design: draft.design,
                          link: draft.link
                        };
                        if (source.rev && original.current) {
                          for (const key of [
                            'title',
                            'font',
                            'size',
                            'text',
                            'tone',
                            'pinned',
                            'design',
                            'link'
                          ] as const)
                            if (
                              patch[key] ===
                              (key === 'title'
                                ? original.current.title || ''
                                : original.current[key])
                            )
                              delete patch[key];
                          if (!Object.keys(patch).length) {
                            edit(null);
                            return;
                          }
                        }
                        change(source, patch);
                      }}
                    >
                      {conflict ? 'Save as a copy' : 'Save note'}
                    </Button>
                  </DialogActions>
                </>
              )}
            </Dialog>
          </>
        )}
      </ErrorBoundary>
      <Dialog
        open={devices}
        fullWidth
        maxWidth="xs"
        onClose={() => showDevices(false)}
      >
        <DialogTitle>Connected devices</DialogTitle>
        <DialogContent>
          {problem}
          {session.devices.map((d) => (
            <div className="dn-device" key={d.id}>
              <div>
                {d.current
                  ? 'This browser'
                  : d.extension
                    ? d.product === 'timer'
                      ? 'Timer extension'
                      : d.product === 'tasks'
                        ? 'To-Do extension'
                        : 'Sticky Notes extension'
                    : 'Web browser'}
                <br />
                <small>{new Date(d.last).toLocaleString()}</small>
              </div>
              {!d.current && (
                <Button
                  disabled={busy}
                  onClick={withActivity(() =>
                    run(async () =>
                      update(
                        await request<Session>('revoke', { account, id: d.id })
                      )
                    )
                  )}
                >
                  Disconnect
                </Button>
              )}
            </div>
          ))}
          <p>
            Offline devices lose access when they reconnect. Signing out here
            leaves your extension connected.
          </p>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => showDevices(false)}>Done</Button>
        </DialogActions>
      </Dialog>
    </>
  );
}

function DeskTasks({
  account,
  update
}: {
  account: string;
  update: (s: Session | null) => void;
}) {
  const [items, setItems] = useState<Task[]>([]),
    [status, setStatus] = useState('Connecting…');
  const cursor = useRef<number>(),
    seq = useRef(0);
  const invalidate = useCallback(() => ++seq.current, []);
  const pull = useCallback(async () => {
    const turn = invalidate();
    try {
      const result = await request<TaskFeed>(
        'pull',
        { account, cursor: cursor.current },
        '/api/tasks'
      );
      if (turn !== seq.current) return;
      cursor.current = result.cursor;
      setItems((current) => mergeFeed(current, result));
      setStatus(account === deviceId ? 'Saved locally' : 'Synced');
    } catch (e) {
      if (turn !== seq.current) return;
      if (e instanceof Failure && e.status === 401) update(null);
      else
        setStatus(
          account === deviceId ? 'Storage unavailable' : 'Offline · retrying'
        );
    }
  }, [account, update, invalidate]);
  useEffect(() => {
    const check = () => {
      if (!document.hidden) void pull();
    };
    check();
    const id = account === deviceId ? undefined : setInterval(check, 10000);
    document.addEventListener('visibilitychange', check);
    window.addEventListener('online', check);
    return () => {
      invalidate();
      clearInterval(id);
      document.removeEventListener('visibilitychange', check);
      window.removeEventListener('online', check);
    };
  }, [pull, invalidate, account]);
  async function save({ task, patch, purge }: Change) {
    seq.current++;
    setStatus('Saving…');
    try {
      const result = await request<{ task?: Task }>(
        purge ? 'purge' : 'save',
        {
          account,
          id: task.id,
          base: task.rev,
          op: crypto.randomUUID(),
          patch
        },
        '/api/tasks'
      );
      seq.current++;
      setItems((rows) => {
        const rest = rows.filter((t) => t.id !== task.id);
        return result.task ? [result.task, ...rest] : rest;
      });
      setStatus(account === deviceId ? 'Saved locally' : 'Synced');
    } catch (e) {
      if (e instanceof Failure && e.status === 401) update(null);
      else void pull();
      throw e;
    }
  }
  return (
    <div style={{ maxWidth: 780, margin: '0 auto' }}>
      <DeskTools>
        <Stack
          direction="row"
          gap={0.5}
          alignItems="center"
          mt={account === deviceId ? 1.5 : 0}
          mb={1}
        >
          {account === deviceId ? (
            <div style={{ flex: 1 }}>
              <h2>My tasks</h2>
              {status !== 'Saved locally' && (
                <small role="status">{status}</small>
              )}
            </div>
          ) : (
            <small style={{ flex: 1, color: 'var(--hub-muted)' }}>
              {status}
            </small>
          )}
          <IconButton
            title="Refresh tasks"
            aria-label="Refresh tasks"
            onClick={withActivity(() => pull())}
          >
            <SyncRounded />
          </IconButton>
          <IconButton
            title="Export tasks"
            aria-label="Export tasks"
            disabled={!items.length}
            onClick={() => exportTasks(items)}
          >
            <DownloadRounded />
          </IconButton>
        </Stack>
      </DeskTools>
      {['Storage unavailable', 'Offline · retrying'].includes(status) && (
        <Alert
          severity="warning"
          action={
            <Button onClick={withActivity(() => pull())}>Try Again</Button>
          }
        >
          {status}
        </Alert>
      )}
      {status === 'Connecting…' ? (
        <Pending kind="list" label="Loading tasks" />
      ) : (
        <TaskBoard tasks={items} change={save} />
      )}
    </div>
  );
}

function CopyToDesk({
  account,
  todo,
  expired
}: {
  account: string;
  todo: boolean;
  expired: () => void;
}) {
  const [open, show] = useState(false),
    [busy, lock] = useState(false);
  const [rows, setRows] = useState<
    Array<{ id: string; title: string; patch: object }>
  >([]);
  const [ids, pick] = useState<string[]>([]),
    [message, describe] = useState('');
  const endpoint = todo ? '/api/tasks' : '/api/notes';
  async function start() {
    show(true);
    lock(true);
    setRows([]);
    pick([]);
    describe('');
    try {
      const data = await request<TaskFeed & Feed>(
        'pull',
        { account: deviceId },
        endpoint
      );
      if (todo)
        setRows(
          data.tasks
            .filter((t) => !t.deleted && !t.timer)
            .map((t) => ({ id: t.id, title: t.title, patch: taskFields(t) }))
        );
      else
        setRows(
          data.notes
            .filter((n) => !n.deleted)
            .map(({ id, text, title, tone, font, size, pinned }) => ({
              id,
              title: title || text || 'Untitled note',
              patch: {
                title,
                text: text.replace(/\[\[media:[a-f0-9-]{36}\]\]/gi, ''),
                tone,
                font,
                size,
                pinned
              }
            }))
        );
    } catch {
      describe('Device storage unavailable.');
    } finally {
      lock(false);
    }
  }
  async function copy() {
    lock(true);
    let count = 0;
    try {
      for (const { id, patch } of rows) {
        if (!ids.includes(id)) continue;
        await request(
          'save',
          {
            account,
            id: crypto.randomUUID(),
            op: crypto.randomUUID(),
            base: 0,
            patch
          },
          endpoint
        );
        count++;
        pick((old) => old.filter((key) => key !== id));
        setRows((old) => old.filter((row) => row.id !== id));
      }
      describe(
        'Copied ' + count + ' to your Desk. The originals stay on this device.'
      );
    } catch (e) {
      if (e instanceof Failure && e.status === 401) expired();
      else
        describe(
          'Copied ' +
            count +
            '. Check your connection and Desk capacity before retrying.'
        );
    } finally {
      lock(false);
    }
  }
  return (
    <>
      <Button
        size="small"
        variant="outlined"
        onClick={withActivity(() => start())}
      >
        Copy to Desk
      </Button>
      <Dialog
        fullWidth
        maxWidth="xs"
        open={open}
        onClose={() => {
          if (!busy) show(false);
        }}
      >
        <DialogTitle>
          Copy {todo ? 'tasks' : 'notes'} to {label(account)}
        </DialogTitle>
        <DialogContent>
          <p>
            Selected items become separate copies on your synced Desk.{' '}
            {todo
              ? 'Stop any timers first. Subtasks and time spent are included.'
              : 'Files and saved page addresses stay on this device.'}
          </p>
          {rows.map((row) => (
            <label
              key={row.id}
              style={{
                display: 'flex',
                gap: 12,
                padding: '12px 0',
                alignItems: 'center',
                overflowWrap: 'anywhere'
              }}
            >
              <input
                type="checkbox"
                checked={ids.includes(row.id)}
                disabled={busy}
                onChange={(e) =>
                  pick(
                    e.target.checked
                      ? [...ids, row.id]
                      : ids.filter((id) => id !== row.id)
                  )
                }
              />
              {row.title.slice(0, 100)}
              {row.title.length > 100 ? '…' : ''}
            </label>
          ))}
          {!busy && !message && !rows.length && (
            <p>No items available to copy.</p>
          )}
          {message && <div role="status">{message}</div>}
        </DialogContent>
        <DialogActions>
          <Button disabled={busy} onClick={() => show(false)}>
            Close
          </Button>
          <Button
            variant="contained"
            disabled={busy || !ids.length}
            onClick={withActivity(() => copy())}
          >
            Copy selected ({ids.length})
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
