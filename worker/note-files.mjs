// The caller authenticates against the note's account before entering this transaction.
const partSize = 256 * 1024;
const uuid = /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i;
function erase(kv, key, row) {
  for (let i = 0; i < row.parts; i++) kv.delete('bytes:' + key + ':' + i);
  kv.delete(key);
}
export function purgeFiles(kv, id) {
  for (const [key, row] of kv.list({ prefix: 'file:' + id + ':' }))
    erase(kv, key, row);
}
export function fileAction(
  kv,
  { action, id, fileId, name, type, bytes, consent }
) {
  const bad = { error: 422 };
  if (typeof id !== 'string' || !uuid.test(id)) return bad;
  const note = kv.get('n:' + id);
  if (!note || note.deleted) return { error: 404 };
  const prefix = 'file:' + id + ':';
  const list = () => Array.from(kv.list({ prefix }), ([, row]) => row);
  if (action === 'fileList') return { files: list() };
  if (typeof fileId !== 'string' || !uuid.test(fileId)) return bad;
  const key = prefix + fileId,
    old = kv.get(key);
  const part = (i) => 'bytes:' + key + ':' + i;
  if (action === 'fileGet') {
    if (!old) return { error: 404 };
    return {
      bytes: Array.from({ length: old.parts }, (_, i) => kv.get(part(i))).join(
        ''
      )
    };
  }
  if (action === 'fileDelete') {
    if (old) erase(kv, key, old);
    return { removed: fileId };
  }
  if (
    action !== 'filePut' ||
    consent !== true ||
    typeof name !== 'string' ||
    !name.trim() ||
    name.length > 200 ||
    /[\x00-\x1f\\/]/.test(name) ||
    typeof type !== 'string' ||
    !/^[\w.+-]+\/[\w.+-]+$/.test(type) ||
    type.length > 100 ||
    typeof bytes !== 'string' ||
    !bytes ||
    bytes.length > 11184812 ||
    bytes.length % 4 ||
    /[^a-zA-Z0-9+/=]/.test(bytes)
  )
    return bad;
  let size;
  try {
    size = atob(bytes).length;
  } catch {
    return bad;
  }
  if (!size || size > 8388608) return bad;
  if (old)
    return old.name === name &&
      old.size === size &&
      old.type === type &&
      Array.from({ length: old.parts }, (_, i) => kv.get(part(i))).join('') ===
        bytes
      ? { saved: fileId }
      : bad;
  let total = size;
  for (const [, row] of kv.list({ prefix: 'file:' })) total += row.size;
  if (total > 40 * 1048576 || list().length >= 12) return { error: 413 };
  const parts = Math.ceil(bytes.length / partSize);
  for (let i = 0; i < parts; i++)
    kv.put(part(i), bytes.slice(i * partSize, (i + 1) * partSize));
  kv.put(key, { id: fileId, name, type, size, parts });
  return { saved: fileId };
}
