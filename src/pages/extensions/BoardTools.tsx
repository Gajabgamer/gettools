import { EmptyState } from '../../components/experience/Feedback';
import { paths, Drawing, Geometry } from './BoardGeometry';
import React, { useRef, useState } from 'react';
import { IconButton, Tooltip, Popover, Button } from '@mui/material';
import {
  NearMeOutlined,
  PanToolOutlined,
  DrawOutlined,
  StickyNote2Outlined,
  TitleRounded,
  CategoryOutlined,
  TagRounded,
  CalendarMonthOutlined,
  ChecklistRounded,
  TimerOutlined,
  MicNoneRounded,
  AttachmentRounded,
  TimelineRounded,
  UndoRounded,
  RedoRounded,
  ExpandMoreRounded,
  MoreHorizRounded,
  SearchRounded,
  PeopleOutlineRounded,
  CloseRounded,
  AddRounded,
  CloudDoneOutlined,
  DevicesRounded,
  NorthEastRounded
} from '@mui/icons-material';
import { noteTones } from './noteTools';
import { deskUrl, overviewUrl } from './boardLocation';

export type Shape = 'text' | Drawing | 'calendar' | 'tasks';
export type Extra = 'existing' | 'calendar' | 'tasks' | 'timer' | 'audio';
export type Tool = 'ink' | 'select' | 'hand' | 'connect';
type Click = (e: React.MouseEvent<HTMLButtonElement>) => void;
export function ToolButton({
  label,
  onClick,
  active,
  disabled,
  children
}: {
  label: string;
  onClick: Click;
  active?: boolean;
  disabled?: boolean;
  children: React.ReactNode;
}) {
  return (
    <Tooltip title={label} enterDelay={450}>
      <span>
        <IconButton
          aria-label={label}
          aria-pressed={active}
          disabled={disabled}
          onClick={onClick}
        >
          {children}
        </IconButton>
      </span>
    </Tooltip>
  );
}
export function BoardMark() {
  return (
    <svg width="29" height="29" viewBox="0 0 32 32" aria-hidden="true">
      <rect width="32" height="32" rx="9" fill="#5262de" />
      <rect
        x="6"
        y="7"
        width="13"
        height="15"
        rx="2.5"
        fill="#ffcf59"
        transform="rotate(-10 12 14)"
      />
      <path
        d="M14 10h10a2 2 0 0 1 2 2v9l-5 5h-7a2 2 0 0 1-2-2V12a2 2 0 0 1 2-2"
        fill="white"
      />
      <path d="M21 26v-4a1 1 0 0 1 1-1h4" fill="#9ba5ff" />
      <path
        d="M16 15h6m-6 3h4"
        stroke="#5360cb"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}
export function BoardLogo({ local }: { local: boolean }) {
  return (
    <a className="bw-logo" href={overviewUrl(local)} aria-label="All boards">
      <BoardMark />
      <b>Boards</b>
    </a>
  );
}
export function BoardTools(p: {
  title: string;
  local: boolean;
  isCanvas: boolean;
  boards: Click;
  rename: (value: string) => void;
  draw?: Drawing;
  extra: (x: Extra) => void;
  more: Click;
  history?: string;
  future?: string;
  undo: (reverse?: boolean) => void;
  add: (tone: number) => void;
  insert: (shape: Shape) => void;
  upload: (files: File[]) => void;
  tool: Tool;
  setTool: (t: Tool) => void;
  disabled: boolean;
  share: () => void;
  results: { id: string; label: string }[];
  focus: (id: string) => void;
  members: number;
}) {
  const [pop, setPop] = useState<{ el: HTMLElement; name: string }>();
  const file = useRef<HTMLInputElement>(null);
  const [search, query] = useState('');
  const toggle = (name: string) => (e: React.MouseEvent<HTMLButtonElement>) => {
    query('');
    setPop({ el: e.currentTarget, name });
  };
  const close = () => setPop(undefined);
  const choose = (s: Shape) => {
    close();
    p.insert(s);
  };
  const results = p.results.filter((v) =>
    v.label.toLowerCase().includes(search.trim().toLowerCase())
  );
  const [renaming, setName] = useState<string | null>(null);
  const timer = useRef(0);
  function apply() {
    if (renaming?.trim() && renaming.trim() !== p.title)
      p.rename(renaming.trim());
    setName(null);
  }
  React.useEffect(() => () => clearTimeout(timer.current), []);
  return (
    <>
      <div className="bw-float bw-identity">
        <a className="dj-back" href={deskUrl(p.local)}>
          Desk
        </a>
        <BoardLogo local={p.local} />
        <i />
        {renaming !== null ? (
          <input
            aria-label="Board name"
            className="bw-name"
            value={renaming}
            autoFocus
            onFocus={(e) => e.target.select()}
            maxLength={48}
            onChange={(e) => setName(e.target.value)}
            onBlur={apply}
            onKeyDown={(e) => {
              e.stopPropagation();
              if (e.key === 'Escape') setName(null);
              if (e.key === 'Enter') apply();
            }}
          />
        ) : (
          <button
            className="bw-title"
            onClick={(e) => {
              clearTimeout(timer.current);
              if (!e.detail) return p.boards(e);
              const anchor = e.currentTarget;
              if (e.detail === 1)
                timer.current = window.setTimeout(
                  () => p.boards({ ...e, currentTarget: anchor }),
                  340
                );
            }}
            onDoubleClick={() => {
              clearTimeout(timer.current);
              setName(p.title);
            }}
          >
            <strong>{p.title}</strong>
          </button>
        )}
        <button
          aria-label="Switch board"
          className="bw-switch"
          onClick={p.boards}
        >
          <ExpandMoreRounded />
        </button>
        <ToolButton label="Board options" onClick={p.more}>
          <MoreHorizRounded />
        </ToolButton>
      </div>
      <div className="bw-float bw-right">
        <ToolButton label="Find on board" onClick={toggle('search')}>
          <SearchRounded />
        </ToolButton>
        <i />
        <Tooltip title={p.local ? 'On this device' : 'Synced Desk'}>
          <span className="bw-status">
            {p.local ? <DevicesRounded /> : <CloudDoneOutlined />}
          </span>
        </Tooltip>
        <button className="bw-share" disabled={p.disabled} onClick={p.share}>
          <PeopleOutlineRounded />
          {p.members > 0 && p.members} Share
        </button>
      </div>
      {p.isCanvas && (
        <div
          className="bw-float bw-dock"
          role="toolbar"
          aria-label="Board tools"
        >
          <ToolButton
            label="Select (V)"
            active={p.tool === 'select'}
            onClick={() => p.setTool('select')}
          >
            <NearMeOutlined />
          </ToolButton>
          <ToolButton
            label="Pan (H)"
            active={p.tool === 'hand'}
            onClick={() => p.setTool('hand')}
          >
            <PanToolOutlined />
          </ToolButton>
          <ToolButton
            label="Draw (P)"
            disabled={p.disabled}
            active={p.tool === 'ink'}
            onClick={() => p.setTool(p.tool === 'ink' ? 'select' : 'ink')}
          >
            <DrawOutlined />
          </ToolButton>
          <i />
          <ToolButton
            label="New note"
            disabled={p.disabled}
            active={pop?.name === 'note'}
            onClick={toggle('note')}
          >
            <StickyNote2Outlined className="bw-sticky" />
          </ToolButton>
          <ToolButton
            label="Text (T)"
            disabled={p.disabled}
            onClick={() => p.insert('text')}
          >
            <TitleRounded />
          </ToolButton>
          <ToolButton
            label="Shapes"
            disabled={p.disabled}
            active={pop?.name === 'shape' || (!!p.draw && p.draw !== 'frame')}
            onClick={toggle('shape')}
          >
            <CategoryOutlined />
          </ToolButton>
          <ToolButton
            label="Connector (C)"
            disabled={p.disabled}
            active={p.tool === 'connect'}
            onClick={() =>
              p.setTool(p.tool === 'connect' ? 'select' : 'connect')
            }
          >
            <TimelineRounded />
          </ToolButton>
          <ToolButton
            label="Frame (F)"
            active={p.draw === 'frame'}
            disabled={p.disabled}
            onClick={() => p.insert('frame')}
          >
            <TagRounded />
          </ToolButton>
          <i />
          <ToolButton
            label="Upload files"
            disabled={p.disabled}
            onClick={() => file.current?.click()}
          >
            <AttachmentRounded />
          </ToolButton>
          <ToolButton
            label="Insert"
            active={pop?.name === 'insert'}
            onClick={toggle('insert')}
            disabled={p.disabled}
          >
            <AddRounded />
          </ToolButton>
          <input
            type="file"
            multiple
            hidden
            ref={file}
            onChange={(e) => {
              p.upload(Array.from(e.target.files || []));
              e.target.value = '';
            }}
          />
        </div>
      )}
      {p.isCanvas ? (
        <div className="bw-float bw-history">
          <ToolButton
            label={'Undo ' + (p.history || 'layout')}
            disabled={!p.history}
            onClick={() => p.undo()}
          >
            <UndoRounded />
          </ToolButton>
          <ToolButton
            label={'Redo ' + (p.future || 'layout')}
            disabled={!p.future}
            onClick={() => p.undo(true)}
          >
            <RedoRounded />
          </ToolButton>
        </div>
      ) : (
        <div className="bw-float bw-history">
          <Button onClick={() => p.add(0)} startIcon={<AddRounded />}>
            New note
          </Button>
        </div>
      )}
      <Popover
        open={!!pop}
        anchorEl={pop?.el}
        onClose={close}
        className="bw-pop"
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{
          vertical: 'top',
          horizontal: pop?.name === 'search' ? 'right' : 'left'
        }}
      >
        {pop?.name === 'note' && (
          <div className="bw-palette">
            {noteTones.map((c, i) => (
              <button
                key={c.name}
                aria-label={c.name + ' note'}
                title={c.name}
                style={{
                  background:
                    'linear-gradient(' + c.band + ' 25%, ' + c.paper + ' 25%)'
                }}
                onClick={() => {
                  close();
                  p.add(i);
                }}
              />
            ))}
          </div>
        )}
        {pop?.name === 'insert' && (
          <div className="bp-insert">
            {(
              [
                ['existing', 'Existing notes', <StickyNote2Outlined />],
                ['calendar', 'Calendar', <CalendarMonthOutlined />],
                ['tasks', 'To-Do', <ChecklistRounded />],
                ['timer', 'Timer', <TimerOutlined />],
                ['audio', 'Audio', <MicNoneRounded />]
              ] as const
            ).map(([id, label, icon]) => (
              <button
                key={id}
                onClick={() => {
                  close();
                  p.extra(id);
                }}
              >
                {icon}
                {label}
              </button>
            ))}
          </div>
        )}
        {pop?.name === 'shape' && (
          <div className="bw-shapes">
            {(Object.keys(paths) as Drawing[])
              .filter((k) => k !== 'frame')
              .map((k) => (
                <ToolButton
                  key={k}
                  label={k === 'rounded' ? 'rounded rectangle' : k}
                  onClick={() => choose(k)}
                >
                  <Geometry r={{ kind: k }} icon />
                </ToolButton>
              ))}
          </div>
        )}
        {pop?.name === 'search' && (
          <div className="bw-search">
            <label>
              <SearchRounded />
              <input
                autoFocus
                aria-label="Search this board"
                value={search}
                placeholder="Find on board"
                onChange={(e) => query(e.target.value)}
              />
              <ToolButton label="Close search" onClick={close}>
                <CloseRounded />
              </ToolButton>
            </label>
            {results.slice(0, 50).map((v) => (
              <button
                key={v.id}
                onClick={() => {
                  close();
                  p.focus(v.id);
                }}
              >
                <span>{v.label}</span>
                <NorthEastRounded />
              </button>
            ))}
            {!results.length && (
              <EmptyState
                title={search ? 'No matches' : 'This board is empty'}
                action={search ? 'Clear search' : 'Close'}
                onClick={() => (search ? query('') : close())}
              />
            )}
          </div>
        )}
      </Popover>
    </>
  );
}

export function EmptyBoard({ add }: { add: () => void }) {
  return (
    <div className="bw-welcome">
      <button onClick={add} aria-label="Create first sticky note">
        <svg
          width="144"
          height="106"
          viewBox="0 0 144 106"
          fill="none"
          aria-hidden="true"
        >
          <g transform="rotate(-16 51 54)">
            <rect x="19" y="22" width="64" height="66" rx="7" fill="#94c6ff" />
            <path d="M19 37h64v44q0 7-7 7H26q-7 0-7-7Z" fill="#d4e8ff" />
          </g>
          <g transform="rotate(14 97 54)">
            <rect x="65" y="21" width="64" height="66" rx="7" fill="#80dbb0" />
            <path d="M65 35h64v45q0 7-7 7H72q-7 0-7-7Z" fill="#c8f3db" />
          </g>
          <g transform="rotate(-4 72 57)">
            <rect x="37" y="16" width="71" height="76" rx="8" fill="#ffd160" />
            <path d="M37 32h71v45L93 92H45q-8 0-8-8Z" fill="#fff0b5" />
            <path d="M93 92V81q0-4 4-4h11" fill="#ffcd64" />
            <path
              d="M49 46h46M49 57h39M49 68h24"
              stroke="#dba436"
              strokeWidth="3"
              strokeLinecap="round"
            />
          </g>
        </svg>
        <span>
          <AddRounded />
          Add a sticky note
        </span>
      </button>
      <small>or drop a file anywhere</small>
    </div>
  );
}
