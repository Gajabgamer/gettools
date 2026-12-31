import { paintInk } from './BoardInk';
import { withActivity } from '../../components/experience/activity';
import { mediaOwner } from './BoardMedia';
import React, { useEffect, useState } from 'react';
import JSZip from 'jszip';
import {
  Button,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions
} from '@mui/material';
import { noteTones, name } from './noteTools';
import { noteLines } from './noteMarkup';
import {
  localMedia,
  applyTransfer,
  clearNote,
  backup,
  encode
} from './noteFiles';
import { paths, paints, Drawing } from './BoardGeometry';
import { validWorkspace } from '../../../worker/note-boards.mjs';
import type { Note } from './DeskNotes';
import type { Area, Rect, Edge, Api } from './NoteWorkspace';
import { linkKey } from './noteLinkKeys';
import { describeLink, web } from './noteLinks';
import { matches } from './BoardAgenda';
import type { Task } from './todo/model';
type Mode = 'png' | 'archive' | 'restore' | 'library';
type Data = {
  board: Area;
  nodes: Record<string, Rect>;
  edges: Edge[];
  notes: Note[];
  account: string;
  all: Note[];
  tasks: Task[];
  view: { x: number; y: number; w: number; h: number; z: number };
};
type Region = 'Whole board' | 'Selection' | 'Current view' | 'Frame';
type Props = Data & {
  mode: Mode;
  close: () => void;
  selection: string[];
  api: Api;
  restored: (id: string) => void;
};
function download(file: Blob, title: string) {
  const url = URL.createObjectURL(file),
    a = document.createElement('a');
  a.href = url;
  a.download = title.replace(/[\\/:*?"<>|]/g, '-');
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
function connector(ctx: CanvasRenderingContext2D, e: Edge, a: Rect, b: Rect) {
  const dx = b.x + b.w / 2 - a.x - a.w / 2,
    dy = b.y + b.h / 2 - a.y - a.h / 2;
  const end = (r: Rect, sign: number) => {
    const k =
      (0.5 * sign) / Math.max(0.001, Math.abs(dx) / r.w, Math.abs(dy) / r.h);
    return [r.x + r.w / 2 + dx * k, r.y + r.h / 2 + dy * k];
  };
  const [x, y] = end(a, 1),
    [u, v] = end(b, -1),
    mx = (x + u) / 2;
  ctx.save();
  ctx.lineWidth = 2;
  ctx.strokeStyle = ctx.fillStyle = e.color;
  ctx.beginPath();
  ctx.moveTo(x, y);
  if (e.style === 'line') ctx.lineTo(u, v);
  else ctx.bezierCurveTo(mx, y, mx, v, u, v);
  if (e.style === 'dots') ctx.setLineDash([2, 6]);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.font = '600 13px system-ui';
  ctx.textAlign = 'center';
  ctx.fillText(e.label, mx, (y + v) / 2 - 9);
  ctx.translate(u, v);
  ctx.rotate(
    e.style === 'line' || mx === u
      ? Math.atan2(v - y, u - x)
      : u < mx
        ? Math.PI
        : 0
  );
  ctx.stroke(new Path2D('M-13 -6L0 0 -13 6'));
  ctx.restore();
}
async function image(
  data: Data,
  region: Region,
  picked: string[],
  scale: number,
  bg: boolean,
  privateData: boolean,
  cancel: () => boolean
) {
  const { nodes, edges, notes, view, board, account, tasks } = data;
  const f = nodes[picked[0]];
  const ids = Object.keys(nodes).filter((id) => {
    const r = nodes[id];
    if (region === 'Selection') return picked.includes(id);
    if (region === 'Frame')
      return (
        f &&
        r.x >= f.x &&
        r.y >= f.y &&
        r.x + r.w <= f.x + f.w &&
        r.y + r.h <= f.y + f.h
      );
    return true;
  });
  if (!ids.length) throw Error('Choose at least one object.');
  const selected = ids.map((id) => nodes[id]);
  const current = region === 'Current view';
  const left = current
    ? view.x / view.z
    : Math.min(...selected.map((r) => r.x)) - 32;
  const top = current
    ? view.y / view.z
    : Math.min(...selected.map((r) => r.y)) - 36;
  const width = current
    ? view.w
    : Math.max(...selected.map((r) => r.x + r.w)) - left + 32;
  const height = current
    ? view.h
    : Math.max(...selected.map((r) => r.y + r.h)) - top + 32;
  const factor = Math.min(
    scale,
    8192 / width,
    8192 / height,
    Math.sqrt(24000000 / (width * height))
  );
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(width * factor);
  canvas.height = Math.ceil(height * factor);
  const ctx = canvas.getContext('2d')!;
  if (bg) {
    ctx.fillStyle =
      (
        { night: '#222635', warm: '#fff6de', blue: '#e1f0ff' } as Record<
          string,
          string
        >
      )[board.background] || '#f8f9fe';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    if (board.background === 'dots' || board.background === 'grid') {
      const s = Math.max(10, 20 * factor);
      ctx.fillStyle = '#d6dbeb';
      for (let x = 0; x < canvas.width; x += s) {
        if (board.background === 'grid') ctx.fillRect(x, 0, 1, canvas.height);
        else
          for (let y = 0; y < canvas.height; y += s) ctx.fillRect(x, y, 2, 2);
      }
      if (board.background === 'grid')
        for (let y = 0; y < canvas.height; y += s)
          ctx.fillRect(0, y, canvas.width, 1);
    }
  }
  const z = factor * (current ? view.z : 1);
  ctx.scale(z, z);
  ctx.translate(-left, -top);
  const box = (w: number, h: number, color: string, r = 12) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(0, 0, w, h, r);
    ctx.fill();
  };
  const label = (
    s: string,
    x: number,
    y: number,
    w: number,
    color: string,
    size = 14,
    bold = false
  ) => {
    ctx.font = (bold ? '600 ' : '') + size + 'px system-ui';
    ctx.fillStyle = color;
    ctx.fillText(s, x, y, w);
  };
  let unavailable = 0;
  for (const id of ids.filter((id) => nodes[id].kind === 'frame')) {
    const r = nodes[id],
      p = paints(r);
    ctx.save();
    ctx.translate(r.x, r.y);
    if (!r.hollow) {
      ctx.globalAlpha = 0.36;
      box(r.w, r.h, p.paper, 0);
      ctx.globalAlpha = 1;
    }
    ctx.lineWidth = p.width;
    ctx.strokeStyle = p.stroke;
    ctx.setLineDash([7, 5]);
    ctx.strokeRect(0, 0, r.w, r.h);
    ctx.translate(12, -14);
    box(Math.min(r.w - 15, 26 + r.label!.length * 9), 28, p.stroke, 7);
    label(r.label!, 9, 19, r.w - 30, p.ink, 14, true);
    ctx.restore();
  }
  for (const e of edges)
    if (ids.includes(e.a) && ids.includes(e.b))
      connector(ctx, e, nodes[e.a], nodes[e.b]);
  for (const id of ids.sort((a, b) => nodes[a].z - nodes[b].z)) {
    if (cancel()) throw Error('Preview cancelled');
    const r = nodes[id],
      { w, h, kind } = r;
    if (
      kind === 'frame' ||
      (current &&
        (r.x > left + width / view.z ||
          r.y > top + height / view.z ||
          r.x + w < left ||
          r.y + h < top))
    )
      continue;
    ctx.save();
    ctx.translate(r.x, r.y);
    if (r.ink) paintInk(ctx, r);
    else if (kind === 'media') {
      const [f] = await localMedia(mediaOwner(account), id);
      if (f?.blob && f.type.startsWith('image/')) {
        const bitmap = await createImageBitmap(f.blob);
        const [l, t, right, b] = r.crop || [0, 0, 0, 0];
        ctx.drawImage(
          bitmap,
          l * bitmap.width,
          t * bitmap.height,
          (1 - l - right) * bitmap.width,
          (1 - t - b) * bitmap.height,
          0,
          0,
          w,
          h
        );
        bitmap.close();
      } else {
        box(w, h, '#eef1fe');
        label(r.label || 'File', 12, 32, w - 24, '#344070');
        unavailable++;
      }
    } else if (kind && kind !== 'calendar' && kind !== 'tasks') {
      const p = paints(r);
      if (kind !== 'text') {
        const path = new Path2D();
        path.addPath(
          new Path2D(paths[kind as Drawing]),
          new DOMMatrix().scale(w / 100, h / 100)
        );
        if (!r.hollow) {
          ctx.fillStyle = p.paper;
          ctx.fill(path);
        }
        ctx.strokeStyle = p.stroke;
        ctx.lineWidth = p.width;
        ctx.stroke(path);
      }
      ctx.textAlign = 'center';
      const lines = (r.label || '').split('\n');
      lines.forEach((line, i) =>
        label(
          line,
          w / 2,
          h / 2 + (i - (lines.length - 1) / 2) * 20 + 6,
          w * 0.82,
          kind === 'text' && board.background === 'night' ? p.stroke : p.ink,
          kind === 'text' ? 24 : 16,
          true
        )
      );
    } else if (kind) {
      box(w, h, '#ffffff');
      ctx.clip();
      label(
        kind === 'tasks' ? 'To-Do' : 'Calendar',
        16,
        27,
        w - 32,
        kind === 'tasks' ? '#087866' : '#475bd7',
        16,
        true
      );
      const lines =
        kind === 'tasks'
          ? tasks
              .filter((t) => matches(r, t))
              .map((t) => (t.done ? '✓  ' : '□  ') + t.title)
          : [
              ...notes
                .filter((n) => nodes[n.id]?.day)
                .map((n) => nodes[n.id].day + '    ' + name(n)),
              ...tasks.filter((t) => t.due).map((t) => t.due + '    ' + t.title)
            ].sort();
      (privateData ? lines : ['Private · hidden']).forEach((line, i) =>
        label(line, 16, 60 + i * 25, w - 32, '#353c53')
      );
    } else {
      const n = notes.find((t) => t.id === id);
      if (!n) {
        ctx.restore();
        continue;
      }
      const tone = noteTones[n.tone];
      box(w, h, tone.paper);
      ctx.clip();
      ctx.fillStyle = tone.band;
      ctx.fillRect(0, 0, w, 36);
      label(name(n), 14, 23, w - 28, tone.ink, 14, true);
      if ((n.design?.paper || 'rules') === 'rules') {
        ctx.fillStyle = '#61462120';
        for (let i = 63; i < h; i += 24) ctx.fillRect(12, i, w - 24, 1);
      }
      let y = 58;
      const counts = new Map<string, number>();
      for (const { line } of noteLines(
        n.text.replace(/\[\[media:[\da-f-]+\]\]/gi, '')
      )) {
        let text = line
          .replace(/^(?:- )?\[ \] /, '□  ')
          .replace(/^(?:- )?\[[xX]\] /, '✓  ');
        const url = web(line.trim());
        if (url) {
          const raw = line.trim(),
            k = counts.get(raw) || 0;
          counts.set(raw, k + 1);
          text =
            (n.design?.links?.[linkKey(raw, k)]?.title ||
              describeLink(url).title) +
            ' · ' +
            url.hostname;
        }
        if (y >= h) break;
        ctx.font = '14px system-ui';
        let row = '';
        for (const word of text.split(' ')) {
          if (row && ctx.measureText(row + ' ' + word).width > w - 26) {
            label(row, 13, y, w - 26, tone.ink);
            row = '';
            y += 24;
          }
          row += (row ? ' ' : '') + word;
        }
        if (text || n.text.trim()) {
          label(row, 13, y, w - 26, url ? '#354aab' : tone.ink);
          y += 24;
        }
      }
      for (const file of await localMedia(account, r.source || id)) {
        if (y > h) break;
        if (
          file.blob &&
          /^image\/(png|jpeg|webp|gif|avif|bmp)$/i.test(file.type)
        ) {
          try {
            const bitmap = await createImageBitmap(file.blob);
            const k = Math.min(
              (w - 26) / bitmap.width,
              (h - y + 5) / bitmap.height
            );
            ctx.drawImage(
              bitmap,
              13,
              y - 12,
              bitmap.width * k,
              bitmap.height * k
            );
            y += bitmap.height * k + 10;
            bitmap.close();
            continue;
          } catch {
            /* Show a file label below. */
          }
        }
        unavailable++;
        label(file.name, 13, y, w - 26, tone.ink, 13, true);
        y += 24;
      }
    }
    ctx.restore();
  }
  const blob = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((b) =>
      b ? resolve(b) : reject(Error('Try a smaller selection.'))
    )
  );
  return {
    blob,
    size:
      canvas.width +
      ' × ' +
      canvas.height +
      ' px' +
      (factor < scale ? ' · scaled to fit' : '') +
      (unavailable
        ? ' · ' +
          unavailable +
          (unavailable === 1 ? ' file label' : ' file labels')
        : '')
  };
}
async function archive(p: Data) {
  const zip = new JSZip();
  const files: { id: string; fileId: string; name: string; type: string }[] =
    [];
  let total = 0;
  for (const n of [
    ...p.notes,
    ...Object.keys(p.nodes)
      .filter((k) => p.nodes[k].kind === 'media')
      .map((id) => ({ id }))
  ])
    for (const f of await localMedia(
      p.nodes[n.id].kind === 'media' ? mediaOwner(p.account) : p.account,
      p.nodes[n.id].source || n.id
    )) {
      if (!f.blob) continue;
      total += f.blob.size;
      if (total > 100 * 1048576)
        throw Error(
          'Available attachments exceed 100 MB. Back up files separately.'
        );
      zip.file('files/' + n.id + '/' + f.id, f.blob);
      files.push({ id: n.id, fileId: f.id, type: f.type, name: f.name });
    }
  const nodes = Object.fromEntries(
    Object.entries(p.nodes).map(([id, r]) => [
      id,
      r.kind === 'tasks'
        ? { ...r, taskIds: [], list: undefined }
        : { ...r, source: undefined }
    ])
  );
  const notes = p.notes.map(
    ({ id, title, text, design, tone, font, size, pinned }) => ({
      id,
      patch: {
        title,
        text,
        design: design ? { ...design, remind: 0 } : undefined,
        tone,
        font,
        size,
        pinned
      }
    })
  );
  zip.file(
    'board.json',
    JSON.stringify({
      version: 1,
      board: p.board,
      nodes,
      edges: p.edges,
      notes,
      files
    })
  );
  download(
    await zip.generateAsync({ type: 'blob' }),
    p.board.name + '.board.zip'
  );
}
// Enforce the expanded byte limit as the entry is decompressed.
function boundedEntry(entry: JSZip.JSZipObject, limit: number) {
  const source = entry as JSZip.JSZipObject & {
    internalStream(type: 'uint8array'): JSZip.JSZipStreamHelper<Uint8Array>;
  };
  return new Promise<Blob>((resolve, reject) => {
    let size = 0;
    const parts: BlobPart[] = [];
    const stream = source.internalStream('uint8array');
    stream
      .on('data', (chunk) => {
        size += chunk.byteLength;
        if (size > limit) {
          stream.pause();
          reject(Error('Archive exceeds the expanded file limit.'));
          return;
        }
        parts.push(new Uint8Array(chunk));
      })
      .on('error', reject)
      .on('end', () => resolve(new Blob(parts)))
      .resume();
  });
}
async function restore(file: File, p: Props) {
  if (file.size > 125 * 1048576) throw Error('Archive too large.');
  const zip = await JSZip.loadAsync(file);
  const manifest = zip.file('board.json');
  if (!manifest) throw Error('Choose a Board archive.');
  const raw = JSON.parse(
    await (await boundedEntry(manifest, 24 * 1048576)).text()
  );
  if (
    raw.version !== 1 ||
    !Array.isArray(raw.files) ||
    !Array.isArray(raw.notes) ||
    raw.notes.length > 300 ||
    raw.files.length > 3600 ||
    !raw.nodes ||
    Object.keys(raw.nodes).length > 300 ||
    !Array.isArray(raw.edges) ||
    raw.edges.length > 500
  )
    throw Error('Invalid board archive.');
  const id = crypto.randomUUID(),
    board = {
      ...raw.board,
      id,
      name: String(raw.board.name).slice(0, 39) + ' · Copy'
    };
  const ids = new Map(
    Object.keys(raw.nodes).map((k) => [k, crypto.randomUUID()])
  );
  const groups = new Map<string, string>();
  const nodes = Object.fromEntries(
    [...ids].map(([k, next]) => {
      const r: Rect = raw.nodes[k];
      if (r.source) throw Error('Invalid external reference.');
      if (r.group && !groups.has(r.group))
        groups.set(r.group, crypto.randomUUID());
      return [
        next,
        {
          ...r,
          board: id,
          ...(r.group ? { group: groups.get(r.group) } : {}),
          ...(r.kind === 'tasks' ? { taskIds: [], list: undefined } : {})
        }
      ];
    })
  );
  const edges = raw.edges.map((e: Edge) => ({
    ...e,
    id: crypto.randomUUID(),
    a: ids.get(e.a),
    b: ids.get(e.b)
  }));
  const notes = raw.notes.map(({ id, patch }: { id: string; patch: Note }) => {
    const { title, text, tone, font, size, pinned, design } = patch;
    if (!ids.has(id)) throw Error('Incomplete board.');
    return {
      id: ids.get(id),
      patch: {
        title,
        text,
        tone,
        font,
        size,
        pinned,
        ...(design ? { design: { ...design, remind: 0 } } : {})
      }
    };
  });
  if (
    !validWorkspace({
      boards: [{ ...board, id: 'inbox' }, board],
      nodes: JSON.parse(JSON.stringify(nodes)),
      edges
    })
  )
    throw Error('Unsupported board layout.');
  const added = new Set<string>();
  try {
    let bytes = 0;
    for (const f of raw.files) {
      const noteId = ids.get(f.id);
      if (
        !noteId ||
        (nodes[noteId].kind && nodes[noteId].kind !== 'media') ||
        !/^[a-f0-9-]{36}$/.test(f.fileId)
      )
        throw Error('Invalid file record.');
      const data = zip.file('files/' + f.id + '/' + f.fileId);
      if (!data) throw Error('An attachment is missing.');
      const blob = await boundedEntry(
        data,
        Math.min(20 * 1048576, 100 * 1048576 - bytes)
      );
      bytes += blob.size;
      const encoded = await encode(blob);
      added.add(noteId);
      await applyTransfer(
        nodes[noteId].kind === 'media' ? mediaOwner(p.account) : p.account,
        noteId,
        f.fileId,
        {
          id: f.fileId,
          type: f.type,
          name: f.name,
          bytes: encoded
        }
      );
    }
    await p.api('boardImport', {
      account: p.account,
      board,
      nodes,
      edges,
      notes
    });
  } catch (e) {
    await Promise.all(
      [...added].map((k) =>
        clearNote(
          nodes[k].kind === 'media' ? mediaOwner(p.account) : p.account,
          k
        )
      )
    );
    throw e;
  }
  p.restored(id);
}
export function BoardExport(p: Props) {
  const { mode, selection, nodes, board } = p;
  const frame = selection.length === 1 && nodes[selection[0]]?.kind === 'frame';
  const [region, choose] = useState<Region>(
      frame ? 'Frame' : selection.length ? 'Selection' : 'Whole board'
    ),
    [scale, resize] = useState(1),
    [bg, fill] = useState(true),
    [privateData, include] = useState(false);
  const [result, set] = useState<{ url: string; blob: Blob; size: string }>(),
    [error, warn] = useState(''),
    [busy, lock] = useState(false),
    [file, pick] = useState<File>(),
    [count, total] = useState(0);
  useEffect(() => {
    let dead = false,
      url = '';
    if (mode === 'png') {
      set(undefined);
      warn('');
      void image(p, region, selection, scale, bg, privateData, () => dead)
        .then((info) => {
          if (dead) return;
          url = URL.createObjectURL(info.blob);
          set({ ...info, url });
        })
        .catch((e) => {
          if (!dead) warn(e.message);
        });
    } else if (mode === 'library' || mode === 'archive')
      void Promise.all(
        (mode === 'library'
          ? [...p.all.map((n) => n.id), 'pocket']
          : p.notes.map((n) => n.id)
        ).map((id) => localMedia(p.account, id))
      ).then((rows) => total(rows.flat().filter((f) => f.blob).length));
    return () => {
      dead = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [mode, region, scale, bg, privateData]);
  async function submit() {
    lock(true);
    warn('');
    try {
      if (mode === 'png' && result) download(result.blob, board.name + '.png');
      if (mode === 'archive') await archive(p);
      if (mode === 'restore' && file) await restore(file, p);
      if (mode === 'library') await backup([p.account], p.all);
      p.close();
    } catch (e) {
      warn((e as Error).message);
    } finally {
      lock(false);
    }
  }
  return (
    <Dialog
      open
      onClose={() => {
        if (!busy) p.close();
      }}
      fullWidth
      maxWidth="sm"
    >
      <DialogTitle>
        {
          {
            png: 'Download board image',
            library: 'Download notes and local files',
            archive: 'Save board archive',
            restore: 'Restore board archive'
          }[mode]
        }
      </DialogTitle>
      <DialogContent>
        <div className="bp-download">
          {mode === 'png' ? (
            <>
              <div>
                {(
                  [
                    'Whole board',
                    'Selection',
                    'Frame',
                    'Current view'
                  ] as Region[]
                )
                  .filter((k) =>
                    k === 'Frame'
                      ? frame
                      : k !== 'Selection' || selection.length
                  )
                  .map((k) => (
                    <Button
                      key={k}
                      variant={region === k ? 'contained' : 'text'}
                      onClick={() => choose(k)}
                    >
                      {k}
                    </Button>
                  ))}
              </div>
              <div>
                {[1, 2].map((k) => (
                  <Button
                    key={k}
                    variant={scale === k ? 'outlined' : 'text'}
                    onClick={() => resize(k)}
                  >
                    {k}×
                  </Button>
                ))}
                <label>
                  <input
                    type="checkbox"
                    checked={bg}
                    onChange={() => fill(!bg)}
                  />{' '}
                  Background
                </label>
                {Object.values(nodes).some(
                  (n) => n.kind === 'tasks' || n.kind === 'calendar'
                ) && (
                  <label>
                    <input
                      type="checkbox"
                      checked={privateData}
                      onChange={() => include(!privateData)}
                    />{' '}
                    Include private task and date summaries
                  </label>
                )}
              </div>
              {result ? (
                <>
                  <img alt="PNG preview" src={result.url} />
                  <small>{result.size}</small>
                </>
              ) : (
                !error && 'Preparing image…'
              )}
            </>
          ) : mode === 'restore' ? (
            <>
              <span>
                Import as a new{' '}
                {p.account === 'this-device' ? 'device' : 'synced'} board.
                Attachments stay on this device.
              </span>
              <input
                type="file"
                accept=".zip"
                aria-label="Board archive"
                onChange={(e) => pick(e.target.files?.[0])}
              />
            </>
          ) : (
            <>
              <strong>
                {mode === 'library' ? p.all.length : p.notes.length} notes ·{' '}
                {count} local files
              </strong>
              <span>
                {mode === 'library'
                  ? 'Includes this library across all boards, including Trash and local attachments. Board positions and connections are excluded.'
                  : 'Includes this board’s notes, positions, shapes, connections and local attachments. Private task lists and focus sessions stay out of the archive.'}
              </span>
              <small>
                Cloud-only files are excluded. Keep the ZIP private.
              </small>
            </>
          )}
          {error && <span role="alert">{error}</span>}
        </div>
      </DialogContent>
      <DialogActions>
        <Button disabled={busy} onClick={p.close}>
          Cancel
        </Button>
        <Button
          variant="contained"
          onClick={withActivity(() => submit())}
          disabled={
            busy || (mode === 'png' && !result) || (mode === 'restore' && !file)
          }
        >
          {mode === 'png'
            ? 'Download PNG'
            : mode === 'restore'
              ? 'Restore copy'
              : 'Download ZIP'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
