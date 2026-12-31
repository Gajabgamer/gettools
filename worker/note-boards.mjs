import { currentLinks } from '../src/pages/extensions/noteLinkKeys.js';
import { library } from './note-library.mjs';
import { fileAction } from './note-files.mjs';

const uuid = (v) => typeof v === 'string' && /^[a-f0-9-]{36}$/i.test(v);
const key = (v) => typeof v === 'string' && /^[\w-]{43}$/.test(v);
const text = (v, l) => typeof v === 'string' && v.trim() && v.length <= l;
const allowed = (obj, fields) =>
  obj &&
  typeof obj === 'object' &&
  !Array.isArray(obj) &&
  Object.keys(obj).every((k) => fields.includes(k));
const number = (n, max, min = 0) => Number.isFinite(n) && n >= min && n <= max;
const invalid = { error: 400 },
  denied = { error: 403 },
  conflict = { error: 409 };

function publicRect(rect) {
  if (!rect) return null;
  const { day, taskIds, list, ...view } = rect;
  return view;
}
function validInk(i) {
  return (
    allowed(i, ['points', 'width', 'opacity', 'brush', 'color']) &&
    ['Pen', 'Pencil', 'Marker', 'Highlighter'].includes(i.brush) &&
    typeof i.color === 'string' &&
    /^#[0-9a-f]{6}$/i.test(i.color) &&
    [1, 2, 4, 8, 16].includes(i.width) &&
    number(i.opacity, 100, 10) &&
    Array.isArray(i.points) &&
    i.points.length > 0 &&
    i.points.length <= 256 &&
    i.points.every(
      (p) =>
        Array.isArray(p) &&
        p.length === 3 &&
        p.every(Number.isInteger) &&
        number(p[0], 10000) &&
        number(p[1], 10000) &&
        number(p[2], 130, 30)
    )
  );
}
export function validWorkspace(w) {
  if (
    !allowed(w, ['boards', 'nodes', 'edges']) ||
    !Array.isArray(w.boards) ||
    !w.boards.length ||
    w.boards.length > 40 ||
    !w.nodes ||
    typeof w.nodes !== 'object' ||
    Array.isArray(w.nodes) ||
    Object.keys(w.nodes).length > 300 ||
    !Array.isArray(w.edges) ||
    w.edges.length > 500
  )
    return false;
  const ids = new Set();
  for (const b of w.boards) {
    if (
      !allowed(b, ['id', 'name', 'background', 'lanes', 'pinned', 'trashed']) ||
      (b.pinned !== undefined && typeof b.pinned !== 'boolean') ||
      (b.trashed !== undefined &&
        (typeof b.trashed !== 'boolean' || b.id === 'inbox')) ||
      !(uuid(b.id) || b.id === 'inbox') ||
      ids.has(b.id) ||
      !text(b.name, 48) ||
      !['dots', 'grid', 'plain', 'warm', 'blue', 'night'].includes(
        b.background
      ) ||
      !Array.isArray(b.lanes) ||
      !b.lanes.length ||
      b.lanes.length > 12 ||
      !b.lanes.every((l) => text(l, 32))
    )
      return false;
    ids.add(b.id);
  }
  if (!ids.has('inbox')) return false;
  for (const [id, n] of Object.entries(w.nodes)) {
    if (
      !uuid(id) ||
      !allowed(n, [
        'x',
        'y',
        'w',
        'h',
        'z',
        'board',
        'lane',
        'locked',
        'group',
        'source',
        'ink',
        'crop',
        'kind',
        'label',
        'tone',
        'stroke',
        'weight',
        'hollow',
        'day',
        'taskIds',
        'list'
      ]) ||
      (n.kind === 'ink' ? !validInk(n.ink) : n.ink !== undefined) ||
      (n.source !== undefined &&
        (!uuid(n.source) ||
          n.source === id ||
          n.kind !== undefined ||
          w.nodes[n.source]?.kind ||
          w.nodes[n.source]?.source)) ||
      (n.crop !== undefined &&
        (n.kind !== 'media' ||
          !Array.isArray(n.crop) ||
          n.crop.length !== 4 ||
          !n.crop.every((x) => number(x, 0.95)) ||
          n.crop[0] + n.crop[2] > 0.98 ||
          n.crop[1] + n.crop[3] > 0.98)) ||
      (n.stroke !== undefined &&
        (!Number.isInteger(n.stroke) || !number(n.stroke, 5))) ||
      (n.weight !== undefined && ![1, 2, 4, 6].includes(n.weight)) ||
      (n.hollow !== undefined && typeof n.hollow !== 'boolean') ||
      (n.day !== undefined &&
        (typeof n.day !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(n.day))) ||
      (n.taskIds !== undefined &&
        (n.kind !== 'tasks' ||
          !Array.isArray(n.taskIds) ||
          n.taskIds.length > 300 ||
          !n.taskIds.every(uuid))) ||
      (n.list !== undefined &&
        (n.kind !== 'tasks' ||
          typeof n.list !== 'string' ||
          n.list.length > 80)) ||
      (n.group !== undefined && !uuid(n.group)) ||
      (n.kind !== undefined
        ? ![
            'ink',
            'media',
            'text',
            'frame',
            'rectangle',
            'ellipse',
            'diamond',
            'rounded',
            'triangle',
            'star',
            'hexagon',
            'arrow',
            'bubble',
            'cylinder',
            'calendar',
            'tasks'
          ].includes(n.kind) ||
          typeof n.label !== 'string' ||
          n.label.length > (n.kind === 'media' ? 4096 : 500) ||
          !Number.isInteger(n.tone) ||
          !number(n.tone, 5)
        : n.label !== undefined || n.tone !== undefined) ||
      !ids.has(n.board) ||
      !number(n.x, 1e10, -1e10) ||
      !number(n.y, 1e10, -1e10) ||
      !number(n.w, n.kind ? 8000 : 2400, n.ink ? 1 : n.kind ? 64 : 180) ||
      !number(n.h, n.kind ? 8000 : 2400, n.ink ? 1 : n.kind ? 36 : 110) ||
      !number(n.z, 1e9, -1e9) ||
      !number(n.lane, 11) ||
      !Number.isInteger(n.lane) ||
      typeof n.locked !== 'boolean'
    )
      return false;
  }
  return w.edges.every(
    (e) =>
      allowed(e, ['id', 'a', 'b', 'label', 'style', 'color']) &&
      uuid(e.id) &&
      uuid(e.a) &&
      uuid(e.b) &&
      e.a !== e.b &&
      w.nodes[e.a] &&
      w.nodes[e.a].board === w.nodes[e.b]?.board &&
      typeof e.label === 'string' &&
      e.label.length <= 60 &&
      ['curve', 'line', 'dots'].includes(e.style) &&
      /^#[0-9a-f]{6}$/i.test(e.color)
  );
}
export function workspace(kv) {
  return (
    kv.get('workspace') || {
      rev: 0,
      value: {
        boards: [
          {
            id: 'inbox',
            name: 'My board',
            background: 'dots',
            lanes: ['To do', 'Doing', 'Done']
          }
        ],
        nodes: {},
        edges: []
      }
    }
  );
}
const all = (kv, prefix) => Array.from(kv.list({ prefix }), ([, v]) => v);
export function boards(kv, data, now) {
  const w = workspace(kv);
  switch (data.action) {
    case 'boardRead':
      return {
        ...w,
        grants: all(kv, 'grant:').map(
          ({ id, name, board, note, role, member, publicLink }) => ({
            id,
            name,
            board,
            note,
            role,
            publicLink: !!publicLink,
            joined: !!member
          })
        ),
        joined: all(kv, 'joined:')
      };
    case 'boardManage': {
      if (data.base !== w.rev) return conflict;
      const b = w.value.boards.find((row) => row.id === data.board);
      if (!b) return invalid;
      const { op } = data;
      const patch = { ...b };
      if (b.trashed) {
        if (op === 'restore') delete patch.trashed;
        else if (op !== 'purge') return invalid;
      } else if (op === 'trash' && b.id !== 'inbox') {
        patch.trashed = true;
      } else if (op === 'rename' && text(data.name, 48)) {
        patch.name = data.name.trim();
      } else if (op === 'pin' || op === 'unpin') {
        patch.pinned = op === 'pin';
      } else return invalid;
      const value = {
        ...w.value,
        boards: w.value.boards.map((row) => (row.id === b.id ? patch : row))
      };
      if (op === 'purge') {
        // Remove placements only. Standalone notes remain in the private inbox.
        value.boards = value.boards.filter((row) => row.id !== b.id);
        value.nodes = Object.fromEntries(
          Object.entries(w.value.nodes).filter(([, r]) => r.board !== b.id)
        );
        value.edges = value.edges.filter(
          (e) => value.nodes[e.a] && value.nodes[e.b]
        );
      }
      if (!validWorkspace(value)) return invalid;
      for (const g of all(kv, 'grant:')) {
        if (g.board !== b.id || g.note) continue;
        if (op === 'trash' || op === 'purge') kv.delete('grant:' + g.id);
        if (op === 'rename')
          kv.put('grant:' + g.id, { ...g, name: patch.name });
      }
      kv.put('workspace', { rev: w.rev + 1, value });
      return { ok: true };
    }
    case 'boardSave': {
      if (data.base !== w.rev) return conflict;
      if (!validWorkspace(data.value)) return invalid;
      // Only boardManage may retire or restore a board and revoke its grants.
      if (
        w.value.boards.some(
          (b) =>
            !data.value.boards.some(
              (v) => v.id === b.id && !!v.trashed === !!b.trashed
            )
        ) ||
        data.value.boards.some(
          (v) =>
            v.trashed && !w.value.boards.some((b) => b.id === v.id && b.trashed)
        )
      )
        return conflict;
      if (
        data.version !== 2 &&
        Object.values(w.value.nodes).some(
          (r) => r.source || r.ink || r.kind === 'media'
        )
      )
        return conflict;
      for (const [id, r] of Object.entries(data.value.nodes)) {
        if (r.source && (kv.get('n:' + id) || !kv.get('n:' + r.source)))
          return invalid;
      }
      const saved = { rev: w.rev + 1, value: data.value };
      kv.put('workspace', saved);
      return saved;
    }
    case 'boardImport': {
      // Stage new records before touching the account. A validation or quota
      // failure must never leave a partially imported board in the inbox.
      const { board, nodes, edges, notes } = data;
      const placing = data.place === true;
      if (data.base !== undefined && data.base !== w.rev) return conflict;
      if (
        board?.trashed ||
        w.value.boards.some((b) => b.id === board?.id && b.trashed)
      )
        return invalid;
      if (
        placing &&
        (w.rev !== data.base || !w.value.boards.some((b) => b.id === board?.id))
      )
        return conflict;
      if (
        !board ||
        !Array.isArray(edges) ||
        !Array.isArray(notes) ||
        !nodes ||
        notes.length > 300 ||
        Object.entries(nodes).some(
          ([id, r]) =>
            !r ||
            r.source ||
            r.board !== board.id ||
            w.value.nodes[id] ||
            kv.get('n:' + id)
        ) ||
        edges.some((e) => !e || !nodes[e.a] || !nodes[e.b])
      )
        return invalid;
      const value = {
        boards: placing ? w.value.boards : [...w.value.boards, board],
        nodes: { ...w.value.nodes, ...nodes },
        edges: [...w.value.edges, ...edges]
      };
      if (!validWorkspace(value)) return invalid;
      const staged = new Map(kv.list({ prefix: 'n:' }));
      const original = kv.get('cursor') || 0;
      const memory = {
        get: (k) => staged.get(k),
        put: (k, v) => staged.set(k, v),
        list: ({ prefix }) =>
          Array.from(staged).filter(([k]) => k.startsWith(prefix))
      };
      staged.set('cursor', original);
      for (const entry of notes) {
        if (
          !entry ||
          !uuid(entry.id) ||
          !nodes[entry.id] ||
          nodes[entry.id].kind ||
          staged.has('n:' + entry.id)
        )
          return invalid;
        const result = library(
          memory,
          {
            action: 'save',
            id: entry.id,
            op: crypto.randomUUID(),
            base: 0,
            patch: entry.patch
          },
          now
        );
        if (result.error) return result;
      }
      for (const { id } of notes) kv.put('n:' + id, staged.get('n:' + id));
      kv.put('cursor', staged.get('cursor'));
      kv.put('workspace', { rev: w.rev + 1, value });
      return { id: board.id };
    }
    case 'boardInvite': {
      const { board, note, role, media } = data;
      if (
        (data.publicLink && (role !== 'read' || media || note)) ||
        !['read', 'edit'].includes(role) ||
        typeof media !== 'boolean' ||
        (!uuid(note) && board === 'inbox')
      )
        return invalid;
      const b = w.value.boards.find((b) => b.id === board);
      const n = uuid(note) && kv.get('n:' + note);
      if (!b || b.trashed || (note && (!n || n.deleted))) return invalid;
      for (const row of all(kv, 'grant:'))
        if (!row.member && !row.publicLink && row.expires < now)
          kv.delete('grant:' + row.id);
      if (all(kv, 'grant:').length >= 50) return { error: 422 };
      const id = crypto.randomUUID();
      const name = note ? n.title || 'Shared note' : b.name;
      kv.put('grant:' + id, {
        id,
        name,
        board,
        note: note || null,
        role,
        media,
        publicLink: !!data.publicLink,
        expires: now + 86400000,
        secret: data.secretHash
      });
      return { id };
    }
    case 'boardRevoke':
      if (uuid(data.grant)) {
        kv.delete('grant:' + data.grant);
        return { ok: true };
      }
      return invalid;
    case 'boardLeave':
      if (uuid(data.grant)) {
        kv.delete('joined:' + data.grant);
        return { ok: true };
      }
      return invalid;
    default:
      return invalid;
  }
}
// Called only via an authenticated web session's Durable Object. The caller identity
// is taken from its verified session, never from fields supplied by the guest.
export function shared(kv, member, d, now) {
  if (!uuid(d.grant)) return denied;
  const k = 'grant:' + d.grant,
    g = kv.get(k);
  if (!g) return denied;
  if (g.publicLink) {
    if (
      d.action !== 'boardPublic' ||
      !key(d.secretHash) ||
      g.secret !== d.secretHash
    )
      return denied;
  } else if (!key(member) || d.action === 'boardPublic') return denied;
  if (d.action === 'boardJoin') {
    if (
      g.member ||
      g.expires < now ||
      !key(d.secretHash) ||
      g.secret !== d.secretHash
    )
      return denied;
    kv.put(k, { ...g, member, secret: null });
    return { id: g.id, name: g.name, role: g.role };
  }
  if (!g.publicLink && g.member !== member) return denied;
  const w = workspace(kv);
  const access = (id) =>
    uuid(id) &&
    (g.note
      ? g.note === id
      : !w.value.nodes[id]?.source &&
        !w.value.nodes[id]?.kind &&
        w.value.nodes[id]?.board === g.board);
  if (d.action === 'boardEdit') {
    if (
      g.role !== 'edit' ||
      !access(d.id) ||
      !allowed(d.patch, ['title', 'text', 'tone', 'font', 'size'])
    )
      return denied;
    const n = kv.get('n:' + d.id);
    if (!n || n.deleted || d.base !== n.rev) return conflict;
    const result = library(kv, { ...d, action: 'save' }, now);
    return result.error ? { error: result.error } : { ok: true };
  }
  if (d.action === 'boardMedia') {
    if (!g.media || !access(d.id)) return denied;
    return fileAction(kv, {
      id: d.id,
      fileId: d.fileId,
      action: d.fileId ? 'fileGet' : 'fileList'
    });
  }
  if (d.action !== 'boardVisit' && d.action !== 'boardPublic') return invalid;
  const notes = all(kv, 'n:')
    .filter((n) => !n.deleted && access(n.id))
    .map(({ id, text, title, font, size, tone, rev, design }) => ({
      design: {
        paper: design?.paper || 'rules',
        align: design?.align || 'left',
        ...(design?.links ? { links: currentLinks(text, design.links) } : {})
      },
      id,
      text,
      title,
      font,
      size,
      tone,
      rev,
      rect: g.note ? null : publicRect(w.value.nodes[id])
    }));
  const visible = new Set(notes.map((n) => n.id));
  const objects = g.note
    ? {}
    : Object.fromEntries(
        Object.entries(w.value.nodes)
          .filter(
            ([id, n]) =>
              n.kind &&
              !['calendar', 'tasks', 'media'].includes(n.kind) &&
              n.board === g.board
          )
          .map(([id, n]) => [id, publicRect(n)])
      );
  for (const id of Object.keys(objects)) visible.add(id);
  return {
    objects,
    background: g.note
      ? 'dots'
      : w.value.boards.find((b) => b.id === g.board)?.background,
    notes,
    role: g.role,
    media: g.media,
    name: g.name,
    edges: g.note
      ? []
      : w.value.edges.filter((e) => visible.has(e.a) && visible.has(e.b))
  };
}
