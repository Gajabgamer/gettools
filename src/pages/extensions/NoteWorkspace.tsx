import {Studio} from '../../voice/Studio';
import MicNoneOutlined from '@mui/icons-material/MicNoneOutlined';
import { templates, spots } from './boardTemplates';
import {
  applyInk,
  InkImage,
  InkEdit,
  InkLayer,
  type Ink,
  type Brush
} from './BoardInk';
import { withActivity } from '../../components/experience/activity';
import { BoardMedia, ImageTools, mediaOwner, mediaSize } from './BoardMedia';
import { web } from './noteLinks';
import {
  CropRounded,
  AspectRatioRounded,
  FitScreenOutlined,
  VisibilityOutlined
} from '@mui/icons-material';
import { ExistingNotes } from './ExistingNotes';
import { parseBackup } from '../desk/pilotBackup';
import { duplicateBoard, type Manage } from './boardLibrary';
import { BoardTiles, Today, DeskStart } from './DeskJourney';
import { Pending, EmptyState } from '../../components/experience/Feedback';
import { deskUrl, recentTimes } from './boardLocation';
import { today } from './todo/model';
import { BoardAnchor } from './BoardAnchor';
import './journey.css';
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
import { mountSurface, Medium, Design } from './noteCanvas';
import type { Note } from './DeskNotes';
import './note-workspace.css';
import './board.css';
import {
  Calendar,
  TaskWidget,
  useAgenda,
  Planner,
  matches
} from './BoardAgenda';
import { BoardFocus, FocusRequest } from './BoardFocus';
import { BoardExport } from './BoardExport';
import { BoardAudio } from './BoardAudio';
import './board-widgets.css';
import {
  CalendarMonthOutlined,
  ChecklistRounded,
  TagRounded,
  ImageOutlined
} from '@mui/icons-material';
import { Drawing, Geometry, paths, paints } from './BoardGeometry';
import {
  BoardTools,
  Extra,
  BoardMark,
  EmptyBoard,
  Tool,
  Shape
} from './BoardTools';
import {
  standalone,
  boardUrl,
  overviewUrl,
  requestedBoard,
  invitation,
  startNote,
  startCamera,
  cameraAt,
  cameraLink
} from './boardLocation';
import {
  MapOutlined,
  FullscreenRounded,
  DashboardCustomizeOutlined,
  GroupWorkOutlined,
  CheckRounded,
  NorthEastRounded,
  HomeOutlined
} from '@mui/icons-material';

export type Area = {
  pinned?: boolean;
  trashed?: boolean;
  id: string;
  name: string;
  background: string;
  lanes: string[];
};
export type Rect = {
  stroke?: number;
  weight?: number;
  hollow?: boolean;
  day?: string;
  taskIds?: string[];
  list?: string;
  board: string;
  x: number;
  y: number;
  w: number;
  h: number;
  z: number;
  lane: number;
  locked: boolean;
  source?: string;
  crop?: number[];
  kind?: Shape | 'media' | 'ink';
  ink?: Ink;
  label?: string;
  tone?: number;
  group?: string;
};
export type Edge = {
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
  publicLink?: boolean;
  board?: string;
  note?: string;
};
type Store = { value: Layout; rev: number; joined: Grant[]; grants: Grant[] };
export type Api = <T>(
  action: string,
  fields?: object,
  endpoint?: string
) => Promise<T>;
type Props = {
  section: string;
  filters: React.ReactNode;
  syncedAccount?: string;
  trash: () => void;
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
  update?: (text: string, design?: Design) => void;
  items?: Medium[];
  api?: Api;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const callback = useRef(update);
  callback.current = update;
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ui = mountSurface(el, null, account + ':' + note.id, true);
    let disposed = false;
    const show = (media: Medium[]) => {
      if (!disposed)
        ui.set(
          media,
          note.text,
          note.design,
          callback.current
            ? (text, d) => callback.current?.(text, d)
            : undefined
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
          update={(text, design) =>
            save(note, design ? { text, design } : { text })
          }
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
type Box =
  | 'object'
  | 'copyBoard'
  | 'name'
  | 'new'
  | 'edge'
  | 'invite'
  | 'join'
  | 'lane'
  | 'share';
function objectStyle(r: Rect): React.CSSProperties {
  return {
    ...paper.notePaint(r.tone),
    left: r.x,
    top: r.y,
    width: r.w,
    height: r.h,
    zIndex: r.kind === 'frame' ? -1 : r.z
  };
}
export default function NoteWorkspace({
  section,
  filters,
  syncedAccount,
  trash,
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
  type Step = {
    label: string;
    before: () => void;
    after: () => void;
    key?: string;
    at?: number;
  };
  const stacks = useRef(
    new Map<
      string,
      { history: { current: Step[] }; future: { current: Step[] } }
    >()
  ).current;
  const initialized = useRef(false);
  const [area, choose] = useState(
      () =>
        (requestedBoard && requestedBoard !== 'share' ? requestedBoard : '') ||
        localStorage.getItem('notes.area.' + account) ||
        'inbox'
    ),
    [mode, switchMode] = useState<Mode>(() =>
      !standalone && matchMedia('(max-width:700px)').matches ? 'Grid' : 'Board'
    );
  if (!stacks.has(area))
    stacks.set(area, { history: { current: [] }, future: { current: [] } });
  const { history, future } = stacks.get(area)!;
  const [, redrawHistory] = useState(0);
  function record(step: Step, burst = false) {
    const last = history.current.at(-1),
      now = Date.now();
    if (burst && last?.key === step.key && last?.at && now - last.at < 300) {
      last.after = step.after;
      last.at = now;
    } else
      history.current = [
        ...history.current.slice(-29),
        { ...step, at: burst ? now : 0 }
      ];
    future.current = [];
    redrawHistory((i) => i + 1);
  }
  function restoreView(v: import('./useNoteCamera').View) {
    const { w, h } = camera.current;
    go({ ...v, w, h, x: v.x + (v.w - w) / 2, y: v.y + (v.h - h) / 2 });
  }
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
  const [marquee, mark] = useState<React.CSSProperties>();
  const ignoreClick = useRef(false);
  const [brush, pickBrush] = useState<Brush>('Pen');
  const [tool, setTool] = useState<Tool>('select');
  const [drawing, arm] = useState<Drawing>();
  const [preview, drawPreview] = useState<Rect>();
  const [pen, setPen] = useState<Pick<Rect, 'stroke' | 'weight' | 'hollow'>>(
    {}
  );
  const [mini, toggleMap] = useState(!standalone);
  const [object, editObject] = useState('');
  const [tone, paint] = useState(2);
  const [publicLink, publish] = useState(false);
  const [shareView, withView] = useState(false);
  const [working, work] = useState(false);
  const [notice, notify] = useState('');
  const pinQueue = useRef(new Map<string, { desired: boolean }>());
  const [, paintPins] = useState(0);
  const isPinned = (note: Note) =>
    pinQueue.current.get(note.id)?.desired ?? note.pinned;
  async function togglePin(note: Note) {
    const current = pinQueue.current.get(note.id);
    paintPins((x) => x + 1);
    if (current) {
      current.desired = !current.desired;
      return;
    }
    const job = { desired: !note.pinned };
    pinQueue.current.set(note.id, job);
    let confirmed = note;
    try {
      do {
        while (confirmed.pinned !== job.desired) {
          const { note: next } = await apiCall<{ note: Note }>('save', {
            id: note.id,
            base: confirmed.rev,
            op: uid(),
            patch: { pinned: job.desired }
          });
          confirmed = next;
        }
        await pull();
      } while (confirmed.pinned !== job.desired);
    } catch {
      error('Pin could not be saved. Check the latest note.');
      await pull().catch(() => {});
    } finally {
      pinQueue.current.delete(note.id);
      paintPins((x) => x + 1);
    }
  }
  const [renamingFrame, frameName] = useState('');
  const [embedded, toggleEmbedded] = useState(false);
  const home = !standalone && section === 'today';
  const library = !standalone && section === 'notes' && !embedded;
  const [unavailable, failed] = useState(false);
  const [picker, pickNotes] = useState<string[]>();
  const [localFiles, countLocal] = useState<number>();
  const copyId = useRef('');
  const gallery = !standalone && section === 'boards';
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
    if (result.rev !== rev.current || !initialized.current) {
      rev.current = result.rev;
      latest.current = result.value;
      set(result.value);
      initialized.current = true;
      stacks.clear();
    }
    failed(false);
    members(result.joined);
    access(result.grants);
    load(false);
  }, [apiCall]);
  useEffect(() => {
    alive.current = true;
    const check = () => {
      if (!document.hidden)
        void refresh().catch(() => {
          if (!alive.current) return;
          if (!initialized.current) failed(true);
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
  const availableBoards = layout.boards.filter((b) => !b.trashed);
  const board =
    availableBoards.find((b) => b.id === area) ||
    availableBoards.find((b) => b.id === 'inbox') ||
    layout.boards[0];
  const linked = Object.entries(layout.nodes).flatMap(([id, r]) => {
    const original =
      r.source && r.board === board.id && notes.find((n) => n.id === r.source);
    return original ? [{ ...original, id }] : [];
  });
  const rows = notes
    .filter((n) => (layout.nodes[n.id]?.board || 'inbox') === board.id)
    .concat(linked);
  const {
    canvas,
    view: scroll,
    current: camera,
    edge: glide,
    go,
    magnify
  } = useNoteCamera(
    (standalone ? 'board.' : '') + account + '.' + board.id,
    mode === 'Board' && active && !gallery && !home && !library && !grant,
    !!wire,
    (a, b, burst) =>
      record(
        {
          label: 'board zoom',
          key: 'camera',
          before: () => restoreView(a),
          after: () => restoreView(b)
        },
        burst
      )
  );
  useEffect(() => {
    const el = canvas.current;
    function receive(e: Event) {
      const { burst, ...step } = (e as CustomEvent).detail;
      record({ ...step, label: 'image zoom' }, burst);
    }
    el?.addEventListener('desk-image-zoom', receive);
    return () => el?.removeEventListener('desk-image-zoom', receive);
  });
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
  function change(
    next: Layout,
    remember = true,
    label = 'layout',
    from?: typeof scroll
  ) {
    if (
      Object.keys(next.nodes).length > 300 ||
      Object.values(next.nodes).some(
        (r) => r.ink && (r.w > 8000 || r.h > 8000)
      ) ||
      (!local && new Blob([JSON.stringify(next)]).size > 248000) ||
      next.boards.length > 40 ||
      next.edges.length > 500
    ) {
      set(latest.current);
      error(
        'Workspace limit reached. Remove unused objects or connections to make room.'
      );
      return;
    }
    if (remember) {
      const prior = latest.current,
        to = camera.current;
      const restore = (
        target: Layout,
        expected: Layout,
        view?: typeof scroll
      ) => {
        if (latest.current !== expected) {
          notify('The layout has changed. Reopen this board to refresh.');
          return;
        }
        change(target, false);
        if (view) restoreView(view);
      };
      record({
        label,
        before: () => restore(prior, next, from),
        after: () => restore(next, prior, from ? to : undefined)
      });
    }
    latest.current = next;
    set(next);
    pending.current++;
    chain.current = chain.current.then(async () => {
      try {
        const saved = await apiCall<Store>('boardSave', {
          version: 2,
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
    arm(undefined);
    setTool('select');
    select([]);
    connect('');
    if (mode !== 'Board') canvas.current?.scrollTo(0, 0);
  };
  function undo(reverse = false) {
    const list = reverse ? future : history;
    const prev = list.current.pop();
    if (!prev) return;
    prev.at = 0;
    (reverse ? history : future).current.push(prev);
    if (reverse) prev.after();
    else prev.before();
    redrawHistory((i) => i + 1);
  }
  const limit =
    Math.max(1, ...Object.values(layout.nodes).map((n) => n.z), all.length) + 1;
  const shapes = Object.keys(layout.nodes).filter(
    (id) => layout.nodes[id].kind && layout.nodes[id].board === board.id
  );
  const idsOnBoard = [...rows.map((n) => n.id), ...shapes];
  const visibleIds = new Set(idsOnBoard);
  const widget = (r: Rect) => r.kind === 'calendar' || r.kind === 'tasks';
  const [exporting, exportBoard] = useState<
    'png' | 'library' | 'archive' | 'restore'
  >();
  const [scheduleId, setSchedule] = useState('');
  const [framePlan, plan] = useState('');
  const [dictation,dictate]=useState<Note>();
  const [microphone, audio] = useState(false);
  const [timerRequest, timing] = useState<FocusRequest>();
  const [, refreshHistory] = useState(0);
  const agenda = useAgenda(
    api,
    account,
    !!active &&
      !grant &&
      !gallery &&
      (home || !!framePlan || shapes.some((k) => widget(rect(k)))),
    notify
  );
  const beginFocus = (label: string) =>
    timing({ label, board: board.id, start: true });
  const inside = (frame: string, id: string) => {
    const a = rect(frame),
      b = rect(id);
    return (
      a.x <= b.x &&
      a.y <= b.y &&
      a.x + a.w >= b.x + b.w &&
      a.y + a.h >= b.y + b.h
    );
  };
  function extra(x: Extra) {
    if (x === 'existing') {
      pickNotes([]);
      return;
    }
    if (x === 'timer') {
      timing({ label: board.name, board: board.id, start: false });
      return;
    }
    if (x === 'audio') {
      audio(true);
      return;
    }
    const existing = shapes.find((k) => rect(k).kind === x);
    if (existing && x === 'calendar') {
      focus(existing);
      return;
    }
    if (mode !== 'Board') switchMode('Board');
    insert(x);
  }
  const boxes = idsOnBoard.map((id) => rect(id));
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
  const fit = (intent = false) => {
    const apply = (v: typeof scroll) => go(v, intent ? 'zoom' : undefined);
    if (!boxes.length) return apply({ ...scroll, x: 0, y: 0, z: 1 });
    const z = Math.min(
      1,
      (scroll.w - (standalone ? (scroll.w > 600 ? 148 : 44) : 56)) /
        Math.max(1, right - left),
      (scroll.h - (standalone ? 170 : 104)) / Math.max(1, bottom - top)
    );
    apply({
      ...scroll,
      z,
      x: ((left + right) * z) / 2 - scroll.w / 2,
      y: ((top + bottom) * z) / 2 - (scroll.h - (standalone ? 0 : 48)) / 2
    });
  };
  function pointer(
    e: React.PointerEvent,
    move: (x: number, y: number, shift?: boolean) => void,
    done: (event: PointerEvent) => void,
    cancel: () => void
  ) {
    const el = e.currentTarget as HTMLElement;
    const surface = canvas.current;
    const abort = () => {
      clear();
      cancel();
      if (el.hasPointerCapture(e.pointerId))
        el.releasePointerCapture(e.pointerId);
    };
    const escape = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') abort();
    };
    surface?.addEventListener('board-cancel', abort);
    window.addEventListener('keydown', escape);
    window.addEventListener('blur', abort);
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
          ev.clientY - e.clientY + camera.current.y - scroll.y,
          ev.shiftKey
        );
      apply();
      glide.current(ev.clientX, ev.clientY, apply);
    };
    const clear = () => {
      const b = canvas.current?.getBoundingClientRect();
      if (b) glide.current(b.left + b.width / 2, b.top + b.height / 2);
      canvas.current?.classList.remove('nw-handling');
      surface?.removeEventListener('board-cancel', abort);
      window.removeEventListener('keydown', escape);
      window.removeEventListener('blur', abort);
      el.onpointerup = null;
      el.onpointermove = null;
      el.onpointercancel = null;
      el.onlostpointercapture = null;
    };
    el.onpointerup = (ev) => {
      if (ev.pointerId !== e.pointerId) return;
      clear();
      done(ev);
    };
    el.onpointercancel = el.onlostpointercapture = (ev: PointerEvent) => {
      if (ev.pointerId !== e.pointerId) return;
      clear();
      cancel();
    };
  }
  function drag(e: React.PointerEvent, n: { id: string }, resize = false) {
    if (tool !== 'select') return;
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
    const picked =
      !resize && selection.includes(n.id)
        ? selection.filter((id) => visibleIds.has(id))
        : [n.id];
    const groups = new Set(picked.map((id) => rect(id).group).filter(Boolean));
    const frames = picked
      .map((id) => rect(id))
      .filter((b) => b.kind === 'frame');
    const ids = resize
      ? picked
      : idsOnBoard.filter((id) => {
          const q = rect(id);
          return (
            picked.includes(id) ||
            (q.group && groups.has(q.group)) ||
            frames.some(
              (f) =>
                q.x >= f.x &&
                q.y >= f.y &&
                q.x + q.w <= f.x + f.w &&
                q.y + q.h <= f.y + f.h
            )
          );
        });
    select(picked.length === 1 && frames.length ? picked : ids);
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
          for (const other of idsOnBoard) {
            if (ids.includes(other)) continue;
            const q = rect(other, base);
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
                w: clamp(
                  start.w + x,
                  start.ink ? 5 : widget(start) ? 295 : start.kind ? 64 : 208,
                  start.kind ? 8000 : 1800
                ),
                h: clamp(
                  start.h + y,
                  start.ink ? 5 : widget(start) ? 165 : start.kind ? 36 : 142,
                  start.kind ? 8000 : 1800
                )
              }
            : {
                ...start,
                x: start.x + x,
                y: start.y + y,
                z: limit
              };
        }
        if (resize && r.kind === 'media' && r.group) {
          const sx = nodes[n.id].w / r.w,
            sy = nodes[n.id].h / r.h;
          for (const kid of idsOnBoard) {
            const ink = rect(kid, base);
            if (ink.ink && !ink.locked && ink.group === r.group)
              nodes[kid] = {
                ...ink,
                x: r.x + (ink.x - r.x) * sx,
                y: r.y + (ink.y - r.y) * sy,
                w: Math.max(1, ink.w * sx),
                h: Math.max(1, ink.h * sy)
              };
          }
        }
        next = { ...base, nodes };
        set(next);
      },
      (ev) => {
        guide({});
        if (moved && !resize && !r.kind && picked.length === 1) {
          const target = document
            .elementsFromPoint(ev.clientX, ev.clientY)
            .find((el) => el.matches('.bp-dates [data-day]'));
          if (target) {
            (target as HTMLElement).click();
            set(base);
            assign({ [n.id]: { ...r, day: target.getAttribute('data-day')! } });
            notify('Note scheduled · Undo layout to revert');
            return;
          }
        }
        if (moved) change(next, true, resize ? 'resize' : 'move', scroll);
      },
      () => {
        guide({});
        set(base);
      }
    );
  }
  function edge(a: string, b: string) {
    setTool('select');
    if (a !== b) {
      style({ id: uid(), a, b, style: 'curve', label: '', color: '#515ecc' });
      dialog('edge');
    }
    connect('');
  }
  const actions =
    (kind: Command, note?: Note) => (e: React.MouseEvent<HTMLButtonElement>) =>
      show({ at: e.currentTarget, kind, note });
  const [preset, setPreset] = useState('');
  function popup(label: Box, value = '') {
    if (label === 'new') setPreset('');
    if (label === 'copyBoard') copyId.current = uid();
    rename(value);
    display('');
    dialog(label);
  }
  function share(n?: Note) {
    inviteNote(n);
    include(false);
    permit('read');
    publish(false);
    withView(false);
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
    el.querySelector('span')!.textContent =
      type === 'text' ? 'New note from text' : 'Place ' + type + ' on board';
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
      if (mode === 'Board' && imgs.length)
        return await addMedia(imgs, { x, y });
      if (mode === 'Board' && web(text.trim()) && text.trim().length <= 4096)
        return await addMedia([text.trim()], { x, y });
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
  const [pilot, previewPilot] = useState<Note[]>([]);
  async function pilotBackup(file: File) {
    if (file.size > 16000000) throw Error();
    const imported = parseBackup(await file.text())
      .filter((t) => t.note)
      .map((t) => ({
        ...fresh(),
        title: t.title.slice(0, 120),
        text: [t.text, ...t.links].filter(Boolean).join('\n').slice(0, 12000),
        pinned: t.pin
      }));
    const valid = imported.filter(
      (v, i) =>
        !ordered
          .concat(imported.slice(0, i))
          .some((r) => r.text === v.text && r.title === v.title)
    );
    notify(
      valid.length +
        ' new notes · ' +
        (imported.length - valid.length) +
        ' duplicates skipped'
    );
    if (valid.length) {
      previewPilot(valid);
      pickNotes([]);
    }
  }
  function jump(dest: string, id: string) {
    pickNotes(undefined);
    previewPilot([]);
    if (standalone && dest === board.id) {
      switchMode('Board');
      focus(id);
    } else
      location.assign(
        boardUrl(dest, local) + (local ? '&' : '#') + 'note=' + id
      );
  }
  async function place(items: Note[], target: string, copy: boolean) {
    await chain.current;
    const base =
      target === board.id && standalone
        ? freeSpot(270, 238, true)
        : {
            x: 60,
            y:
              Math.max(
                0,
                ...Object.values(latest.current.nodes)
                  .filter((r) => r.board === target)
                  .map((r) => r.y + r.h)
              ) + 52
          };
    const copies = copy || !!pilot.length;
    const ids = items.map(() => uid());
    const nodes = Object.fromEntries(
      items.map((n, i) => [
        ids[i],
        {
          ...defaultRect(i),
          board: target,
          x: base.x + (i % 3) * 292,
          y: base.y + Math.floor(i / 3) * 256,
          z: limit + i,
          ...(copies ? {} : { source: n.id })
        }
      ])
    );
    if (copies) {
      await apiCall('boardImport', {
        place: true,
        base: rev.current,
        board: { id: target },
        nodes,
        edges: [],
        notes: items.map(
          ({ title, text, design, font, size, pinned, tone }, i) => ({
            id: ids[i],
            patch: {
              title,
              text: text.replace(/\[\[media:[\da-f-]{36}\]\]/gi, ''),
              font,
              size,
              pinned,
              tone,
              design: { ...design, remind: 0 }
            }
          })
        )
      });
      await refresh();
      await pull();
    } else {
      assign(nodes);
      await chain.current;
      if (!latest.current.nodes[ids[0]] || rev.current < 0) return;
    }
    pickNotes(undefined);
    previewPilot([]);
    if (!standalone || target !== board.id) jump(target, ids[0]);
    else {
      switchMode('Board');
      select(ids);
      notify(
        copies ? 'Independent copies added' : 'Notes linked · Undo to remove'
      );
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
  const add = (lane = 0, tone = 0) => {
    chooseTool('select');
    const n = { ...fresh(), tone };
    cameraReady.current.add(board.id);
    pendingNew.current = {
      id: n.id,
      rect: {
        ...defaultRect(rows.length),
        board: board.id,
        ...(standalone ? freeSpot(270, 238, true) : placement()),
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
  function trashNote(n: Note) {
    const used = Object.values(layout.nodes).filter(
      (r) => r.source === n.id
    ).length;
    if (
      !used ||
      confirm(
        'This note also appears on ' +
          used +
          ' other board' +
          (used === 1 ? '' : 's') +
          '. Move it to Trash everywhere?'
      )
    )
      save(n, { deleted: true });
  }
  function card(n: Note) {
    const r = rect(n.id),
      selected = selection.includes(n.id),
      source = all.find((v) => v.id === r.source) || n;
    const style: React.CSSProperties =
      !home && !library && mode === 'Board'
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
          if (wire || tool === 'connect') {
            e.stopPropagation();
            e.preventDefault();
            if (wire) edge(wire, n.id);
            else connect(n.id);
          }
        }}
      >
        <header className="nw-head">
          <button
            className="nw-grab"
            onDoubleClick={() => open(source)}
            draggable={mode === 'Kanban' && !r.locked}
            onDragStart={(e) => {
              laneDrag.current = n.id;
              e.dataTransfer.effectAllowed = 'move';
              e.dataTransfer.setData(internalType, n.id);
            }}
            title={
              r.locked ? 'Position locked' : 'Drag to move · Shift to select'
            }
            onPointerDown={(e) => {
              if (!home && !library) drag(e, n);
            }}
            onClick={(e) => {
              if (e.detail === 0) open(source);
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
            name={isPinned(source) ? 'Unpin' : 'Pin'}
            onClick={withActivity(() => togglePin(source))}
          >
            {isPinned(source) ? <PushPinRounded /> : <PushPinOutlined />}
          </Action>
          <Action name="Card options" onClick={actions('actions', n)}>
            <MoreHorizRounded />
          </Action>
        </header>
        <CardContent
          note={source}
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
          {(home || library) && (
            <>
              <Action
                name={
                  availableBoards.some((b) => b.id === r.board)
                    ? 'Show on board'
                    : 'Board in Trash'
                }
                onClick={() =>
                  location.assign(
                    boardUrl(r.board, local) +
                      (local ? '&' : '#') +
                      'note=' +
                      n.id
                  )
                }
              >
                <DashboardOutlined />
              </Action>
              <Action name="Add to board" onClick={() => pickNotes([n.id])}>
                <AddRounded />
              </Action>
            </>
          )}
          <Action name="Edit note" onClick={() => open(source)}>
            <EditOutlined />
          </Action>
          {!home && !library && mode === 'Board' && (
            <Action
              name="Connect notes"
              pressed={wire === n.id}
              onClick={() => connect(wire === n.id ? '' : n.id)}
            >
              <LinkRounded />
            </Action>
          )}
          <Action
            name={
              r.source
                ? 'Remove from board'
                : local
                  ? 'Move to trash'
                  : 'Move to trash everywhere'
            }
            onClick={() => (r.source ? removeObject(n.id) : trashNote(n))}
          >
            <DeleteOutlineRounded />
          </Action>
          {!home && !library && mode === 'Board' && !r.locked && (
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
    if (r.source) {
      const original = all.find((v) => v.id === r.source)!;
      return [
        item('Edit linked note', <EditOutlined />, () => open(original)),
        item('Show original', <LinkRounded />, () =>
          jump(rect(original.id).board, original.id)
        ),
        item('Schedule note', <CalendarMonthOutlined />, () =>
          setSchedule(n.id)
        ),
        item(
          'Place attachment on board',
          <ImageOutlined />,
          () => void attachments(original)
        ),
        item('Remove from board', <DeleteOutlineRounded />, () =>
          removeObject(n.id)
        )
      ];
    }
    return [
      item('Edit note', <EditOutlined />, () => open(n)),
      item('Dictate text', <MicNoneOutlined />, () => dictate(n)),
      standalone &&
        item('Copy note link', <LinkRounded />, () =>
          copy(
            location.origin +
              '/board/' +
              board.id +
              '#' +
              (local ? 'device&' : '') +
              'note=' +
              n.id
          )
        ),
      standalone &&
        item(
          'Place attachment on board',
          <ImageOutlined />,
          () => void attachments(n)
        ),
      item('Add to board', <DashboardOutlined />, () => pickNotes([n.id])),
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
      item('Start focus timer', <TimerOutlined />, () =>
        beginFocus(paper.name(n))
      ),
      item('Schedule note', <CalendarMonthOutlined />, () => setSchedule(n.id)),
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
        const taskIds: string[] = [];
        for (const title of tasks.length ? tasks : [paper.name(n)]) {
          const taskId = uid();
          await api(
            'save',
            {
              account,
              id: taskId,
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
          taskIds.push(taskId);
        }
        switchMode('Board');
        insert('tasks', undefined, false, { taskIds });
        void agenda.refresh();
      }),
      !local && item('Share access', <ShareOutlined />, () => share(n)),
      item('Delete note', <DeleteOutlineRounded />, () => trashNote(n))
    ];
  }
  async function submit() {
    const value = name.trim();
    if (box === 'new' && value) {
      const b = makeBoard(uid(), value);
      const t = templates.find((t) => t[0] === preset);
      if (t) {
        const nodes: Record<string, Rect> = {},
          edges: Edge[] = [];
        const entries = [];
        for (let i = 2; i < t.length; i += 2) {
          const j = i / 2 - 1,
            [x, y] = spots(t[0], j),
            id = uid(),
            { font, size, pinned, design } = fresh();
          nodes[id] = { ...defaultRect(j), x, y, w: 252, h: 195, board: b.id };
          entries.push({
            id,
            patch: {
              font,
              size,
              pinned,
              design,
              title: t[i],
              text: t[i + 1],
              tone: [0, 1, 2, 3, 4, 5][j]
            }
          });
          if (j && ['roadmap', 'research', 'ideas'].includes(t[0]))
            edges.push({
              id: uid(),
              a: entries[t[0] === 'research' ? 0 : j - 1].id,
              b: id,
              label: '',
              style: 'curve',
              color: '#6366dc'
            });
        }
        const frame = uid();
        nodes[frame] = {
          ...defaultRect(0),
          kind: 'frame',
          tone: 2,
          hollow: true,
          board: b.id,
          label: value,
          x: -38,
          y: -44,
          w: Math.max(...Object.values(nodes).map((r) => r.x + r.w)) + 76,
          h: Math.max(...Object.values(nodes).map((r) => r.y + r.h)) + 88
        };
        await chain.current;
        await apiCall('boardImport', {
          board: b,
          notes: entries,
          nodes,
          edges
        });
        location.assign(boardUrl(b.id, local));
        return;
      }
      change({ ...layout, boards: [...layout.boards, b] });
      if (gallery || home || library) {
        await chain.current;
        if (rev.current >= 0) location.assign(boardUrl(b.id, local));
      } else reset(b.id);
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
    if (box === 'object' && object && latest.current.nodes[object]) {
      update(object, { label: value, tone, ...pen });
    }
    if (box === 'copyBoard' && syncedAccount) {
      const id = copyId.current || uid();
      const map = new Map(
        idsOnBoard
          .filter((key) => !widget(rect(key)) && rect(key).kind !== 'media')
          .map((key) => [key, uid()])
      );
      const notes = rows.map(
        ({ id: key, text, title, font, size, tone, pinned, design }) => ({
          id: map.get(key),
          patch: {
            text: text.replace(/\[\[media:[\da-f-]{36}\]\]/gi, ''),
            title,
            font,
            size,
            tone,
            pinned,
            ...(design ? { design: { ...design, remind: 0 } } : {})
          }
        })
      );
      const nodes = Object.fromEntries(
        Array.from(map, ([key, newId]) => [
          newId,
          { ...rect(key), source: undefined, day: undefined, board: id }
        ])
      );
      const edges = layout.edges
        .filter((e) => map.has(e.a) && map.has(e.b))
        .map((e) => ({ ...e, id: uid(), a: map.get(e.a), b: map.get(e.b) }));
      await api('boardImport', {
        account: syncedAccount,
        notes,
        nodes,
        edges,
        board: { ...board, id, name: value }
      });
      location.assign(boardUrl(id, false) + '#share');
    }
    if (box === 'invite') {
      const res = await apiCall<{ code: string }>('boardInvite', {
        board: board.id,
        note: invite?.id,
        publicLink,
        role: publicLink ? 'read' : role,
        media: publicLink ? false : media
      });
      display(res.code);
      await refresh();
      return;
    }
    if (box === 'join') {
      const [owner, id, secret] = (value.split('#invite=').pop() || '')
        .split('&')[0]
        .split('.');
      const g = await apiCall<Grant>('boardJoin', {
        owner,
        grant: id,
        code: secret
      });
      await refresh();
      visit(g);
      if (standalone) window.history.replaceState(null, '', '/board/' + g.id);
    }
    dialog(null);
  }
  const manageBoard: Manage = async (id, op, name) => {
    await chain.current;
    const current = latest.current;
    const source = current.boards.find((b) => b.id === id);
    if (current !== layout) throw Error('The board has changed. Try again.');
    try {
      if (op === 'leave') await apiCall('boardLeave', { grant: id });
      else if (op === 'duplicate' && source && name) {
        await duplicateBoard(
          source,
          name,
          current,
          ordered,
          rect,
          rev.current,
          account,
          apiCall
        );
      } else {
        await apiCall('boardManage', {
          board: id,
          op,
          name,
          base: rev.current
        });
      }
    } catch (err) {
      await refresh().catch(() => {});
      throw err;
    }
    if (op === 'purge') {
      await Promise.allSettled(
        Object.entries(current.nodes)
          .filter(([, r]) => r.board === id && r.kind === 'media')
          .map(([k]) => files.clearNote(mediaOwner(account), k))
      );
    }
    if (['leave', 'trash', 'purge'].includes(op)) {
      if (area === id) choose('inbox');
      try {
        if (localStorage.getItem('notes.area.' + account) === id)
          localStorage.removeItem('notes.area.' + account);
        const recent = recentTimes(account);
        delete recent[id];
        localStorage.setItem('desk.recent.' + account, JSON.stringify(recent));
      } catch {}
    }
    window.dispatchEvent(new Event('desk-board-managed'));
    await refresh();
    if (op === 'duplicate') await pull();
    notify(
      {
        duplicate: 'Board duplicated',
        pin: 'Board pinned',
        unpin: 'Board unpinned',
        rename: 'Board renamed',
        trash: 'Board moved to Trash',
        purge: 'Board deleted',
        restore: 'Board restored',
        leave: 'Left shared board'
      }[op]
    );
  };
  function perform(fn: () => Promise<unknown>) {
    if (working) return;
    work(true);
    void fn()
      .catch(() =>
        notify('Could not save. Check your connection, access or board size.')
      )
      .finally(() => work(false));
  }
  useEffect(() => {
    if (
      !loading &&
      !unavailable &&
      !gallery &&
      !grant &&
      availableBoards.some((b) => b.id === area)
    ) {
      localStorage.setItem('notes.area.' + account, board.id);
      if (standalone)
        localStorage.setItem(
          'desk.recent.' + account,
          JSON.stringify({ ...recentTimes(account), [board.id]: Date.now() })
        );
    }
  }, [account, board.id, loading, area, unavailable]);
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
      reset(r.board);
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
  // Fit inherited Desk layouts once. Explicit note links and remembered cameras win.
  const cameraReady = useRef(new Set<string>());
  useEffect(() => {
    if (
      !standalone ||
      gallery ||
      grant ||
      loading ||
      !active ||
      mode !== 'Board' ||
      !boxes.length ||
      cameraReady.current.has(board.id)
    )
      return;
    cameraReady.current.add(board.id);
    if (
      startCamera ||
      startNote ||
      sessionStorage.getItem('board.destination') ||
      localStorage.getItem('desk.camera.board.' + account + '.' + board.id)
    )
      return;
    if (
      left * zoom - scroll.x < 68 ||
      top * zoom - scroll.y < 68 ||
      right * zoom - scroll.x > scroll.w - 16 ||
      bottom * zoom - scroll.y > scroll.h - 64
    )
      fit();
  }, [board.id, loading, active, mode, layout, notes, grant]);
  const loadedLocation = useRef(false);
  const lastBoard = useRef('');
  const initialFocus = useRef(startNote);
  function chooseTool(t: Tool) {
    arm(undefined);
    connect('');
    select([]);
    setTool(t);
  }
  function focus(id: string) {
    if (mode !== 'Board') {
      initialFocus.current = id;
      switchMode('Board');
      return;
    }
    const r = rect(id),
      v = camera.current;
    const z = Math.min(1.2, (v.w - 54) / r.w, (v.h - 150) / r.h);
    go({
      ...v,
      z,
      x: (r.x + r.w / 2) * z - v.w / 2,
      y: (r.y + r.h / 2) * z - v.h / 2
    });
    chooseTool('select');
    select([id]);
  }
  useEffect(() => {
    if (!standalone || loading || !active || unavailable) return;
    if (!loadedLocation.current) {
      loadedLocation.current = true;
      const template = templates.find(
        (t) =>
          t[0] === new URLSearchParams(location.hash.slice(1)).get('template')
      );
      if (!requestedBoard && local && template) {
        popup('new', template[1]);
        setPreset(template[0]);
      }
      if (invitation) {
        const grantId = invitation.split('.')[1];
        const existing = joined.find((g) => g.id === grantId);
        if (existing) visit(existing);
        else popup('join', invitation);
        return;
      }
      if (
        requestedBoard &&
        requestedBoard !== 'share' &&
        !availableBoards.some((b) => b.id === requestedBoard)
      ) {
        const g = joined.find((g) => g.id === requestedBoard);
        if (g) {
          visit(g);
          return;
        }
        loadedLocation.current = false;
        return;
      }
      if (
        !gallery &&
        location.hash === '#share' &&
        !local &&
        board.id === requestedBoard
      )
        popup('share');
      if (!gallery && startCamera) {
        const at = cameraAt(startCamera, camera.current);
        if (at) go({ ...camera.current, ...at });
      }
    }
    if (grant) {
      window.history.replaceState(null, '', '/board/' + grant.id);
      return;
    }
    document.title = board.name + ' · Toolso.me Board';
    if (invitation && box === 'join') return;
    const path = boardUrl(board.id, local);
    if (lastBoard.current !== path) {
      lastBoard.current = path;
      window.history.replaceState(null, '', path);
    }
    if (
      initialFocus.current &&
      visibleIds.has(initialFocus.current) &&
      mode === 'Board'
    ) {
      focus(initialFocus.current);
      initialFocus.current = null;
    }
  }, [
    loading,
    active,
    grant,
    layout,
    notes,
    mode,
    board.id,
    board.name,
    local,
    box
  ]);
  function freeSpot(w: number, h: number, reveal = false) {
    const x = (scroll.x + scroll.w / 2) / zoom - w / 2,
      y = (scroll.y + scroll.h / 2) / zoom - h / 2;
    const positions = [
      [0, 0],
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
      [-1, 1],
      [1, 1],
      [-1, -1],
      [1, -1]
    ];
    for (const [dx, dy] of positions) {
      const a = x + dx * (w + 26),
        b = y + dy * (h + 26);
      if (
        a * zoom - scroll.x < (scroll.w > 600 ? 65 : 12) ||
        (a + w) * zoom - scroll.x > scroll.w - 20 ||
        b * zoom - scroll.y < 70 ||
        (b + h) * zoom - scroll.y > scroll.h - 60
      )
        continue;
      if (
        !boxes.some(
          (q) =>
            q.kind !== 'frame' &&
            q.x < a + w &&
            q.x + q.w > a &&
            q.y < b + h &&
            q.y + q.h > b
        )
      )
        return { x: a, y: b };
    }
    if (reveal) {
      const nearby = boxes.filter(
        (b) =>
          b.kind !== 'frame' &&
          b.x + b.w > x - w &&
          b.x < x + w * 2 &&
          b.y + b.h > y - h &&
          b.y < y + h * 2
      );
      const rightEdge = nearby.length
        ? Math.max(...nearby.map((b) => b.x + b.w)) + 24
        : x;
      const leftEdge = nearby.length ? Math.min(...nearby.map((b) => b.x)) : x;
      const span = rightEdge + w - leftEdge;
      const both = scroll.w > 740 && span * zoom <= scroll.w - 110;
      const z = Math.max(
        0.05,
        Math.min(
          zoom,
          (scroll.w - (scroll.w > 600 ? 110 : 30)) / w,
          (scroll.h - 180) / h
        )
      );
      const center = both ? leftEdge + span / 2 : rightEdge + w / 2;
      go({
        ...scroll,
        z,
        x: center * z - scroll.w / 2 - (scroll.w > 600 ? 18 : 0),
        y: (y + h / 2) * z - scroll.h / 2 + 14
      });
      return { x: rightEdge, y };
    }
    const offset =
      (boxes.length % 5) *
      Math.min(20, Math.max(0, (scroll.w - w * zoom) / 10));
    return { x: x + offset, y: y + offset };
  }
  function startDrawing(kind: Shape) {
    if (kind === 'text' || kind === 'calendar' || kind === 'tasks') {
      insert(kind);
      return;
    }
    chooseTool('select');
    arm(kind);
  }
  function draw(e: React.PointerEvent<HTMLDivElement>) {
    if (
      !drawing ||
      e.button ||
      !e.isPrimary ||
      e.currentTarget.classList.contains('nw-hand')
    )
      return;
    e.stopPropagation();
    const b = e.currentTarget.getBoundingClientRect();
    const a = (e.clientX - b.left + scroll.x) / zoom,
      c = (e.clientY - b.top + scroll.y) / zoom;
    let draft: Rect | undefined;
    const cleanup = () => {
      drawPreview(undefined);
      setTimeout(() => (ignoreClick.current = false), 0);
    };
    pointer(
      e,
      (x, y, shift = false) => {
        ignoreClick.current = true;
        let w = clamp(Math.abs(x / zoom), 64, 8000),
          h = clamp(Math.abs(y / zoom), 36, 8000);
        if (shift) w = h = Math.max(w, h);
        draft = {
          ...defaultRect(0),
          board: board.id,
          kind: drawing,
          w,
          h,
          x: a - (x < 0 ? w : 0),
          y: c - (y < 0 ? h : 0),
          z: limit,
          label: '',
          tone: drawing === 'frame' ? 4 : 1
        };
        drawPreview(draft);
      },
      () => {
        cleanup();
        if (draft) insert(drawing, draft);
      },
      cleanup
    );
  }
  function insert(
    kind: Shape,
    drawn?: Rect,
    wrap = false,
    extras: Partial<Rect> = {}
  ) {
    const id = uid(),
      frame = kind === 'frame',
      text = kind === 'text';
    const enclosing =
      frame && wrap && selection.length
        ? selection.filter((k) => visibleIds.has(k)).map((k) => rect(k))
        : [];
    const x = Math.min(...enclosing.map((q) => q.x)) - 32,
      y = Math.min(...enclosing.map((q) => q.y)) - 38;
    const w =
        kind === 'calendar'
          ? Math.min(620, Math.max(310, (scroll.w - 115) / zoom))
          : kind === 'tasks'
            ? 360
            : enclosing.length
              ? Math.min(
                  8000,
                  Math.max(...enclosing.map((q) => q.x + q.w)) - x + 32
                )
              : frame
                ? 580
                : text
                  ? 228
                  : 184,
      h =
        kind === 'calendar'
          ? 392
          : kind === 'tasks'
            ? 355
            : enclosing.length
              ? Math.min(
                  8000,
                  Math.max(...enclosing.map((q) => q.y + q.h)) - y + 32
                )
              : frame
                ? 390
                : text
                  ? 60
                  : 118;
    chooseTool('select');
    const r = {
      ...defaultRect(0),
      ...(drawn ||
        (enclosing.length
          ? { x, y }
          : freeSpot(w, h, kind === 'tasks' || kind === 'calendar'))),
      ...extras,
      board: board.id,
      w: drawn?.w ?? w,
      h: drawn?.h ?? h,
      z: limit,
      tone: frame ? 4 : text ? 2 : 1,
      kind,
      label: frame
        ? 'Frame ' + (1 + shapes.filter((k) => rect(k).kind === 'frame').length)
        : text
          ? 'Text'
          : kind === 'calendar'
            ? 'Calendar'
            : kind === 'tasks'
              ? 'To-Do'
              : ''
    };
    assign({ [id]: r });
    select([id]);
    if (text) {
      select([id]);
      editObject(id);
      setPen({});
      paint(r.tone);
      popup('object', r.label);
    }
  }
  const [assets, showAssets] = useState<Medium[]>([]);
  const [crop, cropping] = useState<{
    src: string;
    id: string;
    w: number;
    h: number;
  }>();
  const [original, viewOriginal] = useState('');
  useEffect(
    () => () => {
      if (original) URL.revokeObjectURL(original);
    },
    [original]
  );
  useEffect(
    () => () => {
      if (crop) URL.revokeObjectURL(crop.src);
    },
    [crop]
  );
  async function attachments(n: Note) {
    const list = await files.localMedia(account, n.id);
    if (!list.length) notify('No files available on this device.');
    else showAssets(list);
  }
  async function imageAction(id: string, action: string) {
    const [file] = await files.localMedia(mediaOwner(account), id);
    if (!file?.blob) {
      notify('File unavailable on this device');
      return;
    }
    const bitmap = await createImageBitmap(file.blob),
      { width: w, height: h } = bitmap;
    bitmap.close();
    if (action === 'original') viewOriginal(URL.createObjectURL(file.blob));
    else if (action === 'crop')
      cropping({ id, src: URL.createObjectURL(file.blob), w, h });
    else {
      const k = Math.min(
        8000 / w,
        8000 / h,
        action === 'fit' ? Math.min(1, 480 / w, 360 / h) : 1
      );
      update(id, {
        crop: undefined,
        w: Math.max(64, w * k),
        h: Math.max(36, h * k)
      });
    }
  }
  async function addMedia(
    items: (File | string)[],
    at?: { x: number; y: number }
  ) {
    if (!items.length) return;
    const next: Record<string, Rect> = {};
    if (items.length + Object.keys(latest.current.nodes).length > 300)
      throw Error();
    for (const [i, f] of items.entries()) {
      const id = uid(),
        link = typeof f === 'string';
      if (link && f.length > 4096) throw Error();
      const { w, h } = link ? { w: 320, h: 108 } : await mediaSize(f);
      const { x, y } = at || freeSpot(w, h, true);
      if (!link) await files.addLocal(mediaOwner(account), id, f, f.name);
      next[id] = {
        ...defaultRect(i),
        kind: 'media',
        label: link ? f : f.name.slice(0, 250),
        tone: 2,
        board: board.id,
        w,
        h,
        x: x + 28 * i,
        y: y + 28 * i,
        z: limit + i
      };
    }
    assign(next);
    chooseTool('select');
    select(Object.keys(next));
  }
  function upload(list: File[]) {
    perform(() => addMedia(list));
  }
  useEffect(() => {
    if (
      !standalone ||
      gallery ||
      loading ||
      grant ||
      mode !== 'Board' ||
      !active ||
      box ||
      picker
    )
      return;
    const paste = (e: ClipboardEvent) => {
      if (
        e.defaultPrevented ||
        !e.clipboardData ||
        document.querySelector('[role=dialog],.nw-writing') ||
        e
          .composedPath()
          .some(
            (t) =>
              t instanceof Element &&
              t.matches('input,textarea,[contenteditable=true]')
          )
      )
        return;
      const files = Array.from(e.clipboardData.files),
        text = e.clipboardData.getData('text/plain');
      if (!files.length && !text.trim()) return;
      e.preventDefault();
      if (files.length) upload(files);
      else if (web(text.trim()) && text.trim().length <= 4096)
        perform(() => addMedia([text.trim()]));
      else
        perform(() =>
          create(
            { ...fresh(), text: text.slice(0, 12000) },
            freeSpot(270, 238, true)
          )
        );
    };
    document.addEventListener('paste', paste);
    return () => document.removeEventListener('paste', paste);
  });
  function copy(url: string) {
    return navigator.clipboard.writeText(url).then(
      () => notify('Link copied'),
      () => notify('Select the link and copy it manually.')
    );
  }
  function editShape(id: string) {
    if (rect(id).kind === 'media' || rect(id).ink) return;
    select([id]);
    editObject(id);
    const { stroke, weight, hollow } = rect(id);
    setPen({ stroke, weight, hollow });
    paint(rect(id).tone || 0);
    popup('object', rect(id).label || '');
  }
  function removeObject(id: string) {
    if (rect(id).ink && rect(id).locked) return;
    const nodes = { ...layout.nodes };
    delete nodes[id];
    change({
      ...layout,
      nodes,
      edges: layout.edges.filter((e) => e.a !== id && e.b !== id)
    });
    select([]);
  }
  function shape(id: string) {
    const r =
      box === 'object' && id === object
        ? { ...rect(id), tone, ...pen, label: name }
        : rect(id);
    if (r.ink)
      return (
        <article
          key={id}
          className="ink-shape"
          data-object="ink"
          data-selected={selection.includes(id)}
          style={objectStyle(r)}
          onPointerDown={(e) => drag(e, { id })}
          onClick={() => {
            if (wire) edge(wire, id);
            else if (tool === 'connect') connect(id);
          }}
        >
          <InkImage r={r} />
          {selection.includes(id) && !r.locked && (
            <button
              className="nw-resize"
              aria-label="Resize drawing"
              onPointerDown={(e) => drag(e, { id }, true)}
            />
          )}
        </article>
      );
    if (r.kind === 'media')
      return (
        <article
          key={id}
          className="dj-media"
          data-object="media"
          data-selected={selection.includes(id)}
          style={objectStyle(r)}
          onPointerDown={(e) => {
            if (!(e.target as Element).closest('audio,video,button,a,input'))
              drag(e, { id });
          }}
          onClick={() => {
            if (wire) edge(wire, id);
            else if (tool === 'connect') connect(id);
          }}
        >
          <BoardMedia id={id} account={account} r={r} />
          <button
            className="nw-resize"
            aria-label="Resize media"
            onPointerDown={(e) => drag(e, { id }, true)}
          />
        </article>
      );
    if (widget(r))
      return (
        <article
          key={id}
          data-object={r.kind}
          className="bp-widget"
          style={objectStyle(r)}
          data-selected={selection.includes(id)}
          onClick={(e) => {
            if (wire || tool === 'connect') {
              if (wire) edge(wire, id);
              else connect(id);
            }
          }}
        >
          <header
            className="bp-grip"
            onPointerDown={(e) => {
              if (!(e.target as Element).closest('button')) drag(e, { id });
            }}
          >
            {r.kind === 'calendar' ? (
              <CalendarMonthOutlined />
            ) : (
              <ChecklistRounded />
            )}
            <b>{r.label}</b>
            <button
              title="Remove from board"
              aria-label={'Remove ' + r.label + ' from board'}
              onClick={() => removeObject(id)}
            >
              <CloseRounded />
            </button>
          </header>
          {r.kind === 'calendar' ? (
            <Calendar
              r={r}
              notes={rows}
              rect={rect}
              jump={focus}
              schedule={(key, d) => update(key, { day: d || undefined })}
              account={account}
              agenda={agenda}
              start={beginFocus}
            />
          ) : (
            <TaskWidget
              r={r}
              update={(patch) => update(id, patch)}
              agenda={agenda}
              start={beginFocus}
            />
          )}
          <button
            className="nw-resize"
            aria-label={'Resize ' + r.kind}
            onPointerDown={(e) => drag(e, { id }, true)}
          />
        </article>
      );
    return (
      <article
        key={id}
        data-object={r.kind}
        data-selected={selection.includes(id) || wire === id}
        className="bw-object"
        style={objectStyle(r)}
        onPointerDown={(e) => {
          if (!(e.target as Element).closest('.nw-resize')) drag(e, { id });
        }}
        onClick={(e) => {
          if (wire || tool === 'connect') {
            e.stopPropagation();
            if (wire) edge(wire, id);
            else connect(id);
          }
        }}
        onDoubleClick={() =>
          r.kind === 'frame' ? frameName(id) : editShape(id)
        }
      >
        <Geometry r={r} />
        {renamingFrame === id ? (
          <input
            className="bw-label dj-rename"
            aria-label="Rename frame"
            autoFocus
            maxLength={500}
            defaultValue={r.label}
            onFocus={(e) => e.target.select()}
            onPointerDown={(e) => e.stopPropagation()}
            onKeyDown={(e) => {
              if (e.key === 'Enter') e.currentTarget.blur();
              if (e.key === 'Escape') {
                e.stopPropagation();
                e.currentTarget.value = r.label || '';
                e.currentTarget.blur();
              }
            }}
            onBlur={(e) => {
              const label = e.target.value.trim();
              if (label && label !== r.label) update(id, { label });
              frameName('');
            }}
          />
        ) : (
          <button
            className="bw-label"
            aria-label={'Edit ' + r.kind}
            onClick={(e) => {
              if (!e.detail) editShape(id);
            }}
          >
            {r.label}
          </button>
        )}
        {!r.locked && (
          <button
            aria-label={'Resize ' + r.kind}
            className="nw-resize"
            onPointerDown={(e) => drag(e, { id }, true)}
          />
        )}
      </article>
    );
  }
  const picked = selection.filter((id) => visibleIds.has(id));
  const first = picked[0],
    firstRect = first ? rect(first) : null;
  const grouped =
    firstRect?.group &&
    picked.every((id) => rect(id).group === firstRect.group);
  function group() {
    const group = grouped ? undefined : uid();
    assign(
      Object.fromEntries(picked.map((id) => [id, { ...rect(id), group }]))
    );
  }
  useEffect(() => {
    if (
      !standalone ||
      !active ||
      gallery ||
      mode !== 'Board' ||
      grant ||
      menu ||
      box ||
      loading
    )
      return;
    function key(e: KeyboardEvent) {
      if (
        e.defaultPrevented ||
        document.querySelector('[role=dialog],.nw-writing') ||
        (e.target as Element)?.closest(
          'input,textarea,select,[contenteditable=true]'
        )
      )
        return;
      const k = e.key.toLowerCase();
      if (e.ctrlKey || e.metaKey) {
        if (k === 'z') {
          e.preventDefault();
          undo(e.shiftKey);
        }
        if (k === 'g' && picked.length > 1) {
          e.preventDefault();
          group();
        }
        if (k === 'a') {
          e.preventDefault();
          select(idsOnBoard);
        }
        return;
      }
      if (e.altKey || e.repeat) return;
      if (k === 'escape' || k === 'v') chooseTool('select');
      if (k === 'h') chooseTool('hand');
      const brushes: Record<string, Brush> = {
        p: 'Pen',
        b: 'Pencil',
        m: 'Marker',
        e: 'Eraser'
      };
      if (brushes[k] && standalone && !loading) {
        pickBrush(brushes[k]);
        chooseTool('ink');
      }
      if (k === 'c') chooseTool('connect');
      if (k === 'n') add();
      if (k === 't') insert('text');
      if (k === 'f') startDrawing('frame');
      if (k === 'enter' && drawing) insert(drawing);
      if (k === '1') fit(true);
      if (
        k === 'delete' &&
        picked.length > 1 &&
        picked.every((id) => rect(id).ink && !rect(id).locked)
      ) {
        const nodes = { ...layout.nodes };
        picked.forEach((id) => delete nodes[id]);
        change({
          ...layout,
          nodes,
          edges: layout.edges.filter((e) => nodes[e.a] && nodes[e.b])
        });
        select([]);
        return;
      }
      if (k === 'delete' && picked.length === 1 && firstRect?.kind)
        removeObject(first);
      if (
        k === 'enter' &&
        picked.length === 1 &&
        firstRect?.kind &&
        !widget(firstRect)
      )
        editShape(first);
    }
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  });
  function rubberBand(e: React.PointerEvent<HTMLDivElement>) {
    if (
      tool !== 'select' ||
      drawing ||
      mode !== 'Board' ||
      e.button ||
      (e.target as Element).closest('article,g,button')
    )
      return;
    const bounds = e.currentTarget.getBoundingClientRect();
    const a = e.clientX - bounds.left,
      b = e.clientY - bounds.top;
    const original = selection;
    pointer(
      e,
      (dx, dy) => {
        ignoreClick.current = true;
        const x = Math.min(a, a + dx),
          y = Math.min(b, b + dy),
          w = Math.abs(dx),
          h = Math.abs(dy);
        mark({
          left: x + scroll.x - camera.current.x,
          top: y + scroll.y - camera.current.y,
          width: w,
          height: h
        });
        const hit = idsOnBoard.filter((id) => {
          const r = rect(id);
          return (
            r.x * zoom - scroll.x < x + w &&
            r.y * zoom - scroll.y < y + h &&
            (r.x + r.w) * zoom - scroll.x > x &&
            (r.y + r.h) * zoom - scroll.y > y
          );
        });
        select(
          e.shiftKey
            ? [
                ...original.filter((id) => !hit.includes(id)),
                ...hit.filter((id) => !original.includes(id))
              ]
            : hit
        );
      },
      () => {
        mark(undefined);
        setTimeout(() => (ignoreClick.current = false), 0);
      },
      () => {
        mark(undefined);
        select(original);
        ignoreClick.current = false;
      }
    );
  }
  const inviteUrl =
    location.origin +
    '/board/share#' +
    (publicLink ? 'view' : 'invite') +
    '=' +
    code +
    (shareView ? '&at=' + cameraLink(scroll) : '');
  const includedIds = idsOnBoard.filter(
    (id) => !widget(rect(id)) && rect(id).kind !== 'media'
  );
  const attached = shapes.filter((id) => rect(id).kind === 'media');
  const plural = (n: number, label: string) =>
    n ? n + ' ' + label + (n === 1 ? '' : 's') : '';
  useEffect(() => {
    if (box !== 'copyBoard') return;
    let live = true;
    countLocal(undefined);
    void Promise.all(
      [...new Set(rows.map((n) => rect(n.id).source || n.id))].map((k) =>
        files.localMedia(account, k)
      )
    )
      .then((list) => {
        if (live) countLocal(list.flat().length);
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [box, account, layout, all]);
  const retired = layout.boards.find(
    (b) => b.trashed && b.id === requestedBoard
  );
  const missing =
    standalone &&
    !gallery &&
    !invitation &&
    !grant &&
    !loading &&
    (unavailable ||
      (!!requestedBoard &&
        requestedBoard !== 'share' &&
        !availableBoards.some((b) => b.id === area) &&
        !joined.some((g) => g.id === area)));
  const due = agenda.data.filter((t) => !t.done && t.due === today());
  if (!active) return null;
  if (missing && retired && !unavailable)
    return (
      <div className="dj-missing">
        <BoardMark />
        <h2>Board in Trash</h2>
        <p>Restore {retired.name} to reopen this board.</p>
        <Button
          variant="contained"
          onClick={() => {
            const key = 'boards.filter.' + account;
            sessionStorage.setItem(key + '.tab', 'Trash');
            sessionStorage.removeItem(key);
            location.assign(overviewUrl(local));
          }}
        >
          Open Boards trash
        </Button>
        <Button href={deskUrl(local)}>Desk</Button>
      </div>
    );
  if (missing)
    return (
      <div className="dj-missing">
        <BoardMark />
        <h2>
          {unavailable ? 'Couldn’t load this board' : 'Board unavailable'}
        </h2>
        <p>
          {unavailable
            ? 'Reconnect to try again.'
            : 'Check your workspace or ask the owner for access.'}
        </p>
        <Button variant="contained" onClick={() => location.reload()}>
          Retry
        </Button>
        <Button href={overviewUrl(local)}>All boards</Button>
        <Button href={boardUrl(requestedBoard!, !local)}>
          Switch workspace
        </Button>
        <Button href={deskUrl(local)}>Desk</Button>
      </div>
    );
  if (standalone && grant)
    return (
      <Guest
        grant={grant}
        api={apiCall}
        close={() => location.assign(overviewUrl(false))}
      />
    );
  return (
    <div
      className={
        'nw' + (full ? ' nw-full' : '') + (standalone ? ' bw-stage' : '')
      }
      onDragStartCapture={(e) => {
        if ((e.target as Element).closest('.bp-drag')) return;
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
      <Dialog
        open={!!original}
        onClose={() => viewOriginal('')}
        maxWidth={false}
      >
        <img
          alt="Original image"
          src={original || undefined}
          style={{ maxWidth: 'none' }}
        />
        <Button
          sx={{ position: 'fixed', top: 18, right: 18 }}
          variant="contained"
          onClick={() => viewOriginal('')}
        >
          Close
        </Button>
      </Dialog>
      {crop && (
        <ImageTools
          src={crop.src}
          initial={rect(crop.id).crop}
          close={() => cropping(undefined)}
          apply={(values) => {
            const { w, h, id } = crop;
            const width = w * (1 - values[0] - values[2]),
              height = h * (1 - values[1] - values[3]),
              k = Math.min(rect(id).w / width, 8000 / height);
            update(id, {
              crop: values,
              w: Math.max(64, width * k),
              h: Math.max(36, height * k)
            });
            cropping(undefined);
          }}
        />
      )}
      <Dialog open={!!assets.length} onClose={() => showAssets([])}>
        <DialogTitle>Place on board</DialogTitle>
        <DialogContent>
          {assets.map((f) => (
            <Button
              key={f.id}
              onClick={() => {
                showAssets([]);
                if (f.blob)
                  upload([new File([f.blob], f.name, { type: f.type })]);
              }}
            >
              {f.name}
            </Button>
          ))}
        </DialogContent>
      </Dialog>
      {picker && (
        <ExistingNotes
          busy={working}
          seed={picker}
          notes={pilot.length ? pilot : ordered.slice().reverse()}
          boards={availableBoards}
          area={board.id}
          nodes={layout.nodes}
          shared={grants.flatMap((g) => (g.board && !g.note ? [g.board] : []))}
          local={local}
          close={() => {
            pickNotes(undefined);
            previewPilot([]);
          }}
          place={(...args) => perform(() => place(...args))}
          jump={jump}
        />
      )}
      {exporting && (
        <BoardExport
          mode={exporting}
          close={() => exportBoard(undefined)}
          board={board}
          view={scroll}
          selection={picked}
          notes={rows}
          nodes={Object.fromEntries(idsOnBoard.map((id) => [id, rect(id)]))}
          edges={layout.edges.filter(
            (e) => visibleIds.has(e.a) && visibleIds.has(e.b)
          )}
          account={account}
          tasks={agenda.data}
          all={all}
          api={api}
          restored={(id) => location.assign(boardUrl(id, local))}
        />
      )}
      {!gallery && (
        <BoardFocus
          key={account}
          account={account}
          board={board.id}
          request={timerRequest}
          consume={() => timing(undefined)}
          record={() => refreshHistory((x) => x + 1)}
        />
      )}
      {dictation && <Dialog open fullWidth maxWidth="sm" onClose={()=>dictate(undefined)}>
       <Studio mode="speech-to-text" insert="Add to note" onText={text=>{
         const current=all.find(n=>n.id===dictation.id);
         if(!current||current.rev!==dictation.rev){error('The note changed. Copy your transcript before closing.');return}
         const next=[current.text,text].filter(Boolean).join('\n');
         if(next.length>10000){error('The text is too long for this note. Copy a shorter section.');return}
         save(current,{text:next});dictate(undefined);
       }}/><Button onClick={()=>dictate(undefined)}>Close</Button>
      </Dialog>}
      {microphone && (
        <BoardAudio
          onTranscript={text=>open({...fresh(),text})}
          close={() => audio(false)}
          add={(file) => addMedia([file])}
        />
      )}
      {scheduleId && (
        <Dialog open onClose={() => setSchedule('')}>
          <DialogTitle>Schedule note</DialogTitle>
          <DialogContent>
            <form
              className="bp-plan"
              onSubmit={(e) => {
                e.preventDefault();
                const date = String(
                  new FormData(e.currentTarget).get('day') || ''
                );
                update(scheduleId, { day: date || undefined });
                setSchedule('');
              }}
            >
              <input
                type="date"
                name="day"
                aria-label="Note date"
                defaultValue={rect(scheduleId).day}
              />
              <button>Save date</button>
            </form>
          </DialogContent>
        </Dialog>
      )}
      <Dialog
        open={!!framePlan}
        onClose={() => plan('')}
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle>Plan this frame</DialogTitle>
        <DialogContent>
          {framePlan && (
            <Planner
              notes={rows.filter(
                (n) => inside(framePlan, n.id) && !rect(n.id).day
              )}
              tasks={agenda.data.filter((t) =>
                shapes.some(
                  (id) =>
                    inside(framePlan, id) &&
                    rect(id).kind === 'tasks' &&
                    matches(rect(id), t)
                )
              )}
              agenda={agenda}
              close={() => plan('')}
              schedule={(values) =>
                assign(
                  Object.fromEntries(
                    Object.entries(values).map(([id, day]) => [
                      id,
                      { ...rect(id), day }
                    ])
                  )
                )
              }
            />
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => plan('')}>Close</Button>
        </DialogActions>
      </Dialog>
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
          <Button
            sx={{ color: 'inherit' }}
            onClick={withActivity(() => undoDrop())}
          >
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
      <Snackbar
        sx={standalone ? { bottom: '124px !important' } : undefined}
        message={notice}
        open={!!notice}
        autoHideDuration={3500}
        onClose={() => notify('')}
      />
      {gallery ? (
        <div className="dj-board-library">
          <div className="dj-heading">
            <div className="dj-date">
              <h2>My boards</h2>
              <small>{local ? 'On this device' : 'Synced Desk'}</small>
            </div>
            <Button
              disabled={loading || unavailable}
              variant="contained"
              startIcon={<AddRounded />}
              onClick={() => popup('new')}
            >
              New board
            </Button>
          </div>
          {loading && <Pending kind="cards" label="Loading boards" />}
          {!loading && !unavailable && (
            <BoardTiles
              manage={manageBoard}
              notify={notify}
              {...{
                account,
                local,
                boards: layout.boards,
                nodes: layout.nodes,
                notes: all,
                joined
              }}
            />
          )}
          {unavailable && (
            <Button onClick={() => location.reload()}>Retry</Button>
          )}
        </div>
      ) : home ? (
        <div className="dj-home">
          <Today
            ready={!loading && !unavailable}
            newBoard={() => popup('new')}
            newNote={(text) => open({ ...fresh(), text })}
          />
          {!loading &&
            !ordered.length &&
            !due.length &&
            !Object.keys(recentTimes(account)).length && (
              <DeskStart local={local} />
            )}
          {!!due.length && (
            <section>
              <div className="dj-heading">
                <h3>Due today</h3>
                <Button href="#tasks">To-Do</Button>
              </div>
              {due.slice(0, 5).map((t) => (
                <a className="dj-task" key={t.id} href="#tasks">
                  {t.title}
                </a>
              ))}
            </section>
          )}
          <BoardTiles
            compact
            {...{
              account,
              local,
              boards: layout.boards,
              nodes: layout.nodes,
              notes: all,
              joined
            }}
          />
          {!!ordered.length && (
            <section>
              <div className="dj-heading">
                <h3>Latest notes</h3>
                <Button href="#notes">Notes</Button>
              </div>
              <div className="dj-grid dn-grid">
                {ordered.slice(-3).reverse().map(card)}
              </div>
            </section>
          )}
        </div>
      ) : library ? (
        <div className="dj-library">
          <div className="dj-heading">
            <h2>Notes</h2>
            <div className="dj-library-actions">
              <Button
                component="label"
                title="Import an older Desk backup"
                startIcon={<DriveFileMoveOutlined />}
              >
                Import
                <input
                  hidden
                  type="file"
                  accept=".json"
                  aria-label="Import Desk pilot backup"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) perform(() => pilotBackup(f));
                    e.target.value = '';
                  }}
                />
              </Button>
              <Button
                onClick={() => toggleEmbedded(true)}
                startIcon={<GridViewRounded />}
              >
                Views
              </Button>
              <Button
                onClick={() =>
                  navigator.onLine
                    ? location.assign(boardUrl(board.id, local))
                    : notify('Reconnect to open Boards.')
                }
                disabled={loading}
                startIcon={<DashboardOutlined />}
              >
                Open Board
              </Button>
              <Button
                variant="contained"
                startIcon={<AddRounded />}
                disabled={loading}
                onClick={() => open(fresh())}
              >
                New note
              </Button>
            </div>
          </div>
          {filters}
          <div className="dj-grid dn-grid">{notes.map(card)}</div>
          {!notes.length && !loading && (
            <EmptyState
              title={ordered.length ? 'No matching notes' : 'No notes yet'}
              action="Create a note"
              onClick={() => open(fresh())}
            />
          )}
        </div>
      ) : (
        <>
          {!standalone && (
            <>
              <Button onClick={() => toggleEmbedded(false)}>All notes</Button>
              {filters}
            </>
          )}
          {standalone ? (
            <BoardTools
              title={board.name}
              local={local}
              isCanvas={mode === 'Board'}
              boards={actions('boards')}
              more={actions('area')}
              history={history.current.at(-1)?.label}
              future={future.current.at(-1)?.label}
              undo={undo}
              add={(tone) => add(0, tone)}
              insert={startDrawing}
              draw={drawing}
              rename={(value) =>
                change({
                  ...layout,
                  boards: layout.boards.map((b) =>
                    b.id === board.id ? { ...b, name: value } : b
                  )
                })
              }
              extra={extra}
              upload={upload}
              tool={tool}
              setTool={chooseTool}
              disabled={loading}
              share={() => {
                if (local || board.id === 'inbox')
                  popup(
                    'copyBoard',
                    board.id === 'inbox' ? 'Shared notes' : board.name
                  );
                else popup('share');
              }}
              results={[
                ...rows.map((n) => ({
                  id: n.id,
                  label: paper.name(n) + ' ' + n.text
                })),
                ...shapes.map((id) => ({
                  id,
                  label: rect(id).label || rect(id).kind || ''
                }))
              ]}
              focus={focus}
              members={
                grants.filter((g) => g.board === board.id && g.joined).length
              }
            />
          ) : (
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
                  <Action
                    name="Sharing and access"
                    onClick={() => popup('share')}
                  >
                    <GroupOutlined />
                  </Action>
                )}
                <Action name="Board options" onClick={actions('area')}>
                  <MoreHorizRounded />
                </Action>
                <Action
                  name="Open Board"
                  onClick={() => location.assign(boardUrl(board.id, local))}
                >
                  <NorthEastRounded />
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
          )}
          {(wire || tool === 'connect') && (
            <button className="nw-call" onClick={() => chooseTool('select')}>
              {wire
                ? 'Choose a note or shape to connect'
                : 'Select the first object'}{' '}
              <CloseRounded />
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
                      Math.max(
                        standalone ? 14 : 5,
                        (board.background === 'dots' ? 18 : 24) * zoom
                      ) +
                      'px ' +
                      Math.max(
                        standalone ? 14 : 5,
                        (board.background === 'dots' ? 18 : 24) * zoom
                      ) +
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
                className={
                  'nw-canvas' +
                  (tool === 'hand' ? ' bw-pan' : '') +
                  (tool === 'connect' ? ' bw-link' : '') +
                  (drawing || tool === 'ink'
                    ? ' bw-draw'
                    : tool === 'select' && standalone
                      ? ' bw-select'
                      : '')
                }
                ref={canvas}
                onPointerDown={drawing ? draw : rubberBand}
                onClick={(e) => {
                  if (ignoreClick.current) return;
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
                            (e) => visibleIds.has(e.a) && visibleIds.has(e.b)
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
                    {mode === 'Board' && shapes.map(shape)}
                    {rows.map(card)}
                    {preview && (
                      <div className="bg-preview" style={objectStyle(preview)}>
                        <Geometry r={preview} />
                        <small>
                          {Math.round(preview.w)} × {Math.round(preview.h)}
                        </small>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}
            {mode === 'Board' && tool === 'ink' && !loading && (
              <InkLayer
                key={brush + board.id}
                dark={
                  board.background === 'night' ||
                  (board.background === 'dots' &&
                    !!document.querySelector('.desk-app[data-todo-dark=true]'))
                }
                brush={brush}
                pick={pickBrush}
                host={canvas}
                view={scroll}
                close={() => chooseTool('select')}
                save={(points, settings) => {
                  const w = latest.current;
                  const nodes = applyInk(
                    w.nodes,
                    board.id,
                    limit,
                    points,
                    settings
                  );
                  if (nodes)
                    change(
                      {
                        ...w,
                        nodes,
                        edges: w.edges.filter((e) => nodes[e.a] && nodes[e.b])
                      },
                      true,
                      settings.brush === 'Eraser' ? 'erase' : 'drawing'
                    );
                }}
              />
            )}
            {drawing && (
              <div className="bw-float bw-context bg-controls">
                <strong>Draw {drawing}</strong>
                <Button onClick={() => insert(drawing)}>Default size</Button>
                <Action
                  name="Cancel drawing"
                  onClick={() => chooseTool('select')}
                >
                  <CloseRounded />
                </Action>
              </div>
            )}
            {marquee && <div className="bw-marquee" style={marquee} />}
            {standalone &&
              mode === 'Board' &&
              firstRect &&
              !marquee &&
              !box &&
              !renamingFrame &&
              !wire &&
              tool === 'select' &&
              (firstRect.kind || picked.length > 1) &&
              (picked.length > 1 || !widget(firstRect)) && (
                <BoardAnchor view={scroll} items={picked.map((id) => rect(id))}>
                  <Action
                    name="Download selection as PNG"
                    onClick={() => exportBoard('png')}
                  >
                    <ImageOutlined />
                  </Action>
                  {firstRect.kind === 'frame' && picked.length === 1 && (
                    <Action name="Plan frame" onClick={() => plan(first)}>
                      <CalendarMonthOutlined />
                    </Action>
                  )}
                  {picked.length > 1 && (
                    <Button onClick={() => insert('frame', undefined, true)}>
                      Frame selection
                    </Button>
                  )}
                  {picked.length > 1 ? (
                    <Button onClick={group} startIcon={<GroupWorkOutlined />}>
                      {grouped ? 'Ungroup' : 'Group'}
                    </Button>
                  ) : (
                    <>
                      {firstRect.ink ? (
                        <InkEdit
                          r={firstRect}
                          top={limit}
                          bottom={
                            Math.min(1, ...idsOnBoard.map((id) => rect(id).z)) -
                            1
                          }
                          apply={(r, copy) => {
                            const id = copy ? uid() : first;
                            assign({ [id]: r });
                            select([id]);
                          }}
                        />
                      ) : firstRect.kind === 'media' ? (
                        /\.(?:png|jpeg|jpg|gif|webp|avif|bmp)$/i.test(
                          firstRect.label || ''
                        ) &&
                        !web(firstRect.label || '') && (
                          <>
                            <Action
                              name="View original"
                              onClick={() =>
                                perform(() => imageAction(first, 'original'))
                              }
                            >
                              <VisibilityOutlined />
                            </Action>
                            <Action
                              name="Crop image"
                              onClick={() =>
                                perform(() => imageAction(first, 'crop'))
                              }
                            >
                              <CropRounded />
                            </Action>
                            <Action
                              name="Fit image"
                              onClick={() =>
                                perform(() => imageAction(first, 'fit'))
                              }
                            >
                              <FitScreenOutlined />
                            </Action>
                            <Action
                              name="Actual size"
                              onClick={() =>
                                perform(() => imageAction(first, 'actual'))
                              }
                            >
                              <AspectRatioRounded />
                            </Action>
                          </>
                        )
                      ) : (
                        <Action
                          name={
                            firstRect.kind === 'frame'
                              ? 'Style frame'
                              : firstRect.kind === 'text'
                                ? 'Edit text'
                                : 'Edit object'
                          }
                          onClick={() => editShape(first)}
                        >
                          <EditOutlined />
                        </Action>
                      )}
                      <Action
                        name="Connect object"
                        onClick={() => connect(first)}
                      >
                        <LinkRounded />
                      </Action>
                      <Action
                        name="Delete object"
                        onClick={() => removeObject(first)}
                      >
                        <DeleteOutlineRounded />
                      </Action>
                    </>
                  )}
                </BoardAnchor>
              )}
            {standalone &&
              mode === 'Board' &&
              !drawing &&
              tool !== 'ink' &&
              !idsOnBoard.length &&
              !loading && <EmptyBoard add={() => add()} />}
            {(!standalone || mode !== 'Board') &&
              !rows.length &&
              (mode !== 'Board' || !shapes.length) &&
              mode !== 'Kanban' && (
                <div className="dn-empty nw-empty">
                  <button
                    onClick={() => add()}
                    aria-label="Create first sticky note"
                  >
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
                  <Action name="Fit all notes" onClick={() => fit(true)}>
                    <CenterFocusStrongRounded />
                  </Action>
                  {standalone && (
                    <>
                      <Action
                        name="Minimap"
                        pressed={mini}
                        onClick={() => toggleMap(!mini)}
                      >
                        <MapOutlined />
                      </Action>
                      <Action
                        name="Full screen"
                        onClick={() =>
                          perform(() =>
                            document.fullscreenElement
                              ? document.exitFullscreen()
                              : document.documentElement.requestFullscreen()
                          )
                        }
                      >
                        <FullscreenRounded />
                      </Action>
                    </>
                  )}
                </div>
                {mini && !!idsOnBoard.length && (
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
                          (x0 + ((e.clientX - b.x) / b.width) * world.w) *
                            zoom -
                          scroll.w / 2,
                        y:
                          (y0 + ((e.clientY - b.y) / b.height) * world.h) *
                            zoom -
                          scroll.h / 2
                      });
                    }}
                  >
                    {idsOnBoard.map((id) => {
                      const r = rect(id);
                      if (r.kind && Object.hasOwn(paths, r.kind)) {
                        const paint = paints(r);
                        return (
                          <path
                            key={id}
                            d={paths[r.kind as Drawing]}
                            transform={
                              'translate(' +
                              r.x +
                              ' ' +
                              r.y +
                              ') scale(' +
                              r.w / 100 +
                              ' ' +
                              r.h / 100 +
                              ')'
                            }
                            fill={
                              r.hollow
                                ? 'none'
                                : paper.noteTones[r.tone ?? 1].band
                            }
                            fillOpacity={r.kind === 'frame' ? 0.16 : 1}
                            stroke={paint.stroke}
                            vectorEffect="non-scaling-stroke"
                          />
                        );
                      }
                      return (
                        <rect
                          key={id}
                          x={r.x}
                          y={r.y}
                          width={r.w}
                          height={r.h}
                          rx="12"
                          fillOpacity={r.kind === 'frame' ? 0.16 : 1}
                          stroke={r.kind === 'frame' ? '#9270d4' : 'none'}
                          vectorEffect="non-scaling-stroke"
                          fill={
                            paper.noteTones[
                              r.tone ?? rows.find((n) => n.id === id)?.tone ?? 0
                            ].band
                          }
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
        </>
      )}
      <Menu
        open={!!menu}
        anchorEl={menu?.at}
        onClose={() => show(null)}
        className="nw-menu"
      >
        {menu?.kind === 'boards' &&
          availableBoards.map((b) =>
            item(
              b.name,
              <DashboardOutlined />,
              () =>
                standalone
                  ? location.assign(boardUrl(b.id, local))
                  : reset(b.id),
              b.id === board.id
            )
          )}
        {menu?.kind === 'boards' &&
          item('New board', <AddRounded />, () => popup('new'))}
        {menu?.kind === 'boards' &&
          joined.map((g) => item(g.name, <GroupOutlined />, () => visit(g)))}
        {standalone &&
          menu?.kind === 'boards' &&
          item('All boards', <GridViewRounded />, () =>
            location.assign(overviewUrl(local))
          )}
        {standalone &&
          menu?.kind === 'area' &&
          (['Board', 'Grid', 'Kanban'] as const).map((v, i) =>
            item(
              v,
              [
                <DashboardOutlined key="b" />,
                <GridViewRounded key="g" />,
                <ViewKanbanOutlined key="k" />
              ][i],
              () => {
                switchMode(v);
                chooseTool('select');
              },
              v === mode
            )
          )}
        {standalone &&
          menu?.kind === 'area' &&
          item('Trash', <DeleteOutlineRounded />, trash)}
        {standalone &&
          menu?.kind === 'area' &&
          item('Return to Desk', <HomeOutlined />, () =>
            location.assign(deskUrl(local))
          )}
        {menu?.kind === 'area' &&
          !standalone &&
          item('Calendar', <CalendarMonthOutlined />, () => extra('calendar'))}
        {menu?.kind === 'area' &&
          !standalone &&
          item('To-Do', <ChecklistRounded />, () => extra('tasks'))}
        {menu?.kind === 'area' &&
          !standalone &&
          item('Timer', <TimerOutlined />, () => extra('timer'))}
        {menu?.kind === 'area' &&
          !standalone &&
          item('Audio', <AddRounded />, () => extra('audio'))}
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
          item('Download board as PNG', <ImageOutlined />, () =>
            exportBoard('png')
          )}
        {menu?.kind === 'area' &&
          item('Save board archive', <FileDownloadOutlined />, () =>
            exportBoard('archive')
          )}
        {menu?.kind === 'area' &&
          item('Restore board archive', <DriveFileMoveOutlined />, () =>
            exportBoard('restore')
          )}
        {menu?.kind === 'area' &&
          item(
            'Download notes and local files (.zip)',
            <FileDownloadOutlined />,
            () => exportBoard('library')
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
          availableBoards.map((b) =>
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
      {box === 'object' && object && layout.nodes[object] && (
        <BoardAnchor panel view={scroll} items={[rect(object)]}>
          <form
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                e.stopPropagation();
                dialog(null);
              }
            }}
            onSubmit={(e) => {
              e.preventDefault();
              perform(submit);
            }}
          >
            <strong>
              {rect(object).kind === 'frame'
                ? 'Frame style'
                : rect(object).kind === 'text'
                  ? 'Edit text'
                  : 'Shape style'}
            </strong>
            <TextField
              fullWidth
              autoFocus
              multiline={rect(object).kind !== 'frame'}
              size="small"
              maxRows={4}
              margin="normal"
              label={rect(object).kind === 'frame' ? 'Frame name' : 'Text'}
              value={name}
              onFocus={(e) => e.target.select()}
              inputProps={{ maxLength: 500 }}
              onChange={(e) => rename(e.target.value)}
            />
            <small>{rect(object).kind === 'text' ? 'Color' : 'Fill'}</small>
            <div className="dj-colors">
              {paper.noteTones.map((c, i) => (
                <button
                  type="button"
                  key={i}
                  aria-label={c.name}
                  style={{ background: c.band }}
                  aria-pressed={tone === i}
                  onClick={() => {
                    paint(i);
                    setPen({ ...pen, hollow: false });
                  }}
                >
                  {tone === i && <CheckRounded />}
                </button>
              ))}
            </div>
            {object && rect(object).kind !== 'text' && (
              <>
                <label className="bg-mode">
                  <input
                    type="checkbox"
                    checked={!!pen.hollow}
                    onChange={(e) =>
                      setPen({ ...pen, hollow: e.target.checked })
                    }
                  />
                  No fill
                </label>
                <small>Outline</small>
                <div className="dj-colors">
                  {paper.noteTones.map((c, i) => (
                    <button
                      type="button"
                      key={i}
                      aria-label={'Outline ' + c.name}
                      aria-pressed={i === (pen.stroke ?? tone)}
                      style={{ background: c.band }}
                      onClick={() => setPen({ ...pen, stroke: i })}
                    >
                      {i === (pen.stroke ?? tone) && <CheckRounded />}
                    </button>
                  ))}
                </div>
                <div className="dj-lines">
                  {[1, 2, 4, 6].map((w) => (
                    <Button
                      key={w}
                      variant={w === (pen.weight ?? 2) ? 'contained' : 'text'}
                      onClick={() => setPen({ ...pen, weight: w })}
                    >
                      <span
                        aria-label={w + ' pixels'}
                        style={{ width: 23, borderTop: w + 'px solid' }}
                      />
                    </Button>
                  ))}
                </div>
              </>
            )}
            <div className="dj-end">
              <Button onClick={() => dialog(null)}>Cancel</Button>
              <Button type="submit" variant="contained">
                Apply
              </Button>
            </div>
          </form>
        </BoardAnchor>
      )}
      <Dialog
        open={!!box && box !== 'object'}
        onClose={() => dialog(null)}
        fullWidth
        maxWidth="xs"
        className="nw-dialog"
      >
        <DialogTitle>
          {
            (
              {
                object: object ? 'Edit ' + rect(object).kind : 'Edit object',
                copyBoard: 'Share this board',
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
          {box === 'copyBoard' && (
            <>
              <div className="dj-share">
                <strong>{local ? 'On this device' : 'Personal inbox'}</strong>
                <p>
                  Create a private synced copy to share. Your original stays
                  here.
                </p>
                <small>Included</small>
                <div>
                  {[
                    plural(rows.length, 'note'),
                    plural(includedIds.length - rows.length, 'shape'),
                    plural(
                      layout.edges.filter(
                        (e) =>
                          includedIds.includes(e.a) && includedIds.includes(e.b)
                      ).length,
                      'connection'
                    )
                  ]
                    .filter(Boolean)
                    .join(', ') || 'Empty board'}
                </div>
                <small>Left out</small>
                <div>
                  {[
                    localFiles === undefined
                      ? 'Attachments'
                      : plural(localFiles, 'local file'),
                    plural(attached.length, 'media object'),
                    plural(
                      shapes.filter((id) => widget(rect(id))).length,
                      'widget'
                    ),
                    rows.some((n) => n.link) ? 'saved page addresses' : '',
                    'cloud files'
                  ]
                    .filter(Boolean)
                    .join(', ')}
                </div>
                {rows.some((n) => /https?:/.test(n.text)) && (
                  <p>Links in note text stay visible.</p>
                )}
                {!!linked.length && <p>Linked notes become separate copies.</p>}
              </div>
              {syncedAccount ? (
                <TextField
                  label="Board name"
                  margin="normal"
                  fullWidth
                  value={name}
                  inputProps={{ maxLength: 48 }}
                  onChange={(e) => rename(e.target.value)}
                />
              ) : (
                <Button
                  variant="contained"
                  href="/board#sync"
                  target="_blank"
                  rel="noopener"
                  startIcon={<NorthEastRounded />}
                >
                  Sign in to continue
                </Button>
              )}
              {!syncedAccount && (
                <small className="dj-auth">Return here after signing in.</small>
              )}
            </>
          )}
          {box === 'join' && invitation && name === invitation ? (
            <p>
              Accept this one-time invitation with your current Desk account?
            </p>
          ) : (
            box &&
            ['new', 'name', 'lane', 'join'].includes(box) && (
              <TextField
                autoFocus
                fullWidth
                margin="dense"
                label={box === 'join' ? 'Invitation code' : 'Name'}
                value={name}
                inputProps={{
                  maxLength: box === 'join' ? 500 : box === 'lane' ? 32 : 48
                }}
                onChange={(e) => rename(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && name.trim()) perform(submit);
                }}
              />
            )
          )}
          {box === 'new' && (
            <div className="board-presets">
              {[['', 'Blank board'], ...templates].map(([id, title]) => (
                <Button
                  key={id}
                  variant={preset === id ? 'contained' : 'outlined'}
                  onClick={() => {
                    setPreset(id);
                    if (!name || templates.some((t) => t[1] === name))
                      rename(title);
                  }}
                >
                  {title}
                </Button>
              ))}
            </div>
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
              {board.id === 'inbox' && standalone && (
                <Button
                  startIcon={<ContentCopyRounded />}
                  onClick={() => popup('copyBoard', 'Shared notes')}
                >
                  Copy to a shareable board
                </Button>
              )}
              {board.id === 'inbox' && (
                <Button startIcon={<AddRounded />} onClick={() => popup('new')}>
                  New board
                </Button>
              )}
              {standalone && board.id !== 'inbox' && (
                <Button
                  startIcon={<LinkRounded />}
                  onClick={withActivity(() =>
                    copy(
                      location.origin +
                        boardUrl(board.id, false) +
                        '#at=' +
                        cameraLink(scroll)
                    )
                  )}
                >
                  Copy board link
                </Button>
              )}
              {board.id !== 'inbox' && (
                <div className="dj-share">
                  <small>
                    Board links work for people who already have access.
                  </small>
                  {!!linked.length && (
                    <>
                      <p>
                        Linked notes stay private. Share a separate copy to
                        include them.
                      </p>
                      <Button onClick={() => popup('copyBoard', board.name)}>
                        Copy with linked notes
                      </Button>
                    </>
                  )}
                  {!!attached.length && <p>Standalone media stays private.</p>}
                  <Button
                    variant="outlined"
                    startIcon={<ShareOutlined />}
                    onClick={() => share()}
                  >
                    Invite
                  </Button>
                  <Button
                    onClick={() => {
                      share();
                      publish(true);
                    }}
                  >
                    Public view
                  </Button>
                </div>
              )}
              <Button
                startIcon={<InboxOutlined />}
                onClick={() => popup('join')}
              >
                Join with a link or code
              </Button>
              {board.id === 'inbox' && (
                <p>
                  Share individual notes from their menu. Create a separate
                  board to invite people to a collection.
                </p>
              )}
              {grants
                .filter((g) => !standalone || g.board === board.id)
                .map((g) => (
                  <div key={g.id} className="nw-choice">
                    <span>
                      {g.name} ·{' '}
                      {g.publicLink
                        ? 'Anyone with link'
                        : g.joined
                          ? 'Member'
                          : 'Invitation'}{' '}
                      · {g.role}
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
                  {publicLink
                    ? 'Anyone with this link can view the board until you revoke access.'
                    : 'One use within 24 hours. Send privately to someone with a Desk account.'}
                </p>
                <TextField
                  fullWidth
                  label="Share link"
                  value={inviteUrl}
                  InputProps={{ readOnly: true }}
                  onFocus={(e) => e.target.select()}
                />
                <Button
                  startIcon={<ContentCopyRounded />}
                  onClick={withActivity(() => copy(inviteUrl))}
                >
                  Copy link
                </Button>
              </>
            ) : (
              <>
                <p>
                  {invite
                    ? 'Share the title, text and formatting of this note.'
                    : 'Share current and future notes on this board, including their text, arrangement and connections.'}
                </p>
                {!invite && (
                  <div className="bw-share-choices">
                    <Button
                      variant={!publicLink ? 'contained' : 'outlined'}
                      onClick={() => publish(false)}
                    >
                      Private invite
                    </Button>
                    <Button
                      variant={publicLink ? 'contained' : 'outlined'}
                      onClick={() => publish(true)}
                    >
                      Anyone with link
                    </Button>
                  </div>
                )}
                {publicLink ? (
                  <p>
                    View only. No sign-in needed. Synced files stay private.
                  </p>
                ) : (
                  <>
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
                )}
                {!invite && mode === 'Board' && (
                  <label className="bw-view-check">
                    <input
                      type="checkbox"
                      checked={shareView}
                      onChange={(e) => withView(e.target.checked)}
                    />{' '}
                    Start at my current view
                  </label>
                )}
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
          <Button onClick={() => dialog(null)}>
            {box === 'copyBoard' ? 'Cancel' : 'Close'}
          </Button>
          {box &&
            box !== 'share' &&
            (box !== 'copyBoard' || !!syncedAccount) &&
            !code && (
              <Button
                variant="contained"
                disabled={
                  working ||
                  (!['edge', 'invite', 'object'].includes(box) && !name.trim())
                }
                onClick={() => perform(submit)}
              >
                {box === 'invite'
                  ? 'Create link'
                  : box === 'copyBoard'
                    ? 'Create private copy'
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
export function SharedBoard({ api, code }: { api: Api; code: string }) {
  const [owner, id, secret] = code.split('.');
  const view = useCallback(
    <T,>() => api<T>('boardPublic', { owner, grant: id, code: secret }),
    [api, owner, secret, id]
  );
  return (
    <Guest
      grant={{ id, name: 'Shared board', role: 'read' }}
      api={view}
      close={() => location.assign('/board')}
    />
  );
}
type GuestBoard = {
  background?: string;
  objects?: Record<string, Rect>;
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
  Object.assign(positions, board?.objects);
  const free =
    !!Object.keys(board?.objects || {}).length ||
    board?.notes.some((item) => item.rect);
  const guestRects = Object.values(positions).filter((r): r is Rect => !!r);
  const dx = 24 - Math.min(24, ...guestRects.map((r) => r.x)),
    dy = 24 - Math.min(24, ...guestRects.map((r) => r.y));
  if (standalone && !n)
    return (
      <GuestCanvas
        problem={problem}
        board={board}
        positions={positions}
        grant={grant}
        close={close}
        open={(item) => {
          edit(item);
          files([]);
          error('');
        }}
      />
    );
  return (
    <Dialog
      open
      fullWidth
      maxWidth="lg"
      className="nw-dialog"
      onClose={n ? () => edit(undefined) : close}
    >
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
              <Button onClick={withActivity(() => browse(n.id))}>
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
            onClick={withActivity(async () => {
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
            })}
          >
            Save edits
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
}

function GuestCanvas({
  board,
  grant,
  problem,
  positions,
  open,
  close
}: {
  board?: GuestBoard;
  grant: Grant;
  problem: string;
  positions: Record<string, Rect | undefined>;
  open: (n: GuestNote) => void;
  close: () => void;
}) {
  const {
    canvas,
    view: v,
    go,
    magnify
  } = useNoteCamera('share.' + grant.id, true, false);
  const began = useRef(false);
  const fit = () => {
    const boxes = Object.values(positions).filter((r): r is Rect => !!r);
    if (!boxes.length) return;
    const l = Math.min(...boxes.map((r) => r.x)),
      r = Math.max(...boxes.map((r) => r.x + r.w)),
      t = Math.min(...boxes.map((r) => r.y)),
      b = Math.max(...boxes.map((r) => r.y + r.h));
    const z = Math.max(
      0.00001,
      Math.min(1, (v.w - 48) / (r - l), (v.h - 160) / (b - t))
    );
    go({
      ...v,
      z,
      x: ((l + r) * z) / 2 - v.w / 2,
      y: ((t + b) * z) / 2 - v.h / 2
    });
  };
  useEffect(() => {
    if (!board || began.current) return;
    began.current = true;
    document.title = board.name + ' · Toolso.me Board';
    const initial = cameraAt(startCamera, v);
    if (initial) go({ ...v, ...initial });
    else fit();
  }, [board]);
  return (
    <div className="nw bw-stage">
      <div className="bw-float bw-identity">
        <BoardMark />
        <strong>{board?.name || 'Shared board'}</strong>
      </div>
      <div className="bw-float bw-right">
        <span>{grant.role === 'edit' ? 'Can edit' : 'View only'}</span>
        <Action name="Close board" onClick={close}>
          <CloseRounded />
        </Action>
      </div>
      <div
        className="nw-work nw-Board"
        data-surface={board?.background || 'dots'}
        style={{
          backgroundPosition: -v.x + 'px ' + -v.y + 'px',
          backgroundSize:
            Math.max(14, 18 * v.z) + 'px ' + Math.max(14, 18 * v.z) + 'px'
        }}
      >
        <div className="nw-canvas" ref={canvas}>
          <div>
            <div
              className="dn-grid"
              style={{
                width: 1,
                height: 1,
                transformOrigin: '0 0',
                transform:
                  'translate3d(' +
                  -v.x +
                  'px,' +
                  -v.y +
                  'px,0) scale(' +
                  v.z +
                  ')'
              }}
            >
              {board && (
                <>
                  <svg
                    className="nw-lines"
                    width="1"
                    height="1"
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
                  {Object.entries(board.objects || {}).map(([id, r]) =>
                    r.ink ? (
                      <article
                        className="ink-shape"
                        key={id}
                        style={objectStyle(r)}
                      >
                        <InkImage r={r} />
                      </article>
                    ) : (
                      <article
                        className="bw-object"
                        data-object={r.kind}
                        key={id}
                        style={objectStyle(r)}
                      >
                        <Geometry r={r} />
                        <span className="bw-label">{r.label}</span>
                      </article>
                    )
                  )}
                  {board.notes.map((item) => {
                    const r = item.rect || {
                      x: -135,
                      y: -119,
                      w: 270,
                      h: 238,
                      z: 1
                    };
                    return (
                      <article
                        key={item.id}
                        style={{
                          left: r.x,
                          top: r.y,
                          width: r.w,
                          height: r.h,
                          zIndex: r.z,
                          ...paper.notePaint(item.tone)
                        }}
                      >
                        <header className="nw-head">
                          <button
                            className="nw-grab"
                            onClick={() => open(item)}
                          >
                            <strong>{paper.name(item)}</strong>
                          </button>
                        </header>
                        <div className="dn-body" onClick={() => open(item)}>
                          <Preview note={item} account={grant.id} items={[]} />
                        </div>
                      </article>
                    );
                  })}
                </>
              )}
            </div>
          </div>
        </div>
        {(!board || !Object.values(positions).length) && (
          <div
            className="bw-welcome"
            role={problem || board ? 'status' : undefined}
          >
            {problem ||
              (!board ? (
                <Pending kind="result" label="Opening shared board" />
              ) : (
                'This board is empty'
              ))}
          </div>
        )}
        <div className="nw-zoom">
          <Action name="Zoom out" onClick={() => magnify(v.z / 1.2)}>
            <ZoomOutRounded />
          </Action>
          <button className="nw-percent" onClick={() => magnify(1)}>
            {Math.round(v.z * 100)}%
          </button>
          <Action name="Zoom in" onClick={() => magnify(v.z * 1.2)}>
            <ZoomInRounded />
          </Action>
          <Action name="Fit all notes" onClick={fit}>
            <CenterFocusStrongRounded />
          </Action>
        </div>
      </div>
    </div>
  );
}
