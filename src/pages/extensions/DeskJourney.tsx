import React, { useState, useEffect } from 'react';
import BoardActions, { type SelectedBoard } from './BoardActions';
import type { Manage } from './boardLibrary';
import {
  MoreHorizRounded,
  PushPinRounded,
  PushPinOutlined,
  DeleteOutlineOutlined,
  HistoryRounded,
  GridViewRounded,
  PeopleOutlineRounded
} from '@mui/icons-material';
import {
  Button,
  IconButton,
  Tooltip,
  InputAdornment,
  TextField
} from '@mui/material';
import {
  SearchRounded,
  TodayOutlined,
  StickyNote2Outlined,
  DashboardOutlined,
  ChecklistRounded,
  TimerOutlined,
  DeleteOutlineRounded,
  AddRounded,
  ArrowForwardRounded
} from '@mui/icons-material';
import {
  overviewUrl,
  boardUrl,
  rememberDesk,
  recentTimes
} from './boardLocation';
import type { Area, Rect } from './NoteWorkspace';
import type { Note } from './DeskNotes';
import { noteTones } from './noteTools';

import { EmptyState } from '../../components/experience/Feedback';
export function Navigation({ tab, local }: { tab: string; local: boolean }) {
  useEffect(() => {
    rememberDesk(local, tab);
  }, [tab, local]);
  return (
    <nav className="dj-nav" aria-label="Desk tools">
      {(
        [
          ['today', 'Today', <TodayOutlined />],
          ['notes', 'Notes', <StickyNote2Outlined />],
          ['boards', 'Boards', <DashboardOutlined />],
          ['tasks', 'To-Do', <ChecklistRounded />],
          ['timer', 'Timer', <TimerOutlined />],
          ['trash', 'Trash', <DeleteOutlineRounded />]
        ] as const
      ).map(([id, label, icon]) => (
        <a
          key={id}
          title={label}
          aria-label={label}
          aria-current={tab === id ? 'page' : undefined}
          href={id === 'boards' ? overviewUrl(local) : '#' + id}
        >
          {icon}
          <span>{label}</span>
        </a>
      ))}
    </nav>
  );
}
export function BoardTiles({
  account,
  local,
  boards,
  nodes,
  notes,
  joined = [],
  manage,
  notify,
  compact = false
}: {
  account: string;
  local: boolean;
  boards: Area[];
  nodes: Record<string, Rect>;
  notes: Note[];
  joined?: { id: string; name: string; role: string }[];
  compact?: boolean;
  manage?: Manage;
  notify?: (s: string) => void;
}) {
  const key = 'boards.filter.' + account;
  const [q, search] = useState(() =>
    compact ? '' : sessionStorage.getItem(key) || ''
  );
  const [selected, menu] = useState<SelectedBoard>();
  const filters = [
    'All',
    'Pinned',
    'Recent',
    ...(local ? [] : ['Shared with me']),
    'Trash'
  ];
  const icons: Record<string, React.ReactElement> = {
    All: <GridViewRounded />,
    Pinned: <PushPinOutlined />,
    Recent: <HistoryRounded />,
    'Shared with me': <PeopleOutlineRounded />,
    Trash: <DeleteOutlineOutlined />
  };
  const [filter, choose] = useState(() =>
    compact
      ? 'Recent'
      : filters.find((v) => v === sessionStorage.getItem(key + '.tab')) || 'All'
  );
  const recent = recentTimes(account);
  const reset = () => {
    search('');
    choose('All');
    sessionStorage.removeItem(key);
    sessionStorage.removeItem(key + '.tab');
  };
  const list = [...boards, ...joined]
    .filter((b) => !!('trashed' in b && b.trashed) === (filter === 'Trash'))
    .filter((b) => filter !== 'Pinned' || ('pinned' in b && b.pinned))
    .filter(
      (b) =>
        (filter === 'Shared with me'
          ? 'role' in b
          : filter === 'Recent'
            ? recent[b.id]
            : true) && b.name.toLowerCase().includes(q.toLowerCase().trim())
    )
    .sort(
      (a, b) =>
        (filter === 'All'
          ? Number(!!('pinned' in b && b.pinned)) -
            Number(!!('pinned' in a && a.pinned))
          : 0) || (recent[b.id] || 0) - (recent[a.id] || 0)
    );
  useEffect(() => {
    if (!compact) {
      const prev = Number(sessionStorage.getItem(key + '.scroll'));
      if (prev) window.scrollTo(0, prev);
      const save = () =>
        sessionStorage.setItem(key + '.scroll', String(window.scrollY));
      window.addEventListener('pagehide', save);
      return () => window.removeEventListener('pagehide', save);
    }
  }, [compact, key]);
  if (compact && !list.length) return null;
  return (
    <section className="dj-boards">
      {compact ? (
        <div className="dj-heading">
          <h3>Recent boards</h3>
          <Button href={overviewUrl(local)} endIcon={<ArrowForwardRounded />}>
            Boards
          </Button>
        </div>
      ) : (
        <div className="dj-heading">
          <div
            className="dj-board-filters"
            role="group"
            aria-label="Filter boards"
          >
            {filters.map((x) => (
              <Button
                key={x}
                startIcon={icons[x]}
                title={x}
                aria-label={x}
                aria-pressed={x === filter}
                onClick={() => {
                  choose(x);
                  sessionStorage.setItem(key + '.tab', x);
                }}
              >
                <span className="dj-filter-title">{x}</span>
              </Button>
            ))}
          </div>
          <TextField
            size="small"
            type="search"
            placeholder="Search boards"
            inputProps={{ 'aria-label': 'Search boards' }}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <SearchRounded fontSize="small" />
                </InputAdornment>
              )
            }}
            value={q}
            onChange={(e) => {
              search(e.target.value);
              sessionStorage.setItem(key, e.target.value);
            }}
          />
        </div>
      )}
      <div className="dj-tiles">
        {list.slice(0, compact ? 3 : undefined).map((b) => {
          const objects = Object.entries(nodes)
            .filter(
              ([id, r]) =>
                r.board === b.id &&
                (r.kind ||
                  notes.some((n) => n.id === (r.source || id) && !n.deleted))
            )
            .slice(0, 48);
          if (b.id === 'inbox')
            notes
              .filter((n) => !n.deleted && !nodes[n.id])
              .slice(0, 6)
              .forEach((n, i) =>
                objects.push([
                  n.id,
                  {
                    board: 'inbox',
                    x: (i % 3) * 292,
                    y: Math.floor(i / 3) * 250,
                    w: 270,
                    h: 238,
                    z: 1,
                    lane: 0,
                    locked: false
                  }
                ])
              );
          const minX = Math.min(...objects.map(([, r]) => r.x)),
            minY = Math.min(...objects.map(([, r]) => r.y));
          const width = Math.max(...objects.map(([, r]) => r.x + r.w)) - minX,
            height = Math.max(...objects.map(([, r]) => r.y + r.h)) - minY;
          const trashed = 'trashed' in b && b.trashed,
            pinned = 'pinned' in b && b.pinned;
          const Tile = trashed ? 'div' : 'a';
          return (
            <div key={b.id} className="dj-board-card" data-pinned={!!pinned}>
              <Tile
                className="dj-tile"
                {...(trashed ? {} : { href: boardUrl(b.id, local) })}
              >
                <div>
                  {objects.length ? (
                    <svg
                      viewBox={[minX, minY, width, height].join(' ')}
                      aria-hidden
                    >
                      {objects
                        .sort((a, b) => a[1].z - b[1].z)
                        .map(([id, r]) => (
                          <g
                            key={id}
                            transform={'translate(' + r.x + ' ' + r.y + ')'}
                          >
                            {r.ink ? (
                              <polyline
                                points={r.ink.points
                                  .map(
                                    ([x, y]) =>
                                      (x * r.w) / 10000 +
                                      ',' +
                                      (y * r.h) / 10000
                                  )
                                  .join(' ')}
                                stroke={r.ink.color}
                                strokeWidth={r.ink.width}
                                opacity={r.ink.opacity / 100}
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                fill="none"
                              />
                            ) : (
                              <rect
                                width={r.w}
                                height={r.h}
                                rx={12}
                                fill={
                                  noteTones[
                                    r.tone ??
                                      notes.find(
                                        (n) => n.id === (r.source || id)
                                      )?.tone ??
                                      0
                                  ]?.paper
                                }
                                opacity={r.kind === 'frame' ? 0.35 : 1}
                              />
                            )}
                            {!r.kind && (
                              <>
                                <rect
                                  width={r.w}
                                  height={32}
                                  rx={6}
                                  fill={
                                    noteTones[
                                      notes.find(
                                        (n) => n.id === (r.source || id)
                                      )?.tone ?? 0
                                    ].band
                                  }
                                />
                                {[0.68, 0.84, 0.49].map((p, i) => (
                                  <rect
                                    key={p}
                                    x={16}
                                    y={52 + i * 21}
                                    width={r.w * p}
                                    height={7}
                                    rx={3}
                                    fill="#4c413435"
                                  />
                                ))}
                              </>
                            )}
                          </g>
                        ))}
                    </svg>
                  ) : (
                    <DashboardOutlined />
                  )}
                </div>
                <b title={b.name}>{b.name}</b>
                <small>
                  {'role' in b
                    ? 'Shared · ' +
                      (b.role === 'edit' ? 'Can edit' : 'View only')
                    : local
                      ? 'On this device'
                      : 'Synced'}
                  {recent[b.id]
                    ? ' · ' +
                      new Date(recent[b.id]).toLocaleString(undefined, {
                        month: 'short',
                        day: 'numeric',
                        hour: 'numeric',
                        minute: '2-digit'
                      })
                    : ''}
                </small>
              </Tile>
              {pinned && !trashed && (
                <span
                  className="dj-board-pin"
                  aria-label="Pinned"
                  title="Pinned"
                >
                  <PushPinRounded />
                </span>
              )}
              {manage && (
                <Tooltip title="Board options">
                  <IconButton
                    className="dj-board-more"
                    aria-label={'Manage ' + b.name}
                    aria-haspopup="menu"
                    aria-expanded={selected?.board.id === b.id}
                    onClick={(e) => menu({ board: b, anchor: e.currentTarget })}
                  >
                    <MoreHorizRounded />
                  </IconButton>
                </Tooltip>
              )}
            </div>
          );
        })}
      </div>
      {selected && manage && notify && (
        <BoardActions
          selected={selected}
          reset={reset}
          close={() => menu(undefined)}
          local={local}
          manage={manage}
          notify={notify}
        />
      )}
      {!list.length && (
        <EmptyState
          title={
            q
              ? 'No matching boards'
              : filter === 'Trash'
                ? 'No boards in Trash'
                : filter === 'Pinned'
                  ? 'No pinned boards yet'
                  : filter === 'Recent'
                    ? 'No recently opened boards'
                    : 'No boards shared with you yet'
          }
          action="Show all boards"
          onClick={reset}
        />
      )}
    </section>
  );
}
export function Today({
  newNote,
  newBoard,
  ready
}: {
  newNote: (text: string) => void;
  newBoard: () => void;
  ready: boolean;
}) {
  const [text, set] = useState('');
  return (
    <>
      <div className="dj-heading">
        <div className="dj-date">
          <h2>Today</h2>
          <small>
            {new Date().toLocaleDateString(undefined, {
              weekday: 'long',
              month: 'long',
              day: 'numeric'
            })}
          </small>
        </div>
        <Button
          disabled={!ready}
          variant="outlined"
          startIcon={<DashboardOutlined />}
          onClick={newBoard}
        >
          Create board
        </Button>
      </div>
      <form
        className="dj-capture"
        onSubmit={(e) => {
          e.preventDefault();
          newNote(text);
          set('');
        }}
      >
        <StickyNote2Outlined />
        <input
          maxLength={12000}
          aria-label="Quick capture"
          placeholder="Capture a thought…"
          value={text}
          onChange={(e) => set(e.target.value)}
        />
        <Button
          disabled={!ready}
          type="submit"
          variant="contained"
          startIcon={<AddRounded />}
        >
          New note
        </Button>
      </form>
    </>
  );
}

export function DeskStart({ local }: { local: boolean }) {
  return (
    <div className="dj-starters">
      <a href={overviewUrl(local)}>
        <svg viewBox="0 0 220 100" aria-hidden="true">
          <g fill="#9ca5c1" opacity=".35">
            {Array.from({ length: 96 }, (_, i) => (
              <circle
                key={i}
                cx={8 + 13 * (i % 16)}
                cy={17 + 13 * Math.floor(i / 16)}
                r="1"
              />
            ))}
          </g>
          <path
            d="M74 47C130 45 95 75 144 72"
            fill="none"
            stroke="#727dd2"
            strokeWidth="2"
            strokeDasharray="4 3"
          />
          <g transform="rotate(-8 68 42)">
            <rect x="40" y="17" width="62" height="58" rx="7" fill="#ffdd81" />
            <rect x="50" y="32" width="28" height="4" rx="2" fill="#976733" />
            <path
              d="M50 45h39m-39 9h30"
              stroke="#bc8f4d"
              strokeWidth="2.5"
              strokeLinecap="round"
            />
          </g>
          <g transform="rotate(8 153 51)">
            <rect x="128" y="31" width="55" height="51" rx="7" fill="#91ddd0" />
            <path
              d="M140 47h27m-27 10h19"
              stroke="#338a7b"
              strokeWidth="3"
              strokeLinecap="round"
            />
          </g>
          <path
            d="M108 23l18 7-8 3-4 9z"
            fill="#5968db"
            stroke="#ffffff"
            strokeWidth="1.5"
          />
        </svg>
        <span>
          Open your boards
          <ArrowForwardRounded />
        </span>
      </a>
      <a href="#tasks">
        <svg viewBox="0 0 220 100" aria-hidden="true">
          <g transform="rotate(5 110 50)">
            <rect x="66" y="13" width="88" height="76" rx="10" fill="#77cfc2" />
            <rect x="72" y="19" width="76" height="64" rx="6" fill="#fff" />
            <rect x="95" y="9" width="30" height="12" rx="4" fill="#258477" />
            <g strokeLinecap="round" strokeLinejoin="round" fill="none">
              <path
                d="M84 37l3 3 6-7m-9 18 3 3 6-7"
                stroke="#279887"
                strokeWidth="3"
              />
              <rect
                x="84"
                y="62"
                width="9"
                height="9"
                rx="2"
                stroke="#c5cce2"
                strokeWidth="2"
              />
              <path
                d="M103 37h30m-30 14h22m-22 15h27"
                stroke="#c5cce2"
                strokeWidth="3"
              />
            </g>
          </g>
          <path
            d="M51 32l-7-4m12-4-3-9m109 61 7 2m-8 4 3 6"
            strokeWidth="3"
            stroke="#4bb8a6"
            strokeLinecap="round"
          />
        </svg>
        <span>
          Plan your tasks
          <ArrowForwardRounded />
        </span>
      </a>
      <a href="#timer">
        <svg viewBox="0 0 220 100" aria-hidden="true">
          <path
            d="M109 25V10m-8 0h16m20 19 6-7"
            stroke="#b7683b"
            strokeWidth="7"
            strokeLinecap="round"
          />
          <circle cx="110" cy="55" r="35" fill="#ffa675" />
          <circle cx="110" cy="55" r="28" fill="#fff4df" />
          <path d="M110 30A25 25 0 0 1 132 67L110 55Z" fill="#ffcd98" />
          <path
            d="M110 37v18l15 8"
            stroke="#a9532c"
            strokeWidth="4"
            fill="none"
            strokeLinecap="round"
          />
          <circle cx="110" cy="55" r="4" fill="#a9532c" />
          <path
            d="M60 45h-9m13 10H42m18 10h-8m106-26 9-4m-9 13h12"
            stroke="#faa46a"
            strokeWidth="3"
            strokeLinecap="round"
          />
        </svg>
        <span>
          Start a focus session
          <ArrowForwardRounded />
        </span>
      </a>
    </div>
  );
}
