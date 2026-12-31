import {
  Pending,
  ErrorFallback,
  EmptyState
} from '../../components/experience/Feedback';
import React, { useEffect, useState } from 'react';
import { Dialog, DialogContent, DialogTitle, IconButton } from '@mui/material';
import {
  SearchRounded,
  CloseRounded,
  ArrowOutwardRounded,
  StickyNote2Outlined,
  DashboardOutlined,
  ChecklistRounded,
  ViewSidebarOutlined
} from '@mui/icons-material';
import type { Api, Area } from './NoteWorkspace';
import type { Note } from './DeskNotes';
import type { Task } from './todo/model';
import { name } from './noteTools';
import { boardUrl, overviewUrl, recentTimes } from './boardLocation';

type Index = {
  value: { boards: Area[]; nodes: Record<string, { board: string }> };
  joined: { id: string; name: string }[];
};
export function DeskSidebar({
  account,
  local,
  api,
  tab,
  children
}: {
  account?: string;
  local: boolean;
  api: Api;
  tab: string;
  children: React.ReactNode;
}) {
  const [index, set] = useState<Index>(),
    [open, toggle] = useState(false),
    [q, search] = useState(''),
    [notes, read] = useState<Note[]>([]),
    [tasks, list] = useState<Task[]>([]);
  const [collapsed, fold] = useState(
    () => localStorage.getItem('desk.rail') === 'small'
  );
  const [attempt, retry] = useState(0);
  const [loading, load] = useState(false),
    [error, warn] = useState(false);
  useEffect(() => {
    const root = document.querySelector('.desk-app');
    root?.classList.toggle('dj-narrow', collapsed);
    localStorage.setItem('desk.rail', collapsed ? 'small' : 'wide');
    return () => root?.classList.remove('dj-narrow');
  }, [collapsed]);
  useEffect(() => {
    if (!account) return;
    let active = true;
    const refresh = () => {
      if (!document.hidden)
        void api<Index>('boardRead', { account })
          .then((v) => {
            if (active) set(v);
          })
          .catch(() => {});
    };
    refresh();
    window.addEventListener('focus', refresh);
    window.addEventListener('desk-board-refresh', refresh);
    window.addEventListener('desk-board-managed', refresh);
    return () => {
      active = false;
      window.removeEventListener('focus', refresh);
      window.removeEventListener('desk-board-refresh', refresh);
      window.removeEventListener('desk-board-managed', refresh);
    };
  }, [account, api, tab, open]);
  useEffect(() => {
    const keys = (e: KeyboardEvent) => {
      if (
        (e.ctrlKey || e.metaKey) &&
        e.key.toLowerCase() === 'k' &&
        !document.querySelector('[role=dialog],.nw-writing') &&
        account &&
        matchMedia('(min-width:801px)').matches
      ) {
        e.preventDefault();
        toggle(true);
      }
    };
    window.addEventListener('keydown', keys);
    return () => window.removeEventListener('keydown', keys);
  }, [account]);
  useEffect(() => {
    if (!open || !account) return;
    let active = true;
    load(true);
    warn(false);
    Promise.all([
      api<{ notes: Note[] }>('pull', { account }),
      api<{ tasks: Task[] }>('pull', { account }, '/api/tasks')
    ])
      .then(([a, b]) => {
        if (active) {
          read(a.notes.filter((n) => !n.deleted));
          list(b.tasks.filter((t) => !t.deleted));
        }
      })
      .catch(() => {
        if (active) warn(true);
      })
      .finally(() => {
        if (active) load(false);
      });
    return () => {
      active = false;
    };
  }, [api, account, open, attempt]);
  const recent = recentTimes(account || '');
  const boards = [
    ...(index?.value.boards || []).filter((b) => !b.trashed),
    ...(index?.joined || [])
  ].sort(
    (a, b) =>
      Number(!!('pinned' in b && b.pinned)) -
        Number(!!('pinned' in a && a.pinned)) ||
      (recent[b.id] || 0) - (recent[a.id] || 0)
  );
  const query = q.trim().toLowerCase();
  const matches = (s: string) => s.toLowerCase().includes(query);
  const result: {
    label: string;
    kind: string;
    url: string;
    icon: React.ReactNode;
    task?: string;
  }[] = [
    ...boards
      .filter((b) => matches(b.name))
      .map((b) => ({
        label: b.name,
        kind: 'Board',
        url: boardUrl(b.id, local),
        icon: <DashboardOutlined />
      })),
    ...notes
      .filter((n) =>
        matches([name(n), n.text, n.link?.origin, n.design?.tags].join(' '))
      )
      .map((n) => ({
        label: name(n),
        kind: 'Note',
        url:
          boardUrl(index?.value.nodes[n.id]?.board || 'inbox', local) +
          (local ? '&' : '#') +
          'note=' +
          n.id,
        icon: <StickyNote2Outlined />
      })),
    ...tasks
      .filter((t) => matches(t.title))
      .map((t) => ({
        label: t.title,
        kind: 'To-Do',
        url: '#tasks',
        task: t.id,
        icon: <ChecklistRounded />
      }))
  ].slice(0, 24);
  function follow(r: (typeof result)[number]) {
    if ('task' in r) {
      sessionStorage.setItem('desk.jump.task', String(r.task));
      window.dispatchEvent(new Event('desk-jump-task'));
    }
    close();
  }
  const close = () => {
    toggle(false);
    search('');
  };
  const expand = collapsed ? 'Expand sidebar' : 'Collapse sidebar';
  return (
    <aside className="dj-rail" aria-label="Desk workspace">
      <button
        title={expand}
        aria-label={expand}
        className="dj-collapse"
        onClick={() => fold(!collapsed)}
      >
        <ViewSidebarOutlined />
      </button>
      <div className="dj-rail-body">
        <button
          className="dj-search"
          aria-label="Search Desk"
          disabled={!account}
          onClick={() => toggle(true)}
        >
          <SearchRounded />
          <span>Search Desk</span>
          <kbd>{navigator.platform.startsWith('Mac') ? '⌘ K' : 'Ctrl K'}</kbd>
        </button>
        <div className="dj-nav-title">Workspace</div>
        {children}
        {!!boards.length && (
          <section className="dj-recent">
            <div className="dj-nav-title">
              Quick access
              <a
                title="Browse boards"
                aria-label="Browse boards"
                href={overviewUrl(local)}
              >
                <ArrowOutwardRounded />
              </a>
            </div>
            {boards.slice(0, 4).map((b, i) => (
              <a href={boardUrl(b.id, local)} key={b.id} title={b.name}>
                <i
                  style={{
                    background: ['#9485ed', '#edb44e', '#56baa6', '#e089aa'][i]
                  }}
                />
                <span>{b.name}</span>
              </a>
            ))}
          </section>
        )}
      </div>
      <Dialog open={open} onClose={close} fullWidth maxWidth="sm">
        <DialogTitle className="dj-find">
          <SearchRounded />
          <input
            autoFocus
            value={q}
            onChange={(e) => search(e.target.value)}
            placeholder="Search notes, boards and tasks"
            aria-label="Search notes, boards and tasks"
            onKeyDown={(e) => {
              if (e.key === 'Enter' && result[0]) {
                follow(result[0]);
                location.assign(result[0].url);
              }
            }}
          />
          <IconButton aria-label="Close search" onClick={close}>
            <CloseRounded />
          </IconButton>
        </DialogTitle>
        <DialogContent className="dj-results">
          {loading ? (
            <Pending kind="list" label="Searching Desk" />
          ) : error ? (
            <ErrorFallback retry={() => retry((x) => x + 1)} />
          ) : result.length ? (
            result.map((r) => (
              <a
                key={'task' in r ? r.task : r.url}
                href={r.url}
                onClick={(event) => {
                  if (
                    event.defaultPrevented ||
                    event.metaKey ||
                    event.ctrlKey ||
                    event.shiftKey ||
                    event.altKey
                  )
                    return;
                  event.preventDefault();
                  follow(r);
                  location.assign(r.url);
                }}
              >
                {r.icon}
                <span>{r.label}</span>
                <small>{r.kind}</small>
              </a>
            ))
          ) : (
            <EmptyState
              title="No matches found"
              action={q ? 'Clear search' : 'Close'}
              onClick={() => (q ? search('') : close())}
            />
          )}
        </DialogContent>
      </Dialog>
    </aside>
  );
}
