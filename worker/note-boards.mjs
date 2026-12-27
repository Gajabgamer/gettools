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
      !allowed(b, ['id', 'name', 'background', 'lanes']) ||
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
      !allowed(n, ['x', 'y', 'w', 'h', 'z', 'board', 'lane', 'locked']) ||
      !ids.has(n.board) ||
      !number(n.x, 1e10, -1e10) ||
      !number(n.y, 1e10, -1e10) ||
      !number(n.w, 2400, 180) ||
      !number(n.h, 2400, 110) ||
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
          ({ id, name, board, note, role, member }) => ({
            id,
            name,
            board,
            note,
            role,
            joined: !!member
          })
        ),
        joined: all(kv, 'joined:')
      };
    case 'boardSave': {
      if (data.base !== w.rev) return conflict;
      if (!validWorkspace(data.value)) return invalid;
      const saved = { rev: w.rev + 1, value: data.value };
      kv.put('workspace', saved);
      return saved;
    }
    case 'boardInvite': {
      const { board, note, role, media } = data;
      if (
        !['read', 'edit'].includes(role) ||
        typeof media !== 'boolean' ||
        (!uuid(note) && board === 'inbox')
      )
        return invalid;
      const b = w.value.boards.find((b) => b.id === board);
      const n = uuid(note) && kv.get('n:' + note);
      if (!b || (note && (!n || n.deleted))) return invalid;
      for (const row of all(kv, 'grant:'))
        if (!row.member && row.expires < now) kv.delete('grant:' + row.id);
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
  if (!key(member) || !uuid(d.grant)) return denied;
  const k = 'grant:' + d.grant,
    g = kv.get(k);
  if (!g) return denied;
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
  if (g.member !== member) return denied;
  const w = workspace(kv);
  const access = (id) =>
    uuid(id) && (g.note ? g.note === id : w.value.nodes[id]?.board === g.board);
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
  if (d.action !== 'boardVisit') return invalid;
  const notes = all(kv, 'n:')
    .filter((n) => !n.deleted && access(n.id))
    .map(({ id, text, title, font, size, tone, rev }) => ({
      id,
      text,
      title,
      font,
      size,
      tone,
      rev,
      rect: g.note ? null : w.value.nodes[id]
    }));
  const visible = new Set(notes.map((n) => n.id));
  return {
    notes,
    role: g.role,
    media: g.media,
    name: g.name,
    edges: g.note
      ? []
      : w.value.edges.filter((e) => visible.has(e.a) && visible.has(e.b))
  };
}
