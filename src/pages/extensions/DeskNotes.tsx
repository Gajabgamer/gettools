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
  AddRounded,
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

type Note = {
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
  last: number;
};
type Session = { account: string; devices: Device[] };
type Feed = { full: boolean; cursor: number; notes: Note[] };
const extId = 'nbmaahjadljjfedhbpgjkonehinpgppj';
const colors = ['Honey', 'Mint', 'Sky', 'Rose'];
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
          429: 'Too many requests. Try again in a minute.'
        } as Record<number, string>
      )[status] || 'Could not reach Desk. Check your connection and try again.'
    );
  }
}
async function request<T>(action: string, fields: object = {}): Promise<T> {
  const res = await fetch('/api/notes', {
    method: 'POST',
    credentials: 'same-origin',
    cache: 'no-store',
    redirect: 'error',
    headers: { 'X-Desk': '1', 'Content-Type': 'application/json' },
    body: JSON.stringify({ action, ...fields }),
    signal: AbortSignal.timeout(15000)
  });
  if (!res.ok) throw new Failure(res.status);
  return res.json();
}

async function bridge(payload: object) {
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
  const result = await runtime?.sendMessage(extId, payload);
  if (!result?.ok) throw Error('Connection expired');
  return result;
}

export default function DeskNotes() {
  const [session, setSession] = useState<Session | null>(null);
  const [busy, setBusy] = useState(protectedPage);
  const [error, setError] = useState('');
  const [create, setCreate] = useState(false);
  useEffect(() => {
    if (!protectedPage) return;
    let live = true;
    request<Session>('session')
      .then((s) => {
        if (live) setSession(s);
      })
      .catch((e) => {
        if (live && e.status !== 401)
          setError('Desk is unavailable. Try again in a moment.');
      })
      .finally(() => {
        if (live) setBusy(false);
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
  }, []);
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
  return (
    <section id="notes" className="dn" aria-label="My notes">
      {session ? (
        <Library key={session.account} session={session} update={setSession} />
      ) : (
        <>
          <div className="dn-welcome">
            <div>
              <h2>My notes</h2>
              <p>
                Write on your laptop. Pick up on your phone. Use the same
                passkey on both devices.
              </p>
            </div>
            {protectedPage ? (
              <Stack direction="row" gap={1} flexWrap="wrap">
                <Button
                  disabled={busy}
                  variant="contained"
                  startIcon={<KeyRounded />}
                  onClick={() => login(false)}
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
                Notes you write here are stored by Toolso.me on Cloudflare. Your
                extension notes stay local until you choose what to sync.
              </p>
              <a href="/privacy" target="_blank" rel="noreferrer">
                How we handle notes
              </a>
            </DialogContent>
            <DialogActions>
              <Button onClick={() => setCreate(false)}>Cancel</Button>
              <Button variant="contained" onClick={() => login(true)}>
                Create passkey
              </Button>
            </DialogActions>
          </Dialog>
        </>
      )}
    </section>
  );
}

function Library({
  session,
  update
}: {
  session: Session;
  update: (s: Session | null) => void;
}) {
  const { account } = session;
  const [notes, setNotes] = useState<Note[]>([]);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('Connecting…');
  const [error, setError] = useState('');
  const [query, search] = useState('');
  const [view, setView] = useState('All');
  const [devices, showDevices] = useState(false);
  const [draft, edit] = useState<Note | null>(null);
  const [conflict, setConflict] = useState(false);
  const [linking, link] = useState(location.hash === '#connect');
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
      setNotes((prev) => {
        const map = new Map((result.full ? [] : prev).map((n) => [n.id, n]));
        result.notes.forEach((n) => map.set(n.id, n));
        return Array.from(map.values());
      });
      setStatus('Synced');
    } catch (e) {
      if (turn !== seq.current) return;
      if (e instanceof Failure && e.status === 401) update(null);
      else setStatus('Offline · retrying');
    }
  }, [account, update, invalidate]);
  useEffect(() => {
    const check = () => {
      if (!document.hidden) void pull();
    };
    check();
    const interval = setInterval(check, 15000);
    document.addEventListener('visibilitychange', check);
    window.addEventListener('online', check);
    return () => {
      invalidate();
      clearInterval(interval);
      document.removeEventListener('visibilitychange', check);
      window.removeEventListener('online', check);
    };
  }, [pull, invalidate]);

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
      const { challenge } = await bridge({ type: 'challenge' });
      const { code } = await request<{ code: string }>('connect', {
        account,
        challenge
      });
      await bridge({ type: 'authorize', code });
      link(false);
      connected(true);
      history.replaceState(history.state, '', location.pathname);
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
        (n.text + ' ' + scope(n))
          .toLowerCase()
          .includes(query.trim().toLowerCase())
    )
    .sort(
      (a, b) => Number(b.pinned) - Number(a.pinned) || b.updated - a.updated
    );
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
  return (
    <>
      <div className="dn-top">
        <div>
          <h2>My notes</h2>
          <small>
            {label(account)} · {status}
          </small>
        </div>
        <Stack direction="row" alignItems="center" gap={0.5} flexWrap="wrap">
          <IconButton
            title="Refresh notes"
            aria-label="Refresh notes"
            onClick={() => void pull()}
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
          <IconButton
            title="Devices"
            aria-label="Devices"
            disabled={busy}
            onClick={() =>
              void run(async () => {
                update(await request<Session>('session'));
                showDevices(true);
              })
            }
          >
            <DevicesRounded />
          </IconButton>
          <Button
            disabled={busy}
            onClick={() =>
              void run(async () => {
                await request('logout', { account });
                update(null);
              })
            }
          >
            Sign out
          </Button>
        </Stack>
      </div>
      {linking && (
        <Alert
          severity="info"
          action={
            <Button disabled={busy} onClick={connect}>
              Connect
            </Button>
          }
        >
          Connect Sticky Notes to {label(account)} on this browser? The
          extension will have read and write access. You’ll choose which local
          notes to upload next.
        </Alert>
      )}
      {linked && (
        <Alert icon={<CloudDoneOutlined />}>
          Connected. Choose local notes in the Sticky Notes sync tab.
        </Alert>
      )}
      {!draft && !devices && problem}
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
          {['All', 'Pinned', 'Trash'].map((v) => (
            <Button
              size="small"
              aria-pressed={view === v}
              key={v}
              onClick={() => setView(v)}
            >
              {v}
            </Button>
          ))}
        </Stack>
        <Button
          variant="contained"
          startIcon={<AddRounded />}
          onClick={() =>
            open({
              id: crypto.randomUUID(),
              text: '',
              tone: 0,
              pinned: false,
              link: null,
              deleted: false,
              rev: 0,
              updated: 0
            })
          }
        >
          New note
        </Button>
      </div>
      {view === 'Trash' && <p>Trash is permanently removed after 30 days.</p>}
      {visible.length ? (
        <div className="dn-grid">
          {visible.map((n) => (
            <article data-tone={n.tone} key={n.id}>
              <div>
                <small>{scope(n)}</small>
                {!n.deleted ? (
                  <IconButton
                    size="small"
                    disabled={busy}
                    aria-label={n.pinned ? 'Unpin' : 'Pin'}
                    onClick={() => change(n, { pinned: !n.pinned })}
                  >
                    {n.pinned ? <PushPinRounded /> : <PushPinOutlined />}
                  </IconButton>
                ) : (
                  <Button
                    startIcon={<RestoreFromTrashRounded />}
                    disabled={busy}
                    onClick={() => change(n, { deleted: false })}
                  >
                    Restore
                  </Button>
                )}
              </div>
              <button
                className="dn-body"
                disabled={n.deleted || busy}
                onClick={() => open(n)}
                dir="auto"
              >
                {n.text.trim() || 'Untitled note'}
              </button>
              <div>
                <small>{new Date(n.updated).toLocaleDateString()}</small>
                {n.deleted ? (
                  <Button
                    disabled={busy}
                    onClick={() => {
                      if (
                        confirm('Permanently delete this note on all devices?')
                      )
                        change(n, {}, true);
                    }}
                  >
                    Delete forever
                  </Button>
                ) : (
                  <IconButton
                    disabled={busy}
                    size="small"
                    title="Move to trash everywhere"
                    aria-label="Move to trash everywhere"
                    onClick={() => change(n, { deleted: true })}
                  >
                    <DeleteOutlineRounded />
                  </IconButton>
                )}
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="dn-empty">
          {query
            ? 'No matching notes.'
            : view === 'All'
              ? 'Create a note here, or open Sync in Sticky Notes on the device with your local notes.'
              : view === 'Pinned'
                ? 'Pin a note to keep it here.'
                : 'Trash is empty.'}
        </div>
      )}
      <Dialog
        fullWidth
        maxWidth="sm"
        open={!!draft}
        onClose={() => {
          if (!busy && draft?.text === (latest?.text || '')) edit(null);
        }}
      >
        {draft && (
          <>
            <DialogTitle>{draft.rev ? 'Edit note' : 'New note'}</DialogTitle>
            <DialogContent>
              <TextField
                margin="dense"
                autoFocus
                fullWidth
                multiline
                minRows={5}
                maxRows={12}
                label="Note"
                value={draft.text}
                inputProps={{
                  maxLength: 12000,
                  dir: 'auto',
                  spellCheck: false,
                  autoComplete: 'off'
                }}
                onChange={(e) => edit({ ...draft, text: e.target.value })}
              />
              <div className="dn-colors">
                {colors.map((name, tone) => (
                  <button
                    type="button"
                    data-tone={tone}
                    aria-label={name}
                    key={name}
                    aria-pressed={draft.tone === tone}
                    onClick={() => edit({ ...draft, tone })}
                  >
                    {draft.tone === tone && <CheckRounded fontSize="small" />}
                  </button>
                ))}
                <Button
                  aria-pressed={draft.pinned}
                  startIcon={
                    draft.pinned ? <PushPinRounded /> : <PushPinOutlined />
                  }
                  onClick={() => edit({ ...draft, pinned: !draft.pinned })}
                >
                  {draft.pinned ? 'Pinned' : 'Pin'}
                </Button>
              </div>
              {draft.link && (
                <Button onClick={() => edit({ ...draft, link: null })}>
                  Detach from {new URL(draft.link.origin).host}
                </Button>
              )}
              {problem}
              {conflict && (
                <p style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
                  Latest version ·{' '}
                  {latest?.deleted || !latest
                    ? 'Removed on another device'
                    : latest.text}
                </p>
              )}
            </DialogContent>
            <DialogActions>
              <Button
                disabled={busy}
                onClick={() => {
                  edit(null);
                  setError('');
                }}
              >
                Cancel
              </Button>
              <Button
                variant="contained"
                disabled={busy || !draft.text.trim()}
                onClick={() => {
                  const source = conflict
                    ? { ...draft, id: crypto.randomUUID(), rev: 0 }
                    : draft;
                  const patch: Partial<Note> = {
                    text: draft.text,
                    tone: draft.tone,
                    pinned: draft.pinned,
                    link: draft.link
                  };
                  if (source.rev && original.current) {
                    for (const key of [
                      'text',
                      'tone',
                      'pinned',
                      'link'
                    ] as const)
                      if (patch[key] === original.current[key])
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
                    ? 'Sticky Notes extension'
                    : 'Web browser'}
                <br />
                <small>{new Date(d.last).toLocaleString()}</small>
              </div>
              {!d.current && (
                <Button
                  disabled={busy}
                  onClick={() =>
                    void run(async () =>
                      update(
                        await request<Session>('revoke', { account, id: d.id })
                      )
                    )
                  }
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
