import type { Area, Rect, Edge, Api } from './NoteWorkspace';
import type { Note } from './DeskNotes';
import { clearNote, copyLocal, localMedia } from './noteFiles';
import { mediaOwner } from './BoardMedia';
import { validWorkspace } from '../../../worker/note-boards.mjs';

export type Operation =
  | 'pin'
  | 'unpin'
  | 'rename'
  | 'duplicate'
  | 'trash'
  | 'purge'
  | 'restore'
  | 'leave';
export type Manage = (
  id: string,
  op: Operation,
  name?: string
) => Promise<void>;
const uid = () => crypto.randomUUID();

// Use the same atomic import as archive restore. Each placement gets its own
// note, even when the source board references a note from another board.
export async function duplicateBoard(
  source: Area,
  name: string,
  layout: { boards: Area[]; nodes: Record<string, Rect>; edges: Edge[] },
  notes: Note[],
  rect: (id: string) => Rect,
  base: number,
  account: string,
  api: Api
) {
  const board = { ...source, id: uid(), name, pinned: false };
  const byId = new Map(notes.map((n) => [n.id, n]));
  const original = { ...layout.nodes };
  if (source.id === 'inbox')
    for (const n of notes) original[n.id] ??= rect(n.id);
  const ids = new Map<string, string>(),
    groups = new Map<string, string>();
  const nodes: Record<string, Rect> = {},
    copies = [],
    attachments: { owner: string; from: string; to: string }[] = [];
  for (const [key, r] of Object.entries(original)) {
    if (r.board !== source.id) continue;
    const note = byId.get(r.source || key);
    if (!r.kind && !note) continue;
    const id = uid();
    ids.set(key, id);
    if (r.group && !groups.has(r.group)) groups.set(r.group, uid());
    const { source: reference, group, ...position } = r;
    nodes[id] = {
      ...position,
      board: board.id,
      ...(group ? { group: groups.get(group) } : {}),
      ...(r.kind === 'tasks' ? { taskIds: [], list: undefined } : {})
    };
    if (!r.kind && note) {
      const { title, text, tone, font, size, design } = note;
      copies.push({
        id,
        patch: {
          title,
          text,
          tone,
          font,
          size,
          pinned: false,
          ...(design ? { design: { ...design, remind: 0 } } : {})
        }
      });
      attachments.push({ owner: account, from: reference || key, to: id });
    } else if (r.kind === 'media')
      attachments.push({ owner: mediaOwner(account), from: key, to: id });
  }
  const edges = layout.edges
    .filter((e) => ids.has(e.a) && ids.has(e.b))
    .map((e) => ({ ...e, id: uid(), a: ids.get(e.a)!, b: ids.get(e.b)! }));
  const value = {
    boards: [...layout.boards, board],
    nodes: { ...layout.nodes, ...nodes },
    edges: [...layout.edges, ...edges]
  };
  const command = { base, board, nodes, edges, notes: copies };
  if (
    !validWorkspace(JSON.parse(JSON.stringify(value))) ||
    (account !== 'this-device' &&
      Math.max(
        new Blob([JSON.stringify(value)]).size,
        new Blob([JSON.stringify(command)]).size
      ) > 248000)
  )
    throw new Error(
      'The copy would exceed the workspace limit. Free up space first.'
    );
  const written: typeof attachments = [];
  try {
    for (const row of attachments) {
      const items = await localMedia(row.owner, row.from);
      if (items.some((f) => !!f.blob)) {
        written.push(row);
        await copyLocal(row.owner, row.from, row.to);
      }
    }
    await api('boardImport', command);
  } catch (err) {
    // A lost response may still have committed. Clear staged files only when
    // the new board is known to be absent.
    const saved = await api<{ value: { boards: Area[] } }>('boardRead').catch(
      () => null
    );
    if (saved?.value.boards.some((b) => b.id === board.id)) return;
    if (saved)
      await Promise.allSettled(
        written.map((row) => clearNote(row.owner, row.to))
      );
    throw err;
  }
}
