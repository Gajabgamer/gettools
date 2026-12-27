import React, { useRef, useState, useEffect } from 'react';
import { IconButton, useTheme } from '@mui/material';
import {
  CheckRounded,
  DragIndicatorRounded,
  EditOutlined,
  RemoveRounded
} from '@mui/icons-material';
import ExtensionDemo from './ExtensionDemo';
import './sticky-preview.css';
import * as paper from './noteTools';

const targets = ['Trail map', 'Packing list', 'Getting there'];
const colors = paper.noteTones.map((tone) => tone.name);

export default function StickyNotesPreview() {
  const theme = useTheme();
  const [target, attach] = useState(0);
  const [style, setStyle] = useState<paper.NoteStyle>({});
  const [title, rename] = useState('');
  const [editing, editingTitle] = useState(false);
  const [color, paint] = useState(0);
  const [text, write] = useState('Save the map before we lose signal.');
  const [collapsed, collapse] = useState(false);
  const editor = useRef<HTMLTextAreaElement>(null);
  const marker = useRef<HTMLButtonElement>(null);
  const board = useRef<HTMLDivElement>(null);
  const slot = useRef<HTMLDivElement>(null);
  const drag = useRef<{ id: number; x: number; y: number } | null>(null);
  const [offset, move] = useState({ x: 0, y: 0 });
  const moved = offset.x !== 0 || offset.y !== 0;

  // The grid slot stays put so a drag never changes the available space.
  function place(x?: number, y?: number) {
    if (!board.current || !slot.current) return;
    const bounds = board.current.getBoundingClientRect();
    const origin = slot.current.getBoundingClientRect();
    move((current) => {
      const nextX = Math.min(
        bounds.right - origin.right - 6,
        Math.max(bounds.left - origin.left + 6, x ?? current.x)
      );
      const nextY = Math.min(
        bounds.bottom - origin.bottom - 6,
        Math.max(bounds.top - origin.top + 6, y ?? current.y)
      );
      return current.x === nextX && current.y === nextY
        ? current
        : { x: nextX, y: nextY };
    });
  }
  useEffect(() => {
    const observer = new ResizeObserver(() => place());
    observer.observe(board.current!);
    observer.observe(slot.current!);
    return () => observer.disconnect();
  }, []);
  function open(i: number, reposition = true) {
    if (reposition) move({ x: 0, y: 0 });
    attach(i);
    collapse(false);
    requestAnimationFrame(() => editor.current?.focus({ preventScroll: true }));
  }
  function minimize() {
    collapse(true);
    requestAnimationFrame(() => marker.current?.focus({ preventScroll: true }));
  }
  return (
    <ExtensionDemo
      slug="sticky-notes"
      onReset={() => {
        paint(0);
        setStyle({});
        rename('');
        editingTitle(false);
        open(0);
        write('Save the map before we lose signal.');
      }}
    >
      <section
        className="note-demo"
        aria-label="Interactive Sticky Notes preview"
        data-dark={theme.palette.mode === 'dark'}
      >
        <div className="demo-window" ref={board} data-moved={moved}>
          <div className="demo-bar">
            <i aria-hidden="true" />
            field.guide / north-ridge
          </div>
          <div className="demo-landscape" />
          <h2>North Ridge</h2>
          <p>3 km loop · Easy · 50 minutes</p>
          <div className="demo-body">
            <div className="demo-targets">
              {targets.map((name, i) => (
                <button
                  key={name}
                  type="button"
                  aria-pressed={i === target}
                  onClick={() => open(i)}
                >
                  {name}
                </button>
              ))}
            </div>
            <div
              ref={slot}
              className="demo-anchor"
              data-tone={color}
              style={
                {
                  ...paper.notePaint(color),
                  '--row': target
                } as React.CSSProperties
              }
            >
              <div
                className="demo-float"
                style={{
                  transform: 'translate(' + offset.x + 'px,' + offset.y + 'px)'
                }}
              >
                {collapsed && (
                  <button
                    className="demo-marker"
                    ref={marker}
                    aria-label={'Open note on ' + targets[target]}
                    onClick={() => open(target, false)}
                  >
                    <img
                      src="/images/extensions/icons/sticky-notes.svg"
                      width="30"
                      height="30"
                      alt=""
                    />
                  </button>
                )}
                <div
                  className="demo-paper"
                  style={{ visibility: collapsed ? 'hidden' : 'visible' }}
                >
                  <div>
                    {editing ? (
                      <input
                        className="demo-title"
                        aria-label="Sample title"
                        maxLength={120}
                        defaultValue={title}
                        placeholder={targets[target]}
                        autoFocus
                        onBlur={(e) => {
                          rename(e.target.value.trim());
                          editingTitle(false);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Escape') e.currentTarget.value = title;
                          if (e.key === 'Enter' || e.key === 'Escape')
                            e.currentTarget.blur();
                        }}
                      />
                    ) : (
                      <>
                        <button
                          type="button"
                          className="demo-grip"
                          aria-label="Move note"
                          title="Drag or use arrow keys to move. Press Enter to return to the pin."
                          onPointerDown={(e) => {
                            if (e.button !== 0 || !e.isPrimary) return;
                            e.currentTarget.setPointerCapture(e.pointerId);
                            drag.current = {
                              id: e.pointerId,
                              x: e.clientX - offset.x,
                              y: e.clientY - offset.y
                            };
                          }}
                          onPointerMove={(e) => {
                            const start = drag.current;
                            if (start?.id === e.pointerId)
                              place(e.clientX - start.x, e.clientY - start.y);
                          }}
                          onLostPointerCapture={() => {
                            drag.current = null;
                          }}
                          onKeyDown={(e) => {
                            const direction = (
                              {
                                ArrowLeft: [-1, 0],
                                ArrowRight: [1, 0],
                                ArrowUp: [0, -1],
                                ArrowDown: [0, 1]
                              } as Record<string, number[]>
                            )[e.key];
                            if (!direction) return;
                            e.preventDefault();
                            const distance = e.shiftKey ? 32 : 8;
                            place(
                              offset.x + distance * direction[0],
                              offset.y + distance * direction[1]
                            );
                          }}
                          onClick={(e) => {
                            if (e.detail === 0) move({ x: 0, y: 0 });
                          }}
                        >
                          <DragIndicatorRounded fontSize="small" />
                          <span>{title || targets[target]}</span>
                        </button>
                        <IconButton
                          size="small"
                          aria-label="Rename sample note"
                          sx={{ color: 'inherit' }}
                          onClick={() => editingTitle(true)}
                        >
                          <EditOutlined sx={{ fontSize: 16 }} />
                        </IconButton>
                      </>
                    )}
                    <IconButton
                      size="small"
                      aria-label="Collapse note"
                      onClick={minimize}
                      sx={{ color: 'inherit' }}
                    >
                      <RemoveRounded fontSize="small" />
                    </IconButton>
                  </div>
                  <textarea
                    ref={editor}
                    style={
                      {
                        ...paper.typography(style),
                        '--rule': paper.typography(style).lineHeight
                      } as React.CSSProperties
                    }
                    value={text}
                    dir="auto"
                    spellCheck={false}
                    aria-label="Sample sticky note"
                    placeholder="Write a reminder…"
                    onKeyDown={(e) => {
                      if (e.key === 'Escape') minimize();
                    }}
                    onChange={(e) => write(e.target.value)}
                  />
                  <footer>
                    {colors.map((name, i) => (
                      <button
                        type="button"
                        key={name}
                        data-tone={i}
                        style={paper.notePaint(i)}
                        aria-label={name}
                        aria-pressed={color === i}
                        onClick={() => paint(i)}
                      >
                        {color === i && <CheckRounded fontSize="inherit" />}
                      </button>
                    ))}
                    <button
                      type="button"
                      className="demo-style"
                      aria-label="Text style"
                      onClick={(e) =>
                        paper.chooseStyle(
                          e.currentTarget,
                          { ...style, text, tone: color },
                          {},
                          setStyle,
                          false,
                          true
                        )
                      }
                    >
                      Aa
                    </button>
                  </footer>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </ExtensionDemo>
  );
}
