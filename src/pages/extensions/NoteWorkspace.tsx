import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  IconButton,
  Menu,
  MenuItem,
  TextField,
  Tooltip,
  Snackbar
} from '@mui/material';
import {
  AddRounded,
  DashboardOutlined,
  GridViewRounded,
  ViewKanbanOutlined,
  ExpandMoreRounded,
  ZoomInRounded,
  ZoomOutRounded,
  CenterFocusStrongRounded,
  UndoRounded,
  RedoRounded,
  ShareOutlined,
  MoreHorizRounded,
  LinkRounded,
  DeleteOutlineRounded,
  LockOutlined,
  PushPinRounded,
  PushPinOutlined,
  CloseRounded,
  OpenInFullRounded,
  CloseFullscreenRounded,
  Grid4x4Rounded,
  ContentCopyRounded,
  DriveFileMoveOutlined,
  TimerOutlined,
  PlaylistAddCheckRounded,
  LayersOutlined,
  WallpaperOutlined,
  InboxOutlined,
  EditOutlined,
  FileDownloadOutlined,
  GroupOutlined
} from '@mui/icons-material';
import { useNoteCamera } from './useNoteCamera';
import * as paper from './noteTools';
import * as files from './noteFiles';
import { mountSurface, Medium } from './noteCanvas';
import type { Note } from './DeskNotes';
import './note-workspace.css';

type Area = { id: string; name: string; background: string; lanes: string[] };
type Rect = {
  board: string;
  x: number;
  y: number;
  w: number;
  h: number;
  z: number;
  lane: number;
  locked: boolean;
};
type Edge = {
  id: string;
  a: string;
  b: string;
  label: string;
  color: string;
  style: string;
};
type Layout = { boards: Area[]; nodes: Record<string, Rect>; edges: Edge[] };
type Grant = {
  id: string;
  name: string;
  role: 'read' | 'edit';
  joined?: boolean;
  board?: string;
  note?: string;
};
type Store = { value: Layout; rev: number; joined: Grant[]; grants: Grant[] };
type Api = <T>(
  action: string,
  fields?: object,
  endpoint?: string
) => Promise<T>;
type Props = {
  account: string;
  local: boolean;
  notes: Note[];
  all: Note[];
  api: Api;
  open: (note: Note) => void;
  save: (n: Note, patch: Partial<Note>) => void;
  fresh: () => Note;
  pull: () => Promise<void>;
  error: (msg: string) => void;
  active: boolean;
};
const makeBoard = (id: string, name: string): Area => ({
  id,
  name,
  background: 'dots',
  lanes: ['To do', 'Doing', 'Done']
});
const initial: Layout = {
  boards: [makeBoard('inbox', 'My board')],
  nodes: {},
  edges: []
};
const uid = () => crypto.randomUUID();
const clamp = (v: number, l: number, h: number) => Math.max(l, Math.min(h, v));
const uuid = /^[a-f\d-]{36}$/i;
function Action({
  name,
  children,
  onClick,
  pressed,
  disabled
}: {
  name: string;
  children: React.ReactNode;
  onClick: (e: React.MouseEvent<HTMLButtonElement>) => void;
  pressed?: boolean;
  disabled?: boolean;
}) {
  return (
    <Tooltip title={name} describeChild>
      <span>
        <IconButton
          size="small"
          aria-label={name}
          aria-pressed={pressed}
          disabled={disabled}
          onClick={onClick}
        >
          {children}
        </IconButton>
      </span>
    </Tooltip>
  );
}
function Preview({
  note,
  account,
  update,
  items,
  api
}: {
  note: Note;
  account: string;
  update?: (text: string) => void;
  items?: Medium[];
  api?: Api;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const callback = useRef(update);
  callback.current = update;
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ui = mountSurface(el, null, account + note.id, true);
    let disposed = false;
    const show = (media: Medium[]) => {
      if (!disposed)
        ui.set(
          media,
          note.text,
          note.design,
          callback.current ? (text) => callback.current?.(text) : undefined
        );
    };
    show(items || []);
    const observer = !items
      ? new IntersectionObserver(
          (entries) => {
            if (disposed || !entries.some((entry) => entry.isIntersecting))
              return;
            observer?.disconnect();
            void files
              .localMedia(account, note.id)
              .then(async (rows) => {
                if (rows.length) show(rows);
                if (!api || account === 'this-device' || disposed) return;
                const target = { account, id: note.id },
                  endpoint = '/api/notes/files';
                const result = await api<{ files: Medium[] }>(
                  'fileList',
                  target,
                  endpoint
                );
                if (disposed) return;
                const extra = result.files.filter(
                  (f) => !rows.some((item) => item.id === f.id)
                );
                for (const file of extra) {
                  if (disposed) return;
                  if (file.type.startsWith('image/') && file.size <= 4194304) {
                    const result = await api<{ bytes: string }>(
                      'fileGet',
                      { ...target, fileId: file.id },
                      endpoint
                    );
                    file.blob = new Blob(
                      [
                        Uint8Array.from(atob(result.bytes), (c) =>
                          c.charCodeAt(0)
                        )
                      ],
                      { type: file.type }
                    );
                  }
                }
                if (extra.length) show([...rows, ...extra]);
              })
              .catch(() => {});
          },
          { rootMargin: '120px' }
        )
      : null;
    const linked = (event: Event) => {
      if ((event as CustomEvent).detail === note.id)
        void files.localMedia(account, note.id).then((rows) => {
          if (!disposed) show(rows);
        });
    };
    window.addEventListener('board-media', linked);
    observer?.observe(el);
    return () => {
      window.removeEventListener('board-media', linked);
      disposed = true;
      observer?.disconnect();
      ui.dispose();
    };
  }, [account, note.id, note.text, note.rev, note.design, items, api]);
  return (
    <div ref={ref} style={paper.typography(note)} className="nw-preview" />
  );
}
// A temporary layer leaves the measured card and its board coordinates alone.
function CardContent({
  note,
  account,
  api,
  pull,
  save,
  error
}: Pick<Props, 'account' | 'api' | 'pull' | 'save' | 'error'> & {
  note: Note;
}) {
  const [caret, start] = useState<number | null>(null);
  const [failed, fail] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const retry = useRef<() => void>();
  const current = useRef(note);
  if (caret === null) current.current = note;
  useEffect(() => {
    if (caret === null || !root.current) return;
    const box = root.current,
      input = box.querySelector('textarea')!,
      host = box.querySelector<HTMLElement>('.nw-writing-tools')!;
    const base = current.current;
    let saved = base.text,
      rev = base.rev,
      busy = false,
      closing = false,
      disposed = false,
      timer = 0;
    const dispose = files.mount(host, {
      id: base.id,
      owner: account,
      drop: box,
      design: base.design,
      remote:
        account === 'this-device'
          ? undefined
          : (action, data) =>
              api(action, { ...data, id: base.id, account }, '/api/notes/files')
    });
    host.dispatchEvent(new CustomEvent('reading', { detail: false }));
    paper.focusWriting(input, caret);
    async function flush() {
      clearTimeout(timer);
      if (busy) return;
      busy = true;
      try {
        while (input.value !== saved) {
          const text = input.value;
          const result = await api<{ note: Note }>('save', {
            account,
            id: base.id,
            base: rev,
            op: crypto.randomUUID(),
            patch: { text }
          });
          rev = result.note.rev;
          saved = text;
        }
        if (!disposed && closing) {
          await pull();
          if (!disposed && input.value === saved && closing) {
            fail(false);
            start(null);
          }
        }
      } catch {
        closing = false;
        if (!disposed) fail(true);
        else error('Could not save the last note edit.');
      } finally {
        busy = false;
      }
    }
    function done() {
      closing = true;
      void flush();
    }
    retry.current = done;
    function changed() {
      closing = false;
      fail(false);
      clearTimeout(timer);
      timer = window.setTimeout(() => void flush(), 400);
    }
    const stop = paper.watchWriting(box, done);
    input.addEventListener('input', changed);
    return () => {
      disposed = true;
      stop();
      input.removeEventListener('input', changed);
      if (input.value !== saved) void flush();
      clearTimeout(timer);
      dispose();
    };
  }, [caret, account, api, pull, error]);
  return (
    <>
      <div
        className="dn-body"
        role="button"
        aria-label={'Open ' + paper.name(note)}
        tabIndex={caret === null ? 0 : -1}
        aria-hidden={caret !== null}
        style={caret === null ? undefined : { visibility: 'hidden' }}
        onClick={(e) => {
          if (!window.getSelection()?.toString() && !note.design?.locked)
            start(paper.writingPosition(e.nativeEvent, note.text));
        }}
        onKeyDown={(e) => {
          if (
            e.target === e.currentTarget &&
            e.key === 'Enter' &&
            !note.design?.locked
          )
            start(note.text.length);
        }}
      >
        <Preview
          note={note}
          account={account}
          api={api}
          update={(text) => save(note, { text })}
        />
      </div>
      {caret !== null && (
        <div
          ref={root}
          data-inline=""
          className="nw-writing"
          onKeyDown={(e) => {
            if (
              e.key === 'Escape' &&
              !e.nativeEvent.isComposing &&
              !document.querySelector('dialog[open]')
            ) {
              e.stopPropagation();
              retry.current?.();
            }
          }}
        >
          <textarea
            aria-label="Note"
            maxLength={12000}
            dir="auto"
            defaultValue={current.current.text}
            style={paper.typography(current.current)}
          />
          <div className="nw-writing-tools" />
          {failed && (
            <div role="alert">
              Edit unsaved.{' '}
              <button onClick={() => retry.current?.()}>Retry</button>{' '}
              <button
                onClick={() => {
                  navigator.clipboard
                    .writeText(root.current!.querySelector('textarea')!.value)
                    .catch(() => error('Select and copy the text first.'));
                }}
              >
                Copy text
              </button>
            </div>
          )}
        </div>
      )}
    </>
  );
}
function Connector({
  e,
  a,
  b,
  select
}: {
  e: Edge;
  a: Rect;
  b: Rect;
  select: () => void;
}) {
  const dx = b.x + b.w / 2 - a.x - a.w / 2,
    dy = b.y + b.h / 2 - a.y - a.h / 2;
  const edge = (r: Rect, sign: number) => {
    const t =
      (sign * 0.5) / Math.max(0.001, Math.abs(dx) / r.w, Math.abs(dy) / r.h);
    return [r.x + r.w / 2 + dx * t, r.y + r.h / 2 + dy * t];
  };
  const [x, y] = edge(a, 1),
    [u, v] = edge(b, -1),
    mx = (x + u) / 2,
    my = (y + v) / 2;
  const d =
    'M' +
    x +
    ' ' +
    y +
    (e.style === 'line'
      ? ' L'
      : ' C' + mx + ' ' + y + ' ' + mx + ' ' + v + ' ') +
    u +
    ' ' +
    v;
  return (
    <g onClick={select} style={{ cursor: 'pointer', pointerEvents: 'stroke' }}>
      <defs>
        <marker
          id={'arrow' + e.id}
          markerWidth="8"
          markerHeight="8"
          refX="7"
          refY="3"
          orient="auto"
        >
          <path d="M0 0 L7 3 L0 6" fill="none" stroke={e.color} />
        </marker>
      </defs>
      <path d={d} stroke="transparent" strokeWidth={14} fill="none" />
      <path
        d={d}
        stroke={e.color}
        strokeWidth="2"
        strokeDasharray={e.style === 'dots' ? '2 6' : ''}
        strokeLinecap="round"
        fill="none"
        markerEnd={'url(#arrow' + e.id + ')'}
      />
      {e.label && (
        <text
          x={mx}
          y={my - 8}
          textAnchor="middle"
          fill={e.color}
          stroke="white"
          strokeWidth="4"
          paintOrder="stroke"
          fontSize="13"
          style={{ pointerEvents: 'auto' }}
        >
          {e.label}
        </text>
      )}
    </g>
  );
}
type Mode = 'Board' | 'Grid' | 'Kanban';
type Command =
  | 'boards'
  | 'view'
  | 'area'
  | 'actions'
  | 'move'
  | 'copy'
  | 'lanes';
type Box = 'name' | 'new' | 'edge' | 'invite' | 'join' | 'lane' | 'share';
export default function NoteWorkspace({
  account,
  local,
  notes,
  all,
  api,
  open,
  save,
  fresh,
  pull,
  error,
  active
}: Props) {
  const [layout, set] = useState<Layout>(initial),
    [loading, load] = useState(true),
    [grants, access] = useState<Grant[]>([]),
    [joined, members] = useState<Grant[]>([]);
  const latest = useRef(layout),
    rev = useRef(0),
    chain = useRef(Promise.resolve()),
    pending = useRef(0),
    alive = useRef(true);
  const history = useRef<Layout[]>([]),
    future = useRef<Layout[]>([]);
  const [area, choose] = useState(
      () => localStorage.getItem('notes.area.' + account) || 'inbox'
    ),
    [mode, switchMode] = useState<Mode>(() =>
      matchMedia('(max-width:700px)').matches ? 'Grid' : 'Board'
    );
  const [selection, select] = useState<string[]>([]),
    [wire, connect] = useState(''),
    [snap, snapTo] = useState(true),
    [full, enlarge] = useState(false);
  const [menu, show] = useState<{
      at: HTMLElement;
      kind: Command;
      note?: Note;
    } | null>(null),
    [box, dialog] = useState<Box | null>(null),
    [name, rename] = useState(''),
    [link, style] = useState<Edge>();
  const [grant, visit] = useState<Grant>(),
    [invite, inviteNote] = useState<Note>(),
    [code, display] = useState(''),
    [media, include] = useState(false),
    [role, permit] = useState('read');
  const [guides, guide] = useState<{ x?: number; y?: number }>({});
  const apiCall = useCallback(
    <T,>(action: string, data: object = {}) =>
      api<T>(action, { ...data, account }),
    [account, api]
  );
  const refresh = useCallback(async () => {
    if (pending.current) return;
    const result = await apiCall<Store>('boardRead');
    if (!alive.current || pending.current || result.rev < rev.current) return;
    if (result.rev !== rev.current || !rev.current) {
      rev.current = result.rev;
      latest.current = result.value;
      set(result.value);
      history.current = [];
      future.current = [];
    }
    members(result.joined);
    access(result.grants);
    load(false);
  }, [apiCall]);
  useEffect(() => {
    alive.current = true;
    const check = () => {
      if (!document.hidden)
        void refresh().catch(() => {
          load(false);
          error('Board unavailable. Reconnect to update its layout.');
        });
    };
    check();
    const t = setInterval(check, 15000);
    window.addEventListener('online', check);
    window.addEventListener('desk-board-refresh', check);
    return () => {
      alive.current = false;
      clearInterval(t);
      window.removeEventListener('online', check);
      window.removeEventListener('desk-board-refresh', check);
    };
  }, [refresh, error]);
  const board = layout.boards.find((b) => b.id === area) || layout.boards[0];
  const rows = notes.filter(
    (n) => (layout.nodes[n.id]?.board || 'inbox') === board.id
  );
  const {
    canvas,
    view: scroll,
    current: camera,
    edge: glide,
    go,
    magnify
  } = useNoteCamera(
    account + '.' + board.id,
    mode === 'Board' && active,
    !!wire
  );
  const zoom = scroll.z;
  const defaultRect = (i: number): Rect => ({
    board: 'inbox',
    x: 24 + 294 * (i % 3),
    y: 24 + 252 * Math.floor(i / 3),
    w: 270,
    h: 238,
    z: i + 1,
    lane: 0,
    locked: false
  });
  const ordered = all
    .filter((n) => !n.deleted)
    .slice()
    .sort((a, b) => a.updated - b.updated || a.id.localeCompare(b.id));
  function rect(id: string, w = layout) {
    return (
      w.nodes[id] ||
      defaultRect(
        Math.max(
          0,
          ordered.findIndex((n) => n.id === id)
        )
      )
    );
  }
  function change(next: Layout, remember = true) {
    if (remember) {
      history.current = [...history.current.slice(-29), latest.current];
      future.current = [];
    }
    latest.current = next;
    set(next);
    pending.current++;
    chain.current = chain.current.then(async () => {
      try {
        const saved = await apiCall<Store>('boardSave', {
          base: rev.current,
          value: next
        });
        rev.current = saved.rev;
      } catch {
        if (alive.current)
          error('Layout could not be saved. Reloading the latest board.');
        rev.current = -1;
      } finally {
        pending.current--;
        if (rev.current < 0 && !pending.current && alive.current)
          void refresh();
      }
    });
  }
  function assign(changes: Record<string, Rect>) {
    const nodes = {
      ...Object.fromEntries(
        ordered.map((n) => [n.id, rect(n.id, latest.current)])
      ),
      ...latest.current.nodes,
      ...changes
    };
    change({
      ...latest.current,
      nodes,
      edges: latest.current.edges.filter(
        (e) => nodes[e.a]?.board === nodes[e.b]?.board
      )
    });
  }
  const update = (id: string, patch: Partial<Rect>) =>
    assign({ [id]: { ...rect(id, latest.current), ...patch } });
  const reset = (id: string) => {
    guide({});
    choose(id);
    select([]);
    connect('');
    if (mode !== 'Board') canvas.current?.scrollTo(0, 0);
  };
  function undo(reverse = false) {
    const list = reverse ? future : history;
    const prev = list.current.pop();
    if (!prev) return;
    (reverse ? history : future).current.push(latest.current);
    change(prev, false);
  }
  const limit =
    Math.max(1, ...Object.values(layout.nodes).map((n) => n.z), all.length) + 1;
  const boxes = rows.map((n) => rect(n.id));
  const left = Math.min(...boxes.map((b) => b.x)),
    top = Math.min(...boxes.map((b) => b.y));
  const right = Math.max(...boxes.map((b) => b.x + b.w)),
    bottom = Math.max(...boxes.map((b) => b.y + b.h));
  const x0 = Math.min(left - 24, scroll.x / zoom),
    y0 = Math.min(top - 24, scroll.y / zoom);
  const world = {
    w: Math.max(right + 24, (scroll.x + scroll.w) / zoom) - x0,
    h: Math.max(bottom + 24, (scroll.y + scroll.h) / zoom) - y0
  };
  const fit = () => {
    if (!boxes.length) return go({ ...scroll, x: 0, y: 0, z: 1 });
    const z = Math.min(
      1,
      (scroll.w - 56) / Math.max(1, right - left),
      (scroll.h - 104) / Math.max(1, bottom - top)
    );
    go({
      ...scroll,
      z,
      x: ((left + right) * z) / 2 - scroll.w / 2,
      y: ((top + bottom) * z) / 2 - (scroll.h - 48) / 2
    });
  };
  function pointer(
    e: React.PointerEvent,
    move: (x: number, y: number) => void,
    done: () => void,
    cancel: () => void
  ) {
    const el = e.currentTarget as HTMLElement;
    e.preventDefault();
    el.setPointerCapture(e.pointerId);
    const threshold = e.pointerType === 'touch' ? 9 : 5;
    let dragging = false;
    el.onpointermove = (ev) => {
      if (ev.pointerId !== e.pointerId) return;
      if (
        !dragging &&
        Math.hypot(ev.clientX - e.clientX, ev.clientY - e.clientY) < threshold
      )
        return;
      dragging = true;
      canvas.current?.classList.add('nw-handling');
      const apply = () =>
        move(
          ev.clientX - e.clientX + camera.current.x - scroll.x,
          ev.clientY - e.clientY + camera.current.y - scroll.y
        );
      apply();
      glide.current(ev.clientX, ev.clientY, apply);
    };
    const clear = () => {
      const b = canvas.current?.getBoundingClientRect();
      if (b) glide.current(b.left + b.width / 2, b.top + b.height / 2);
      canvas.current?.classList.remove('nw-handling');
      el.onpointerup = null;
      el.onpointermove = null;
      el.onpointercancel = null;
      el.onlostpointercapture = null;
    };
    el.onpointerup = () => {
      clear();
      done();
    };
    el.onpointercancel = el.onlostpointercapture = () => {
      clear();
      cancel();
    };
  }
  function drag(e: React.PointerEvent, n: Note, resize = false) {
    if (e.button !== 0 || mode !== 'Board' || wire || loading) return;
    e.stopPropagation();
    const base = latest.current,
      r = rect(n.id, base);
    if (e.shiftKey || e.ctrlKey || e.metaKey) {
      select(
        selection.includes(n.id)
          ? selection.filter((id) => id !== n.id)
          : [...selection, n.id]
      );
      return;
    }
    const ids = !resize && selection.includes(n.id) ? selection : [n.id];
    select(ids);
    if (r.locked) return;
    let moved = false,
      next = base;
    pointer(
      e,
      (dx, dy) => {
        moved = true;
        const nodes = {
          ...Object.fromEntries(ordered.map((n) => [n.id, rect(n.id, base)])),
          ...base.nodes
        };
        let x = dx / zoom,
          y = dy / zoom;
        if (snap) {
          x = Math.round((r.x + x) / 12) * 12 - r.x;
          y = Math.round((r.y + y) / 12) * 12 - r.y;
        }
        const lines: { x?: number; y?: number } = {};
        if (snap && !resize)
          for (const other of rows) {
            if (ids.includes(other.id)) continue;
            const q = rect(other.id, base);
            if (Math.abs(r.x + x - q.x) <= 6) {
              x = q.x - r.x;
              lines.x = q.x;
            }
            if (Math.abs(r.y + y - q.y) <= 6) {
              y = q.y - r.y;
              lines.y = q.y;
            }
          }
        guide(lines);
        for (const id of ids) {
          const start = rect(id, base);
          if (start.locked) continue;
          nodes[id] = resize
            ? {
                ...start,
                w: clamp(start.w + x, 208, 1800),
                h: clamp(start.h + y, 142, 1800)
              }
            : {
                ...start,
                x: start.x + x,
                y: start.y + y,
                z: limit
              };
        }
        next = { ...base, nodes };
        set(next);
      },
      () => {
        guide({});
        if (moved) change(next);
      },
      () => {
        guide({});
        set(base);
      }
    );
  }
  function edge(a: string, b: string) {
    if (a !== b) {
      style({ id: uid(), a, b, style: 'curve', label: '', color: '#515ecc' });
      dialog('edge');
    }
    connect('');
  }
  const actions =
    (kind: Command, note?: Note) => (e: React.MouseEvent<HTMLButtonElement>) =>
      show({ at: e.currentTarget, kind, note });
  function popup(label: Box, value = '') {
    rename(value);
    display('');
    dialog(label);
  }
  function share(n?: Note) {
    inviteNote(n);
    include(false);
    permit('read');
    popup('invite');
  }
  async function create(
    n: Note,
    at: Partial<Rect>,
    source?: Note,
    file?: File
  ) {
    const id = uid(),
      { text, link, title, tone, pinned, font, size, design } = n;
    if (file) await files.addLocal(account, id, file, file.name);
    if (source) await files.copyLocal(account, source.id, id);
    let saved = false;
    try {
      const result = await apiCall<{ note: Note }>('save', {
        id,
        base: 0,
        op: uid(),
        patch: {
          text,
          title,
          tone,
          pinned,
          font,
          size,
          design: { ...design, remind: 0 },
          link
        }
      });
      saved = true;
      return result.note;
    } catch (err) {
      await files.clearNote(account, id);
      throw err;
    } finally {
      if (saved) {
        assign({
          [id]: {
            ...defaultRect(rows.length),
            board: board.id,
            z: limit,
            ...at
          }
        });
        await pull();
      }
    }
  }
  const [batch, rememberDrop] = useState<Note[]>([]);
  const [excerpt, clip] = useState('');
  const hint = useRef<HTMLDivElement>(null);
  const expiration = useRef<number>();
  const laneDrag = useRef('');
  const hideHint = () => {
    clearTimeout(expiration.current);
    if (hint.current) hint.current.hidden = true;
  };
  useEffect(() => {
    const reset = () => {
      hideHint();
      laneDrag.current = '';
    };
    const selected = () => {
      const selection = window.getSelection();
      const node = selection?.anchorNode;
      const container = (
        node instanceof Element ? node : node?.parentElement
      )?.closest('.nw .dn-body,.nw .nw-writing');
      clip(
        container && container.contains(selection?.focusNode ?? null)
          ? selection?.toString().trim() || ''
          : ''
      );
    };
    // Text from other Desk controls also originates in this document.
    // Mark it so the board only creates notes from external drags.
    const mark = (e: DragEvent) => {
      if (
        e.dataTransfer &&
        !(e.target as Element)?.closest?.('.nw-grab[draggable=true]')
      )
        e.dataTransfer.setData('application/x-desk-internal', '1');
    };
    document.addEventListener('dragstart', mark, true);
    document.addEventListener('selectionchange', selected);
    window.addEventListener('blur', reset);
    document.addEventListener('dragend', reset);
    return () => {
      clearTimeout(expiration.current);
      document.removeEventListener('dragstart', mark, true);
      document.removeEventListener('selectionchange', selected);
      window.removeEventListener('blur', reset);
      document.removeEventListener('dragend', reset);
    };
  }, []);
  const internalType = 'application/x-desk-note';
  function kind(e: React.DragEvent) {
    const t = e.dataTransfer.types;
    if (
      loading ||
      laneDrag.current ||
      t.includes(internalType) ||
      t.includes('application/x-desk-internal') ||
      (e.target as Element).closest(
        '.nw-writing,dialog,[contenteditable=true],input,textarea'
      )
    )
      return '';
    return t.includes('Files')
      ? 'file'
      : t.includes('text/uri-list')
        ? 'link'
        : t.includes('text/plain')
          ? 'text'
          : '';
  }
  function over(e: React.DragEvent) {
    e.preventDefault();
    const type = kind(e);
    e.dataTransfer.dropEffect = laneDrag.current
      ? 'move'
      : type
        ? 'copy'
        : 'none';
    const el = hint.current;
    if (!type || !el) return hideHint();
    clearTimeout(expiration.current);
    expiration.current = window.setTimeout(hideHint, 600);
    el.hidden = false;
    el.style.left =
      Math.max(6, Math.min(innerWidth - 220, e.clientX + 14)) + 'px';
    el.style.top =
      Math.max(6, Math.min(innerHeight - 52, e.clientY + 16)) + 'px';
    el.querySelector('span')!.textContent = 'New note from ' + type;
  }
  async function undoDrop() {
    const items = batch;
    rememberDrop([]);
    try {
      for (const n of items)
        await apiCall('save', {
          id: n.id,
          base: n.rev,
          op: uid(),
          patch: { deleted: true }
        });
    } catch {
      error('A dropped note has changed. Check the board before removing it.');
    } finally {
      await pull();
    }
  }
  async function drop(e: React.DragEvent, lane?: number) {
    e.preventDefault();
    hideHint();
    if (e.dataTransfer.types.includes('application/x-desk-internal')) return;
    const id = e.dataTransfer.getData(internalType);
    if (laneDrag.current || id) {
      if (
        id === laneDrag.current &&
        uuid.test(id) &&
        lane !== undefined &&
        rows.some((n) => n.id === id) &&
        !rect(id).locked
      )
        update(id, { lane });
      laneDrag.current = '';
      return;
    }
    if (!kind(e)) return;
    const created: Note[] = [];
    const b = e.currentTarget.getBoundingClientRect();
    const x = (scroll.x + e.clientX - b.left) / zoom - 20,
      y = (scroll.y + e.clientY - b.top) / zoom - 18;
    const imgs = Array.from(e.dataTransfer.files),
      text =
        e.dataTransfer.getData('text/uri-list') ||
        e.dataTransfer.getData('text/plain');
    try {
      if (imgs.length)
        for (const [i, file] of imgs.entries())
          created.push(
            await create(
              { ...fresh(), title: file.name.slice(0, 120) },
              { x: x + i * 24, y: y + i * 24, lane: lane || 0 },
              undefined,
              file
            )
          );
      else if (text.trim())
        created.push(
          await create(
            { ...fresh(), text: text.slice(0, 12000) },
            { x, y, lane: lane || 0 }
          )
        );
    } catch {
      error('Could not add this item. Check file size and available space.');
    } finally {
      if (created.length) rememberDrop(created);
    }
  }
  function placement() {
    const cols = Math.max(1, Math.floor(scroll.w / zoom / 294)),
      spaces = cols * Math.max(1, Math.floor(scroll.h / zoom / 258));
    for (let i = 0; i < Math.min(spaces, 400); i++) {
      const x = scroll.x / zoom + 24 + 294 * (i % cols),
        y = scroll.y / zoom + 24 + 258 * Math.floor(i / cols);
      if (
        !boxes.some(
          (b) =>
            x < b.x + b.w && x + 270 > b.x && y < b.y + b.h && y + 238 > b.y
        )
      )
        return { x, y };
    }
    return {
      x: (scroll.x + scroll.w / 2) / zoom - 135,
      y: (scroll.y + scroll.h / 2) / zoom - 119
    };
  }
  const pendingNew = useRef<{ id: string; rect: Rect }>();
  const add = (lane = 0) => {
    const n = fresh();
    pendingNew.current = {
      id: n.id,
      rect: {
        ...defaultRect(rows.length),
        board: board.id,
        ...placement(),
        lane,
        z: limit
      }
    };
    open(n);
  };
  useEffect(() => {
    const p = pendingNew.current;
    if (p && all.some((n) => n.id === p.id)) {
      pendingNew.current = undefined;
      assign({ [p.id]: p.rect });
    }
  });
  function card(n: Note) {
    const r = rect(n.id),
      selected = selection.includes(n.id);
    const style: React.CSSProperties =
      mode === 'Board'
        ? { left: r.x, top: r.y, width: r.w, height: r.h, zIndex: r.z }
        : {};
    return (
      <article
        key={n.id}
        data-tone={n.tone}
        style={{
          ...style,
          ...paper.notePaint(n.tone),
          backgroundColor:
            'color-mix(in srgb,var(--paper) ' +
            (n.design?.alpha || 1) * 100 +
            '%,transparent)'
        }}
        data-selected={selected || wire === n.id}
        data-note-id={n.id}
        onClickCapture={(e) => {
          if (wire) {
            e.stopPropagation();
            e.preventDefault();
            edge(wire, n.id);
          }
        }}
      >
        <header className="nw-head">
          <button
            className="nw-grab"
            draggable={mode === 'Kanban' && !r.locked}
            onDragStart={(e) => {
              laneDrag.current = n.id;
              e.dataTransfer.effectAllowed = 'move';
              e.dataTransfer.setData(internalType, n.id);
            }}
            title={
              r.locked ? 'Position locked' : 'Drag to move · Shift to select'
            }
            onPointerDown={(e) => drag(e, n)}
            onClick={(e) => {
              if (e.detail === 0) open(n);
            }}
          >
            {r.locked ? (
              <LockOutlined />
            ) : (
              mode !== 'Grid' && <span className="nw-dots" />
            )}
            <strong>
              {paper.name(n) === n.text.trim()
                ? n.link
                  ? 'Web note'
                  : 'Quick note'
                : paper.name(n)}
            </strong>
          </button>
          <Action
            name={n.pinned ? 'Unpin' : 'Pin'}
            onClick={() => save(n, { pinned: !n.pinned })}
          >
            {n.pinned ? <PushPinRounded /> : <PushPinOutlined />}
          </Action>
          <Action name="Card options" onClick={actions('actions', n)}>
            <MoreHorizRounded />
          </Action>
        </header>
        <CardContent
          note={n}
          account={account}
          api={api}
          pull={pull}
          save={save}
          error={error}
        />
        <footer>
          <small>
            {n.design?.tags ||
              (n.link
                ? new URL(n.link.origin).hostname
                : n.design?.remind
                  ? new Date(n.design.remind).toLocaleString()
                  : '')}
          </small>
          <Action name="Edit note" onClick={() => open(n)}>
            <EditOutlined />
          </Action>
          {mode === 'Board' && (
            <Action
              name="Connect notes"
              pressed={wire === n.id}
              onClick={() => connect(wire === n.id ? '' : n.id)}
            >
              <LinkRounded />
            </Action>
          )}
          <Action
            name={local ? 'Move to trash' : 'Move to trash everywhere'}
            onClick={() => save(n, { deleted: true })}
          >
            <DeleteOutlineRounded />
          </Action>
          {mode === 'Board' && !r.locked && (
            <button
              className="nw-resize"
              aria-label="Resize note"
              onPointerDown={(e) => drag(e, n, true)}
              onKeyDown={(e) => {
                if (e.key.startsWith('Arrow')) {
                  e.preventDefault();
                  update(n.id, {
                    w: clamp(
                      r.w +
                        (e.key === 'ArrowRight'
                          ? 12
                          : e.key === 'ArrowLeft'
                            ? -12
                            : 0),
                      208,
                      1800
                    ),
                    h: clamp(
                      r.h +
                        (e.key === 'ArrowDown'
                          ? 12
                          : e.key === 'ArrowUp'
                            ? -12
                            : 0),
                      142,
                      1800
                    )
                  });
                }
              }}
            />
          )}
        </footer>
      </article>
    );
  }
  const target = menu?.note;
  function item(
    label: string,
    icon: React.ReactNode,
    fn: () => unknown,
    selected = false
  ) {
    return (
      <MenuItem
        key={label}
        selected={selected}
        onClick={() => {
          show(null);
          void Promise.resolve()
            .then(fn)
            .catch(() => error('Could not save this change.'));
        }}
      >
        {icon}
        {label}
      </MenuItem>
    );
  }
  function sub(kind: Command) {
    if (menu) show({ ...menu, kind });
  }
  function commands(n: Note) {
    const r = rect(n.id);
    return [
      item('Edit note', <EditOutlined />, () => open(n)),
      item('Duplicate', <ContentCopyRounded />, () =>
        create(n, { ...r, x: r.x + 22, y: r.y + 22, z: limit }, n)
      ),
      item('Move to board', <DriveFileMoveOutlined />, () => sub('move')),
      item('Copy to board', <ContentCopyRounded />, () => sub('copy')),
      mode === 'Kanban' &&
        item('Move to column', <ViewKanbanOutlined />, () => sub('lanes')),
      mode === 'Board' &&
        item(
          r.locked ? 'Unlock position' : 'Lock position',
          <LockOutlined />,
          () => update(n.id, { locked: !r.locked })
        ),
      mode === 'Board' &&
        item('Bring to front', <LayersOutlined />, () =>
          update(n.id, { z: limit })
        ),
      mode === 'Board' &&
        item('Send to back', <LayersOutlined />, () =>
          update(n.id, {
            z: Math.min(0, ...Object.values(layout.nodes).map((v) => v.z)) - 1
          })
        ),
      item('Start focus timer', <TimerOutlined />, () => {
        sessionStorage.setItem(
          'desk.note.focus',
          JSON.stringify({ account, id: n.id, at: Date.now() })
        );
        location.hash = 'timer';
      }),
      item('Send to To-Do', <PlaylistAddCheckRounded />, async () => {
        const tasks = n.text
          .split('\n')
          .filter((t) => /^(?:- )?\[ \] .+/.test(t))
          .map((t) => t.replace(/^(?:- )?\[ \] /, ''));
        if (
          !confirm(
            'Create ' +
              (tasks.length || 1) +
              ' task(s) in ' +
              (local ? 'local' : 'synced') +
              ' To-Do?'
          )
        )
          return;
        for (const title of tasks.length ? tasks : [paper.name(n)])
          await api(
            'save',
            {
              account,
              id: uid(),
              op: uid(),
              base: 0,
              patch: {
                title: title.trim().slice(0, 350),
                due: '',
                list: 'Personal',
                starred: false,
                done: false,
                deleted: false,
                steps: [],
                spent: 0,
                timer: null
              }
            },
            '/api/tasks'
          );
        location.hash = 'tasks';
      }),
      !local && item('Share access', <ShareOutlined />, () => share(n)),
      item('Delete note', <DeleteOutlineRounded />, () =>
        save(n, { deleted: true })
      )
    ];
  }
  async function submit() {
    const value = name.trim();
    if (box === 'new' && value) {
      const b = makeBoard(uid(), value);
      change({ ...layout, boards: [...layout.boards, b] });
      reset(b.id);
    }
    if (box === 'name' && value)
      change({
        ...layout,
        boards: layout.boards.map((b) =>
          b.id === board.id ? { ...b, name: value } : b
        )
      });
    if (box === 'lane' && value)
      change({
        ...layout,
        boards: layout.boards.map((b) =>
          b.id === board.id ? { ...b, lanes: [...b.lanes, value] } : b
        )
      });
    if (box === 'edge' && link)
      change({
        ...layout,
        nodes: {
          ...layout.nodes,
          [link.a]: rect(link.a),
          [link.b]: rect(link.b)
        },
        edges: [...layout.edges.filter((e) => e.id !== link.id), link]
      });
    if (box === 'invite') {
      const res = await apiCall<{ code: string }>('boardInvite', {
        board: board.id,
        note: invite?.id,
        role,
        media
      });
      display(res.code);
      await refresh();
      return;
    }
    if (box === 'join') {
      const [owner, id, secret] = value.split('.');
      const g = await apiCall<Grant>('boardJoin', {
        owner,
        grant: id,
        code: secret
      });
      await refresh();
      visit(g);
    }
    dialog(null);
  }
  function perform(fn: () => Promise<unknown>) {
    void fn().catch(() =>
      error('Check your access and connection, then try again.')
    );
  }
  useEffect(() => {
    if (!loading) localStorage.setItem('notes.area.' + account, board.id);
  }, [account, board.id, loading]);
  const [destination, readDestination] = useState(0);
  useEffect(() => {
    const reveal = () => {
      readDestination((n) => n + 1);
      void refresh().catch(() => {});
    };
    const wait = window.setInterval(() => {
      const raw = sessionStorage.getItem('board.destination');
      if (!raw || !active || document.hidden) return;
      const pending = JSON.parse(raw);
      if (Date.now() - pending.at > 30000) {
        sessionStorage.removeItem('board.destination');
        return;
      }
      if (pending.account === account) {
        reveal();
        void pull();
      }
    }, 1500);
    window.addEventListener('desk-board-open', reveal);
    return () => {
      clearInterval(wait);
      window.removeEventListener('desk-board-open', reveal);
    };
  }, [refresh, active, account, pull]);
  useEffect(() => {
    if (!active || loading) return;
    const raw = sessionStorage.getItem('board.destination');
    if (!raw) return;
    const dest = JSON.parse(raw);
    if (dest.account !== account || Date.now() - dest.at > 30000) return;
    const id = dest.id;
    if (!id) {
      sessionStorage.removeItem('board.destination');
      return;
    }
    if (!notes.some((n) => n.id === id)) return;
    const r = rect(id);
    if (dest.board && r.board !== dest.board && Date.now() - dest.at < 10000)
      return;
    if (board.id !== r.board) {
      choose(r.board);
      return;
    }
    if (mode !== 'Board') {
      switchMode('Board');
      return;
    }
    if (!scroll.w || !scroll.h) return;
    const el = canvas.current?.querySelector<HTMLElement>(
      'article[data-note-id="' + CSS.escape(id) + '"]'
    );
    if (!el) return;
    sessionStorage.removeItem('board.destination');
    const z = Math.min(zoom, (scroll.w - 36) / r.w, (scroll.h - 80) / r.h);
    go({
      ...scroll,
      z,
      x: (r.x + r.w / 2) * z - scroll.w / 2,
      y: (r.y + r.h / 2) * z - (scroll.h - 40) / 2
    });
    select([id]);
    el.querySelector('button')?.focus({ preventScroll: true });
    canvas.current?.scrollIntoView({ block: 'nearest' });
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches)
      el.animate(
        [
          { boxShadow: '0 0 0 5px #5363ff99' },
          { boxShadow: '0 0 0 14px #5363ff00' }
        ],
        { duration: 700, iterations: 2 }
      );
  }, [
    destination,
    active,
    account,
    board.id,
    layout,
    loading,
    mode,
    notes,
    scroll
  ]);
  if (!active) return null;
  return (
    <div
      className={'nw' + (full ? ' nw-full' : '')}
      onDragStartCapture={(e) => {
        if (
          mode === 'Kanban' &&
          (e.target as Element).matches('.nw-grab[draggable=true]')
        )
          return;
        e.preventDefault();
        e.stopPropagation();
      }}
      onDragLeave={(e) => {
        if (
          !e.relatedTarget ||
          !e.currentTarget.contains(e.relatedTarget as Node)
        )
          hideHint();
      }}
      onDropCapture={hideHint}
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          hideHint();
          connect('');
          select([]);
          enlarge(false);
        }
      }}
    >
      <div hidden className="nw-feedback" ref={hint}>
        <AddRounded />
        <span />
      </div>
      <Snackbar
        open={!!batch.length}
        autoHideDuration={7000}
        key={batch[0]?.id || ''}
        onClose={(_, why) => {
          if (why !== 'clickaway') rememberDrop([]);
        }}
        message={
          batch.length === 1 ? 'Note added' : batch.length + ' notes added'
        }
        action={
          <Button sx={{ color: 'inherit' }} onClick={() => void undoDrop()}>
            Undo
          </Button>
        }
      />
      {excerpt && (
        <button
          className="nw-excerpt"
          onPointerDown={(e) => e.preventDefault()}
          onClick={() => {
            const text = excerpt.slice(0, 12000);
            clip('');
            window.getSelection()?.removeAllRanges();
            perform(async () =>
              rememberDrop([await create({ ...fresh(), text }, placement())])
            );
          }}
        >
          <AddRounded />
          Create note from selection
        </button>
      )}
      <div className="nw-tools">
        <button className="nw-name" onClick={actions('boards')}>
          <DashboardOutlined />
          {board.name}
          <ExpandMoreRounded />
        </button>
        <div className="nw-modes">
          {(['Board', 'Grid', 'Kanban'] as const).map((v, i) => (
            <Action
              key={v}
              name={v}
              pressed={mode === v}
              onClick={() => {
                switchMode(v);
                connect('');
                select([]);
              }}
            >
              {
                [
                  <DashboardOutlined key="b" />,
                  <GridViewRounded key="g" />,
                  <ViewKanbanOutlined key="k" />
                ][i]
              }
            </Action>
          ))}
        </div>
        <div className="nw-end">
          {mode === 'Board' && (
            <>
              <Action
                name="Undo layout"
                disabled={!history.current.length}
                onClick={() => undo()}
              >
                <UndoRounded />
              </Action>
              <Action
                name="Redo layout"
                disabled={!future.current.length}
                onClick={() => undo(true)}
              >
                <RedoRounded />
              </Action>
            </>
          )}
          {!local && (
            <Action name="Sharing and access" onClick={() => popup('share')}>
              <GroupOutlined />
            </Action>
          )}
          <Action name="Board options" onClick={actions('area')}>
            <MoreHorizRounded />
          </Action>
          <Action
            name={full ? 'Exit expanded board' : 'Expand board'}
            onClick={() => enlarge(!full)}
          >
            {full ? <CloseFullscreenRounded /> : <OpenInFullRounded />}
          </Action>
          <button
            className="nw-add"
            onClick={() => add()}
            aria-label="New note"
            disabled={loading}
          >
            <AddRounded />
            <span>New note</span>
          </button>
        </div>
      </div>
      {wire && (
        <button className="nw-call" onClick={() => connect('')}>
          Choose a note to connect <CloseRounded />
        </button>
      )}
      <div
        className={'nw-work nw-' + mode}
        data-surface={board.background}
        style={
          mode === 'Board'
            ? {
                backgroundPosition: -scroll.x + 'px ' + -scroll.y + 'px',
                backgroundSize:
                  Math.max(5, (board.background === 'dots' ? 18 : 24) * zoom) +
                  'px ' +
                  Math.max(5, (board.background === 'dots' ? 18 : 24) * zoom) +
                  'px'
              }
            : undefined
        }
      >
        {mode === 'Kanban' ? (
          <div className="nw-columns dn-grid">
            {board.lanes.map((lane, i) => (
              <section
                key={i}
                onDragOver={over}
                onDrop={(e) => void drop(e, i)}
              >
                <div>
                  <b>{lane}</b>
                  <small>
                    {rows.filter((n) => rect(n.id).lane === i).length}
                  </small>
                  <Action name={'Add to ' + lane} onClick={() => add(i)}>
                    <AddRounded />
                  </Action>
                </div>
                {rows.filter((n) => rect(n.id).lane === i).map(card)}
              </section>
            ))}
          </div>
        ) : (
          <div
            className="nw-canvas"
            ref={canvas}
            onClick={(e) => {
              if (!(e.target as Element).closest('article,g,button')) {
                select([]);
                connect('');
              }
            }}
            onDragOver={over}
            onDrop={(e) => void drop(e)}
          >
            <div>
              <div
                className="dn-grid"
                style={
                  mode === 'Board'
                    ? {
                        width: 1,
                        height: 1,
                        transform:
                          'translate3d(' +
                          -scroll.x +
                          'px,' +
                          -scroll.y +
                          'px,0) scale(' +
                          zoom +
                          ')',
                        transformOrigin: '0 0'
                      }
                    : {}
                }
              >
                {mode === 'Board' && (
                  <svg
                    className="nw-lines"
                    width="1"
                    height="1"
                    style={{ overflow: 'visible' }}
                  >
                    {layout.edges
                      .filter(
                        (e) =>
                          rows.some((n) => n.id === e.a) &&
                          rows.some((n) => n.id === e.b)
                      )
                      .map((e) => (
                        <Connector
                          key={e.id}
                          e={e}
                          a={rect(e.a)}
                          b={rect(e.b)}
                          select={() => {
                            style(e);
                            dialog('edge');
                          }}
                        />
                      ))}
                    {guides.x !== undefined && (
                      <path
                        stroke="#5666dc"
                        strokeDasharray="4 4"
                        d={'M' + guides.x + ' ' + y0 + 'v' + world.h}
                      />
                    )}
                    {guides.y !== undefined && (
                      <path
                        stroke="#5666dc"
                        strokeDasharray="4 4"
                        d={'M' + x0 + ' ' + guides.y + 'h' + world.w}
                      />
                    )}
                  </svg>
                )}
                {rows.map(card)}
              </div>
            </div>
          </div>
        )}
        {!rows.length && mode !== 'Kanban' && (
          <div className="dn-empty nw-empty">
            <button onClick={() => add()} aria-label="Create first sticky note">
              <AddRounded />
            </button>
            <b>
              {all.some((n) => !n.deleted)
                ? 'No notes in this view'
                : 'Your first note'}
            </b>
            <span>Drop an image or add a note</span>
          </div>
        )}
        {mode === 'Board' && (
          <>
            <div className="nw-zoom">
              <Action
                name="Snap to grid"
                pressed={snap}
                onClick={() => snapTo(!snap)}
              >
                <Grid4x4Rounded />
              </Action>
              <Action name="Zoom out" onClick={() => magnify(zoom / 1.2)}>
                <ZoomOutRounded />
              </Action>
              <button className="nw-percent" onClick={() => magnify(1)}>
                {zoom < 0.01 ? '<1' : Math.round(zoom * 100)}%
              </button>
              <Action name="Zoom in" onClick={() => magnify(zoom * 1.2)}>
                <ZoomInRounded />
              </Action>
              <Action name="Fit all notes" onClick={fit}>
                <CenterFocusStrongRounded />
              </Action>
            </div>
            {!!rows.length && (
              <svg
                className="nw-mini"
                aria-label="Board overview"
                viewBox={x0 + ' ' + y0 + ' ' + world.w + ' ' + world.h}
                preserveAspectRatio="none"
                onClick={(e) => {
                  const b = e.currentTarget.getBoundingClientRect();
                  go({
                    ...scroll,
                    x:
                      (x0 + ((e.clientX - b.x) / b.width) * world.w) * zoom -
                      scroll.w / 2,
                    y:
                      (y0 + ((e.clientY - b.y) / b.height) * world.h) * zoom -
                      scroll.h / 2
                  });
                }}
              >
                {rows.map((n) => {
                  const r = rect(n.id);
                  return (
                    <rect
                      key={n.id}
                      x={r.x}
                      y={r.y}
                      width={r.w}
                      height={r.h}
                      rx="12"
                      fill={paper.noteTones[n.tone].band}
                    />
                  );
                })}
                <rect
                  x={scroll.x / zoom}
                  y={scroll.y / zoom}
                  width={scroll.w / zoom}
                  height={scroll.h / zoom}
                  fill="#5363cb11"
                  stroke="#5363cb"
                  strokeWidth="2"
                  vectorEffect="non-scaling-stroke"
                />
              </svg>
            )}
          </>
        )}
      </div>
      <Menu
        open={!!menu}
        anchorEl={menu?.at}
        onClose={() => show(null)}
        className="nw-menu"
      >
        {menu?.kind === 'boards' &&
          layout.boards.map((b) =>
            item(
              b.name,
              <DashboardOutlined />,
              () => reset(b.id),
              b.id === board.id
            )
          )}
        {menu?.kind === 'boards' &&
          item('New board', <AddRounded />, () => popup('new'))}
        {menu?.kind === 'boards' &&
          joined.map((g) => item(g.name, <GroupOutlined />, () => visit(g)))}
        {menu?.kind === 'area' &&
          item('Rename board', <EditOutlined />, () =>
            popup('name', board.name)
          )}
        {menu?.kind === 'area' &&
          item('Background', <WallpaperOutlined />, () => sub('view'))}
        {menu?.kind === 'area' &&
          mode === 'Kanban' &&
          board.lanes.length < 12 &&
          item('Add column', <AddRounded />, () => popup('lane'))}
        {menu?.kind === 'area' &&
          item('Back up local files', <FileDownloadOutlined />, () =>
            files.backup([account], all)
          )}
        {menu?.kind === 'view' &&
          ['dots', 'plain', 'grid', 'warm', 'blue', 'night'].map((v) =>
            item(
              v[0].toUpperCase() + v.slice(1),
              <WallpaperOutlined />,
              () =>
                change({
                  ...layout,
                  boards: layout.boards.map((b) =>
                    b.id === board.id ? { ...b, background: v } : b
                  )
                }),
              board.background === v
            )
          )}
        {menu?.kind === 'actions' && target && commands(target)}
        {(menu?.kind === 'move' || menu?.kind === 'copy') &&
          target &&
          layout.boards.map((b) =>
            item(
              b.name,
              <DashboardOutlined />,
              () =>
                menu.kind === 'move'
                  ? update(target.id, { board: b.id, lane: 0, x: 24, y: 24 })
                  : create(
                      target,
                      { board: b.id, lane: 0, x: 24, y: 24 },
                      target
                    ),
              b.id === board.id
            )
          )}
        {menu?.kind === 'lanes' &&
          target &&
          board.lanes.map((v, i) =>
            item(
              v,
              <ViewKanbanOutlined />,
              () => update(target.id, { lane: i }),
              rect(target.id).lane === i
            )
          )}
      </Menu>
      <Dialog
        open={!!box}
        onClose={() => dialog(null)}
        fullWidth
        maxWidth="xs"
        className="nw-dialog"
      >
        <DialogTitle>
          {
            (
              {
                new: 'New board',
                name: 'Rename board',
                edge: 'Connection',
                lane: 'New column',
                invite: invite ? 'Share note' : 'Share board',
                join: 'Join a shared board or note',
                share: 'Sharing and access'
              } as const
            )[box || 'name']
          }
        </DialogTitle>
        <DialogContent>
          {box && ['new', 'name', 'lane', 'join'].includes(box) && (
            <TextField
              autoFocus
              fullWidth
              margin="dense"
              label={box === 'join' ? 'Invitation code' : 'Name'}
              value={name}
              inputProps={{
                maxLength: box === 'join' ? 150 : box === 'lane' ? 32 : 48
              }}
              onChange={(e) => rename(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && name.trim()) perform(submit);
              }}
            />
          )}
          {box === 'edge' && link && (
            <>
              <TextField
                label="Label"
                size="small"
                margin="normal"
                fullWidth
                value={link.label}
                inputProps={{ maxLength: 60 }}
                onChange={(e) => style({ ...link, label: e.target.value })}
              />
              <div className="nw-choice">
                {['curve', 'line', 'dots'].map((v) => (
                  <Button
                    key={v}
                    variant={link.style === v ? 'contained' : 'text'}
                    onClick={() => style({ ...link, style: v })}
                  >
                    {v}
                  </Button>
                ))}
                <input
                  aria-label="Line colour"
                  type="color"
                  value={link.color}
                  onChange={(e) => style({ ...link, color: e.target.value })}
                />
              </div>
            </>
          )}
          {box === 'share' && (
            <>
              {board.id !== 'inbox' && (
                <Button startIcon={<ShareOutlined />} onClick={() => share()}>
                  Share {board.name}
                </Button>
              )}
              <Button
                startIcon={<InboxOutlined />}
                onClick={() => popup('join')}
              >
                Enter invitation code
              </Button>
              {board.id === 'inbox' && (
                <p>
                  Share individual notes from their menu. Create a separate
                  board to invite people to a collection.
                </p>
              )}
              {grants.map((g) => (
                <div key={g.id} className="nw-choice">
                  <span>
                    {g.name} · {g.role} · {g.joined ? 'Joined' : 'Invited'}
                  </span>
                  <Button
                    color="error"
                    onClick={() =>
                      perform(async () => {
                        await apiCall('boardRevoke', { grant: g.id });
                        await refresh();
                      })
                    }
                  >
                    Revoke
                  </Button>
                </div>
              ))}
              {joined.map((g) => (
                <div className="nw-choice" key={g.id}>
                  <Button
                    onClick={() => {
                      dialog(null);
                      visit(g);
                    }}
                  >
                    {g.name}
                  </Button>
                  <Button
                    onClick={() =>
                      perform(async () => {
                        await apiCall('boardLeave', { grant: g.id });
                        await refresh();
                      })
                    }
                  >
                    Leave
                  </Button>
                </div>
              ))}
            </>
          )}
          {box === 'invite' &&
            (code ? (
              <>
                <p>
                  One use within 24 hours. Send privately to someone with a Desk
                  account.
                </p>
                <TextField
                  fullWidth
                  label="Invitation code"
                  value={code}
                  onFocus={(e) => e.target.select()}
                />
                <Button onClick={() => navigator.clipboard.writeText(code)}>
                  Copy code
                </Button>
              </>
            ) : (
              <>
                <p>
                  {invite
                    ? 'Share the title, text and formatting of this note.'
                    : 'Share current and future notes on this board, including their text, arrangement and connections.'}
                </p>
                <div className="nw-choice">
                  {['read', 'edit'].map((v) => (
                    <Button
                      variant={v === role ? 'contained' : 'outlined'}
                      key={v}
                      onClick={() => permit(v)}
                    >
                      {v === 'read' ? 'View only' : 'Edit text and style'}
                    </Button>
                  ))}
                </div>
                <label>
                  <input
                    type="checkbox"
                    checked={media}
                    onChange={(e) => include(e.target.checked)}
                  />{' '}
                  Include current and future synced files
                </label>
              </>
            ))}
        </DialogContent>
        <DialogActions>
          {box === 'edge' &&
            link &&
            layout.edges.some((e) => e.id === link.id) && (
              <Button
                color="error"
                onClick={() => {
                  change({
                    ...layout,
                    edges: layout.edges.filter((e) => e.id !== link.id)
                  });
                  dialog(null);
                }}
              >
                Remove
              </Button>
            )}
          <Button onClick={() => dialog(null)}>Close</Button>
          {box && box !== 'share' && !code && (
            <Button
              variant="contained"
              disabled={!['edge', 'invite'].includes(box) && !name.trim()}
              onClick={() => perform(submit)}
            >
              {box === 'invite'
                ? 'Create code'
                : box === 'join'
                  ? 'Join'
                  : 'Save'}
            </Button>
          )}
        </DialogActions>
      </Dialog>
      {grant && (
        <Guest grant={grant} api={apiCall} close={() => visit(undefined)} />
      )}
    </div>
  );
}
type GuestNote = Note & { rect?: Rect };
type GuestBoard = {
  name: string;
  notes: GuestNote[];
  edges: Edge[];
  media: boolean;
};
function Guest({
  grant,
  api,
  close
}: {
  grant: Grant;
  api: <T>(action: string, data: object) => Promise<T>;
  close: () => void;
}) {
  const [board, set] = useState<GuestBoard>(),
    [n, edit] = useState<GuestNote>(),
    [problem, error] = useState(''),
    [media, files] = useState<Medium[]>([]);
  const refresh = useCallback(async () => {
    try {
      const result = await api<GuestBoard>('boardVisit', { grant: grant.id });
      set(result);
      edit((current) =>
        current && result.notes.some((item) => item.id === current.id)
          ? current
          : undefined
      );
    } catch {
      set(undefined);
      files([]);
      edit(undefined);
      error('This share is unavailable. Check your connection or access.');
    }
  }, [api, grant.id]);
  useEffect(() => {
    void refresh();
    const t = setInterval(() => void refresh(), 8000);
    return () => clearInterval(t);
  }, [refresh]);
  async function browse(id: string) {
    try {
      const data = { grant: grant.id, id };
      const result = await api<{ files: Medium[] }>('boardMedia', data);
      const items: Medium[] = [];
      for (const file of result.files) {
        const { bytes } = await api<{ bytes: string }>('boardMedia', {
          ...data,
          fileId: file.id
        });
        items.push({
          ...file,
          blob: new Blob(
            [Uint8Array.from(atob(bytes), (c) => c.charCodeAt(0))],
            { type: file.type }
          )
        });
      }
      files(items);
      if (!items.length) error('No synced files.');
    } catch {
      error('Could not load shared files.');
    }
  }
  const positions = Object.fromEntries(
    (board?.notes || []).map((item) => [item.id, item.rect])
  );
  const free = board?.notes.some((item) => item.rect);
  const guestRects = Object.values(positions).filter((r): r is Rect => !!r);
  const dx = 24 - Math.min(24, ...guestRects.map((r) => r.x)),
    dy = 24 - Math.min(24, ...guestRects.map((r) => r.y));
  return (
    <Dialog open fullWidth maxWidth="lg" className="nw-dialog" onClose={close}>
      <DialogTitle>
        {board?.name || grant.name} ·{' '}
        {grant.role === 'edit' ? 'Can edit' : 'View only'}
      </DialogTitle>
      <DialogContent>
        {problem && <p role="alert">{problem}</p>}
        {board && !n && (
          <div
            className={'nw nw-work ' + (free ? 'nw-Board' : 'nw-Grid')}
            style={{ overflow: 'auto', height: free ? '62vh' : 'auto' }}
          >
            <div
              className="dn-grid"
              style={{ position: 'relative', left: dx, top: dy }}
            >
              {free && (
                <svg
                  className="nw-lines"
                  width="100%"
                  height="100%"
                  style={{ overflow: 'visible' }}
                >
                  {board.edges.map((e) =>
                    positions[e.a] && positions[e.b] ? (
                      <Connector
                        key={e.id}
                        e={e}
                        a={positions[e.a]!}
                        b={positions[e.b]!}
                        select={() => {}}
                      />
                    ) : null
                  )}
                </svg>
              )}
              {board.notes.map((item) => (
                <article
                  key={item.id}
                  data-tone={item.tone}
                  style={{
                    ...paper.notePaint(item.tone),
                    ...(item.rect
                      ? {
                          left: item.rect.x,
                          top: item.rect.y,
                          width: item.rect.w,
                          height: item.rect.h,
                          zIndex: item.rect.z
                        }
                      : {})
                  }}
                >
                  <button
                    className="dn-body"
                    onClick={() => {
                      edit(item);
                      files([]);
                      error('');
                    }}
                  >
                    <b>{paper.name(item)}</b>
                    <br />
                    {item.text.replace(/\[\[media:[\da-f-]{36}\]\]/gi, '')}
                  </button>
                </article>
              ))}
            </div>
          </div>
        )}
        {n && (
          <>
            <TextField
              fullWidth
              margin="normal"
              label="Title"
              value={n.title}
              disabled={grant.role !== 'edit'}
              onChange={(e) => edit({ ...n, title: e.target.value })}
            />
            {grant.role === 'edit' && (
              <TextField
                fullWidth
                multiline
                minRows={4}
                label="Text"
                value={n.text}
                onChange={(e) => edit({ ...n, text: e.target.value })}
              />
            )}
            {grant.role === 'edit' && (
              <Button
                onClick={(e) =>
                  paper.chooseStyle(
                    e.currentTarget,
                    n,
                    { font: 'clean', size: 'regular' },
                    (style) => edit({ ...n, ...style }),
                    false,
                    true
                  )
                }
              >
                Text style
              </Button>
            )}
            <Preview note={n} items={media} account={grant.id} />
            {board?.media && (
              <Button onClick={() => void browse(n.id)}>
                View shared files
              </Button>
            )}
            {media.map(
              (f) =>
                f.blob && (
                  <Button
                    key={f.id}
                    onClick={() => {
                      const a = document.createElement('a');
                      a.download = f.name;
                      a.href = URL.createObjectURL(f.blob!);
                      a.click();
                      setTimeout(() => URL.revokeObjectURL(a.href), 30000);
                    }}
                  >
                    {f.name}
                  </Button>
                )
            )}
          </>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={n ? () => edit(undefined) : close}>
          {n ? 'Back' : 'Close'}
        </Button>
        {n && grant.role === 'edit' && (
          <Button
            variant="contained"
            onClick={async () => {
              try {
                await api('boardEdit', {
                  grant: grant.id,
                  id: n.id,
                  base: n.rev,
                  op: uid(),
                  patch: {
                    title: n.title,
                    text: n.text,
                    font: n.font,
                    size: n.size
                  }
                });
                edit(undefined);
                await refresh();
              } catch {
                error(
                  'This note changed or access ended. Copy your edits before going back.'
                );
              }
            }}
          >
            Save edits
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
}
