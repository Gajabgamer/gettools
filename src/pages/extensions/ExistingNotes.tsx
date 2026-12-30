import { EmptyState } from '../../components/experience/Feedback';
import React, { useState } from 'react';
import {
  Button,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  Checkbox
} from '@mui/material';
import type { Note } from './DeskNotes';
import type { Rect, Area } from './NoteWorkspace';
import { name, noteTones } from './noteTools';

export function ExistingNotes({
  seed,
  notes,
  boards,
  area,
  nodes,
  shared,
  local,
  close,
  place,
  jump,
  busy
}: {
  seed: string[];
  notes: Note[];
  boards: Area[];
  area: string;
  nodes: Record<string, Rect>;
  shared: string[];
  local: boolean;
  close: () => void;
  place: (items: Note[], target: string, copy: boolean) => void;
  jump: (board: string, id: string) => void;
  busy: boolean;
}) {
  const [chosen, choose] = useState(seed),
    [query, search] = useState(''),
    [copy, duplicate] = useState(false);
  function find(n: string, b: string) {
    return (nodes[n]?.board || 'inbox') === b
      ? n
      : Object.keys(nodes).find(
          (id) => nodes[id].board === b && nodes[id].source === n
        );
  }
  const [target, set] = useState(() =>
    seed.length ? boards.find((b) => !find(seed[0], b.id))?.id || area : area
  );
  const matches = notes.filter((n) =>
    seed.length
      ? seed.includes(n.id)
      : [name(n), n.text, n.design?.tags, n.link?.origin]
          .join(' ')
          .toLowerCase()
          .includes(query.toLowerCase().trim())
  );
  const snapshot = shared.includes(target);
  const items = notes.filter(
    (n) => chosen.includes(n.id) && (copy || !find(n.id, target))
  );
  return (
    <Dialog className="dj-dialog" open maxWidth="xs" fullWidth onClose={close}>
      <DialogTitle>
        {seed.length ? 'Add to board' : 'Existing notes'}
      </DialogTitle>
      <DialogContent>
        <small>{local ? 'On this device' : 'Synced Desk'}</small>
        {seed.length ? (
          <div className="dj-pick">
            {boards.map((b) => (
              <button
                key={b.id}
                aria-pressed={target === b.id}
                onClick={() => set(b.id)}
              >
                {b.name}
                {shared.includes(b.id) ? ' · Shared' : ''}
              </button>
            ))}
          </div>
        ) : (
          <TextField
            label="Find notes or sites"
            size="small"
            margin="normal"
            fullWidth
            autoFocus
            value={query}
            onChange={(e) => search(e.target.value)}
          />
        )}
        <div className="dj-pick">
          {matches.map((n) => {
            const id = find(n.id, target),
              here = id && !copy;
            return (
              <button
                key={n.id}
                aria-pressed={!here && chosen.includes(n.id)}
                onClick={() =>
                  here
                    ? jump(target, id!)
                    : choose(
                        chosen.includes(n.id)
                          ? chosen.filter((k) => k !== n.id)
                          : chosen.concat(n.id)
                      )
                }
              >
                <i style={{ background: noteTones[n.tone].band }} />
                <span>
                  <b>{name(n)}</b>
                  <small>
                    {
                      boards.find(
                        (b) => b.id === (nodes[n.id]?.board || 'inbox')
                      )?.name
                    }{' '}
                    · {n.text.slice(0, 90)}
                  </small>
                </span>
                {here ? 'Show here' : chosen.includes(n.id) ? 'Selected' : ''}
              </button>
            );
          })}
        </div>
        {!notes.length ? (
          <EmptyState
            title="No saved notes"
            action="Connect Sticky Notes"
            onClick={() => location.assign('/extensions/sticky-notes')}
          />
        ) : !matches.length && query ? (
          <EmptyState
            title="No matching notes"
            action="Clear search"
            onClick={() => search('')}
          />
        ) : null}
        {snapshot ? (
          <p>
            Shared board. Only a separate copy of the displayed text and
            formatting will be shared. Files and saved page addresses stay
            private.
          </p>
        ) : (
          <label>
            <Checkbox
              checked={copy}
              onChange={(e) => duplicate(e.target.checked)}
            />
            Make independent copy
          </label>
        )}
        {!snapshot && !copy && (
          <small>Edits appear everywhere this note is linked.</small>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={close}>Cancel</Button>
        <Button
          disabled={!items.length || busy}
          data-gt-busy={busy ? '' : undefined}
          aria-busy={busy}
          variant="contained"
          onClick={() => place(items, target, copy || snapshot)}
        >
          Add {items.length} {items.length === 1 ? 'note' : 'notes'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
