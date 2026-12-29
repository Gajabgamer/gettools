import {
  createStore,
  update,
  get,
  set,
  del,
  entries,
  delMany
} from 'idb-keyval';
import { mountSurface, mediaKind, Design } from './noteCanvas';
import JSZip from 'jszip';

type Entry = {
  id: string;
  name: string;
  type: string;
  size: number;
  blob?: Blob;
  source?: string;
  pending?: boolean;
  draftUntil?: number;
  cloud?: boolean;
};
type Remote = (
  action: string,
  data: object
) => Promise<{ files?: Entry[]; bytes?: string }>;
type Options = {
  owner: string;
  id: string;
  drop: HTMLElement;
  ensure?: () => Promise<void>;
  confirmAction?: (
    message: string,
    label: string
  ) => boolean | Promise<boolean>;
  draft?: boolean;
  remote?: Remote;
  count?: (n: number) => void;
  design?: Design;
  onMedia?: (items: Entry[]) => void;
  transfer?: (file: {
    bytes: string;
    name: string;
    mime: string;
  }) => Promise<void>;
  recipient?: string;
};
let store: ReturnType<typeof createStore> | undefined;
const db = () => (store ??= createStore('toolsome-attachments-v1', 'private'));
const key = (owner: string, id: string) => owner + ':' + id;
const read = async (k: string) => (await get<Entry[]>(k, db())) || [];
export function clearNote(owner: string, id: string) {
  return del(key(owner, id), db());
}
export async function moveOwner(before: string, after: string, id: string) {
  const items = await read(key(before, id));
  if (!items.length) return;
  await update<Entry[]>(
    key(after, id),
    (prev = []) => [
      ...prev,
      ...items.filter((f) => !prev.some((p) => p.id === f.id))
    ],
    db()
  );
  await clearNote(before, id);
}
export async function prune(owner: string, ids: string[]) {
  const keep = new Set(['pocket', ...ids].map((id) => key(owner, id)));
  const trash = (await entries<string, Entry[]>(db()))
    .filter(
      ([k, items]) =>
        k.startsWith(owner + ':') &&
        !keep.has(k) &&
        !items.some((f) => f.draftUntil && f.draftUntil > Date.now())
    )
    .map(([k]) => k);
  if (trash.length) await delMany(trash, db());
}
function download(blob: Blob, name: string) {
  const a = document.createElement('a');
  a.download = name;
  a.href = URL.createObjectURL(blob);
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
export async function backup(owners: string[], notes: unknown) {
  const zip = new JSZip();
  zip.file('notes.json', JSON.stringify(notes, null, 2));
  for (const [k, items] of await entries<string, Entry[]>(db())) {
    const [owner, id] = k.split(':');
    if (!owners.includes(owner)) continue;
    for (const f of items)
      if (f.blob)
        zip.file(
          'files/' +
            owners.indexOf(owner) +
            '/' +
            id +
            '/' +
            f.id +
            '/' +
            safeName(f.name),
          await f.blob.arrayBuffer()
        );
  }
  download(
    await zip.generateAsync({ type: 'blob' }),
    'Toolsome-notes-and-local-files.zip'
  );
}
const safeName = (name: string) =>
  name
    .replace(/[\\/:*?"<>|\u202a-\u202e]/g, '_')
    .trim()
    .slice(0, 200)
    .replace(/^\.+$/, 'file') || 'file';
export async function encode(blob: Blob) {
  const a = new Uint8Array(await blob.arrayBuffer());
  let data = '';
  for (let i = 0; i < a.length; i += 16384)
    data += String.fromCharCode(...a.subarray(i, i + 16384));
  return btoa(data);
}
async function insert(k: string, file: Entry, copyId = false) {
  if (!file.blob || file.size > 20 * 1048576 || !file.size)
    throw Error('Choose a nonempty file up to 20 MB.');
  const prior = await read(k);
  for (const p of prior)
    if (p.name === file.name && p.size === file.size && p.blob) {
      const left = new Uint8Array(await p.blob.arrayBuffer()),
        right = new Uint8Array(await file.blob.arrayBuffer());
      if (left.every((b, i) => b === right[i]))
        throw Error('This file is already here.');
    }
  await update<Entry[]>(
    k,
    (rows = []) => {
      if (rows.length >= (k.endsWith(':pocket') ? 100 : 12))
        throw Error('File limit reached.');
      return [
        ...rows,
        {
          ...file,
          id: copyId ? file.id : crypto.randomUUID(),
          cloud: false,
          pending: false
        }
      ];
    },
    db()
  );
}
const css = `
.nf .ns-inline button[hidden]{display:none}
.nf .ns-sheet{font-size:15px;line-height:1.5;max-height:52dvh;overflow:auto;scrollbar-width:thin}
.nf .ns-sheet img{height:auto;object-fit:contain}
.nf .nf-bar{gap:2px;flex-wrap:wrap}
.nf .nf-bar .ns-inline{margin-right:auto}
.nf .nf-bar>.ns-inline button{border-radius:7px}
.nf .ns-sheet .ns-overlay{color:white}
.nf .ns-sheet .ns-frame{overflow:hidden}
.nf .nf-list:empty{display:none}
.nf{font:500 13px/1.35 system-ui;color:inherit;min-width:0}
.nf button{font:inherit;cursor:pointer;color:inherit;background:none;border:none;padding:6px;border-radius:8px;width:auto;display:inline-flex;align-items:center;gap:6px;min-height:30px}
.nf button:hover,.nf button:focus-visible{background:#8892a630}
.nf .nf-bar,.nf .nf-item{display:flex;align-items:center;gap:6px;min-width:0}
.nf .nf-item{padding:4px 6px;border-radius:10px;margin:4px 0;background:#82879d15}
.nf .nf-item>button:first-child{flex:1;min-width:0;text-align:left}
.nf .nf-item span{overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
.nf small{font:400 11px/1.45 system-ui;display:block;opacity:.82}
.nf img{border-radius:6px;object-fit:cover;flex:none;width:34px;height:34px}
.nf svg{flex:none;width:17px;height:17px}
.nf-list{max-height:min(170px,27dvh);overflow:auto;scrollbar-width:thin}
.nf[data-pocket=true] .nf-list{max-height:45dvh}
.nf-panel{color:CanvasText;background:Canvas;border:1px solid #80808040;width:min(350px,92vw);padding:14px;box-sizing:border-box;border-radius:16px;box-shadow:0 12px 52px #10132533;overflow:auto;max-height:90dvh}
.nf-panel::backdrop{background:#12162954}
.nf-panel>button{width:100%;padding:10px;text-align:left;overflow-wrap:anywhere}
@media(pointer:coarse){.nf button,.nt-sheet button.nt-wide{min-height:42px}}
.nf-panel b{overflow-wrap:anywhere;flex:1}
.nf-drop{outline:2px dashed #6574bb;outline-offset:-4px}
`;
function add<K extends keyof HTMLElementTagNameMap>(
  root: HTMLElement,
  tag: K,
  text = '',
  cls = ''
) {
  const node = root.ownerDocument.createElement(tag);
  node.textContent = text;
  node.className = cls;
  root.append(node);
  return node;
}
const icons = {
  clip: 'M20 11 11 20A6 6 0 0 1 3 12L13 2a4 4 0 0 1 6 6L9 18a2 2 0 0 1-3-3L15 6',
  more: 'M5 12h.25M12 12h.25M19 12h.25',
  close: 'M6 6l12 12M18 6 6 18',
  file: 'M5 3h9l5 5v13H5ZM14 3v6h5M9 14h6m-6 3h4',
  pocket: 'M3 4h18v8a9 9 0 0 1-18 0zM8 10l4 4 4-4'
};
function btn(
  root: HTMLElement,
  label: string,
  fn: () => unknown,
  icon?: keyof typeof icons,
  iconOnly = false
) {
  const b = add(root, 'button');
  b.type = 'button';
  b.title = label;
  b.setAttribute('aria-label', label);
  b.onclick = fn;
  if (icon)
    b.innerHTML =
      '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="' +
      icons[icon] +
      '"/></svg>';
  if (!iconOnly) b.append(label);
  return b;
}
function panel(at: HTMLElement, label: string) {
  const d = add(
    at.closest<HTMLElement>('dialog,[role=dialog]') || at.ownerDocument.body,
    'dialog',
    '',
    'nf nf-panel'
  );
  d.setAttribute('aria-label', label);
  add(d, 'style', css);
  const header = add(d, 'div', '', 'nf-bar');
  add(header, 'b', label);
  btn(header, 'Close', () => d.close(), 'close', true);
  d.onclose = () => d.remove();
  d.onkeydown = (e) => e.stopPropagation();
  d.showModal();
  return d;
}
export function pocket(at: HTMLElement, owner: string) {
  const d = panel(at, 'Pocket');
  const dispose = mount(add(d, 'div'), { owner, id: 'pocket', drop: d });
  d.addEventListener('close', dispose);
}
export function mount(
  host: HTMLElement,
  {
    id,
    owner,
    drop,
    remote,
    ensure,
    confirmAction = (message) => confirm(message),
    count,
    design,
    onMedia,
    transfer,
    recipient,
    draft
  }: Options
) {
  const k = key(owner, id),
    isPocket = id === 'pocket',
    vault = key(owner, 'pocket');
  const root = add(host, 'div', '', 'nf');
  root.dataset.pocket = String(isPocket);
  add(root, 'style', css);
  const editor = drop.querySelector<HTMLTextAreaElement>(
    'textarea[aria-label="Note"],#editor'
  );
  const surface = !isPocket && editor ? mountSurface(root, editor, k) : null;
  const bar = add(root, 'div', '', 'nf-bar'),
    status = add(root, 'small'),
    list = add(root, 'div', '', 'nf-list');
  if (surface) bar.prepend(surface.bar);
  const refreshDesign = (event: Event) => {
    design = (event as CustomEvent).detail;
    surface?.update(design || {});
  };
  root.addEventListener('note-links', (e) => {
    design = { ...design, links: (e as CustomEvent).detail.links };
  });
  const mode = (ev: Event) => surface?.mode(!!(ev as CustomEvent).detail);
  host.addEventListener('reading', mode);
  host.addEventListener('note-design', refreshDesign);
  status.setAttribute('role', 'status');
  const picker = add(root, 'input');
  picker.type = 'file';
  picker.multiple = true;
  picker.hidden = true;
  picker.style.display = 'none';
  const urls: string[] = [];
  let disposed = false,
    version = 0,
    cloud: Entry[] = [];
  let refreshTurn = 0;
  const release = () =>
    urls.splice(0).forEach((url) => URL.revokeObjectURL(url));
  const fail = (e: unknown) => {
    status.textContent =
      e instanceof DOMException
        ? 'Storage unavailable. Check free space.'
        : e instanceof Error
          ? e.message
          : 'Could not save this file.';
  };
  async function run(fn: () => Promise<void>) {
    status.textContent = '';
    try {
      await fn();
    } catch (e) {
      fail(e);
    }
  }
  async function attach(f: Entry) {
    await ensure?.();
    if (disposed) return;
    await insert(k, {
      ...f,
      draftUntil: draft ? Date.now() + 86400000 : undefined
    });
    await draw();
  }
  async function addFiles(files: File[]) {
    for (const f of files)
      await run(() =>
        attach({
          id: '',
          name: safeName(f.name),
          type: f.type || 'application/octet-stream',
          size: f.size,
          blob: f
        })
      );
  }
  picker.onchange = () => {
    void addFiles(Array.from(picker.files || []));
    picker.value = '';
  };
  const releasePicker = () => {
    delete picker.dataset.picking;
  };
  picker.addEventListener('change', releasePicker);
  picker.addEventListener('cancel', releasePicker);
  btn(
    bar,
    isPocket ? 'Add files' : 'Attach',
    () => {
      picker.dataset.picking = 'true';
      picker.click();
    },
    'clip'
  );
  if (!isPocket)
    btn(
      bar,
      'Pocket',
      () =>
        run(async () => {
          const entries = await read(vault);
          const d = panel(bar, 'Attach from Pocket');
          if (!entries.length)
            add(d, 'p', 'Save a copy from a file’s menu to reuse it here.');
          entries.forEach((f) =>
            btn(
              d,
              f.name,
              () => {
                d.close();
                void run(() => attach(f));
              },
              'file'
            )
          );
        }),
      'pocket'
    );
  if (surface && editor) {
    for (const btn of Array.from(
      bar.querySelectorAll<HTMLButtonElement>(':scope > button')
    )) {
      btn.setAttribute('aria-label', btn.title);
      btn.lastChild?.nodeType === 3 && btn.lastChild.remove();
    }
  }
  async function dropHandler(e: DragEvent) {
    if (host.closest('.reader')) return;
    const data = e.dataTransfer;
    if (
      !data ||
      !data.types.some((t) => ['Files', 'text/uri-list'].includes(t))
    )
      return;
    e.preventDefault();
    e.stopPropagation();
    drop.classList.toggle('nf-drop', e.type === 'dragover');
    if (e.type !== 'drop') return;
    if (data.files.length) {
      void addFiles(Array.from(data.files));
      return;
    }
    const url = data
      .getData('text/uri-list')
      .split(/[\r\n]/)
      .find((line) => /^https?:\/\//i.test(line));
    if (url && editor) {
      if (
        await confirmAction(
          'Insert a link preview? No website will be loaded until you click.',
          'Insert link'
        )
      ) {
        const link = '\n' + url + '\n';
        if (surface) surface.insert(link);
        else {
          editor.setRangeText(
            link,
            editor.selectionStart,
            editor.selectionEnd,
            'end'
          );
          editor.dispatchEvent(new Event('input', { bubbles: true }));
        }
        if (!host.closest('[data-inline]')) surface?.read();
      }
      return;
    }
    if (
      url &&
      (await confirmAction(
        'Save this link as a text file? No image will be fetched.\n' +
          url.slice(0, 200),
        'Save link'
      ))
    )
      void addFiles([new File([url], 'Link.txt', { type: 'text/plain' })]);
  }
  function paste(e: ClipboardEvent) {
    if (host.closest('.reader')) return;
    const files = Array.from(e.clipboardData?.files || []);
    if (!files.length) return;
    e.preventDefault();
    void addFiles(files);
  }
  function leave() {
    drop.classList.remove('nf-drop');
  }
  drop.addEventListener('dragover', dropHandler);
  drop.addEventListener('drop', dropHandler);
  drop.addEventListener('dragleave', leave);
  drop.addEventListener('paste', paste);
  async function bytes(f: Entry) {
    if (f.blob) return f.blob;
    const result = await remote?.('fileGet', { fileId: f.id });
    if (!result?.bytes || disposed) throw Error('File unavailable.');
    return new Blob(
      [Uint8Array.from(atob(result.bytes), (ch) => ch.charCodeAt(0))],
      { type: f.type }
    );
  }
  async function updateFile(f: Entry, patch?: Partial<Entry>) {
    await update<Entry[]>(
      k,
      (rows = []) =>
        rows.flatMap((row) =>
          row.id !== f.id ? [row] : patch ? [{ ...row, ...patch }] : []
        ),
      db()
    );
  }
  const busy = new Set<string>();
  async function upload(f: Entry) {
    refreshTurn++;
    if (!remote || busy.has(f.id) || !f.blob || disposed) return;
    busy.add(f.id);
    try {
      await updateFile(f, { pending: true });
      await draw();
      await remote('filePut', {
        fileId: f.id,
        name: f.name,
        type: f.type,
        bytes: await encode(f.blob),
        consent: true
      });
      await updateFile(f, { pending: false, cloud: true });
      await refresh(false);
    } catch (e) {
      if (
        (e as { status?: number }).status === 413 ||
        (e instanceof Error && e.message === 'File quota reached')
      ) {
        await updateFile(f, { pending: false });
        status.textContent = 'File limit reached. Remove a synced file first.';
      } else
        status.textContent =
          'Upload pending. Reopen this note online to retry.';
    } finally {
      busy.delete(f.id);
      await draw();
    }
  }
  function options(f: Entry) {
    const d = panel(root, f.name);
    function option(label: string, fn: () => Promise<void>) {
      btn(d, label, () => {
        d.close();
        void run(fn);
      });
    }
    if (surface) option('Place at cursor', async () => surface.place(f.id));
    if (surface && !f.blob)
      option('Load preview', async () => {
        const blob = await bytes(f);
        if (disposed) return;
        previews.set(f.id, blob);
        await draw();
      });
    option('Download', async () => download(await bytes(f), safeName(f.name)));
    if (f.type === 'text/plain' && f.size <= 64000)
      option('Copy text', async () => {
        const text = await (await bytes(f)).text();
        await navigator.clipboard.writeText(text);
        status.textContent = 'Text copied.';
      });
    if (navigator.share)
      option('Share file', async () => {
        const file = new File([await bytes(f)], f.name, { type: f.type });
        if (!navigator.canShare?.({ files: [file] }))
          throw Error('Download the file to share it from this device.');
        await navigator.share({ files: [file] });
      });
    if (!isPocket)
      option('Save a copy to Pocket', async () => {
        await insert(vault, { ...f, blob: await bytes(f) });
        status.textContent = 'Saved to Pocket on this device.';
      });
    if (transfer && recipient)
      option('Send a copy to ' + recipient, async () => {
        await transfer({
          bytes: await encode(await bytes(f)),
          name: f.name,
          mime: f.type
        });
        status.textContent = 'Copied to ' + recipient + '.';
      });
    if (remote && !busy.has(f.id)) {
      if (f.cloud)
        option(
          f.blob ? 'Stop syncing file' : 'Keep only on this device',
          async () => {
            if (
              !(await confirmAction(
                'Remove this file from Desk sync and keep a local copy here?',
                'Stop syncing'
              ))
            )
              return;
            const blob = await bytes(f);
            if (!f.blob)
              await update<Entry[]>(
                k,
                (prev = []) => [...prev, { ...f, blob, cloud: true }],
                db()
              );
            await remote('fileDelete', { fileId: f.id });
            await updateFile(f, { cloud: false, pending: false });
            await refresh(false);
          }
        );
      else if (f.pending)
        option('Cancel pending upload', async () => {
          await updateFile(f, { pending: false });
          await draw();
        });
      else
        option('Sync this file', async () => {
          if (f.size > 8388608) throw Error('Sync supports files up to 8 MB.');
          if (
            await confirmAction(
              'Upload ' +
                f.name +
                ' and its contents to your Desk account? Toolso.me can read this file. Other files stay local.',
              'Upload file'
            )
          )
            await upload(f);
        });
    }
    if (!busy.has(f.id)) option('Remove file', () => remove(f));
  }
  async function remove(f: Entry) {
    if (
      !(await confirmAction(
        f.cloud
          ? 'Remove this synced file from all devices? Other saved copies will remain.'
          : 'Remove ' + f.name + ' from this device?',
        'Remove file'
      ))
    )
      return;
    if (f.cloud || f.pending) await remote?.('fileDelete', { fileId: f.id });
    await updateFile(f);
    surface?.forget(f.id);
    refreshTurn++;
    cloud = cloud.filter((item) => item.id !== f.id);
    await draw();
  }
  const previews = new Map<string, Blob>();
  let displayed: Entry[] = [];
  let lastContent = '';
  async function draw() {
    const turn = ++version,
      local = await read(k);
    if (disposed || turn !== version) return;
    const all = new Map(local.map((f) => [f.id, f]));
    cloud.forEach((f) =>
      all.set(f.id, { ...all.get(f.id), ...f, cloud: true, pending: false })
    );
    release();
    list.replaceChildren();
    count?.(all.size);
    displayed = Array.from(all.values(), (f) => ({
      ...f,
      blob: f.blob || previews.get(f.id)
    }));
    const signature = JSON.stringify(displayed.map((f) => [f.id, !!f.blob]));
    if (signature !== lastContent) {
      if (lastContent && owner === 'this-device')
        window.dispatchEvent(new Event('desk-device-edit'));
      lastContent = signature;
      surface?.set(displayed, undefined, design);
      onMedia?.(displayed);
      root.classList.toggle(
        'nf-media',
        displayed.some((f) => mediaKind(f.type) !== 'file')
      );
    }
    if (surface && remote)
      for (const f of displayed) {
        if (
          !f.blob &&
          !previews.has(f.id) &&
          mediaKind(f.type) !== 'file' &&
          f.size <= 4194304
        ) {
          try {
            const blob = await bytes(f);
            if (disposed || turn !== version) return;
            previews.set(f.id, blob);
            f.blob = blob;
            surface.set(displayed, undefined, design);
          } catch {
            status.textContent = 'Open online to load this preview.';
          }
        }
      }
    if (!all.size && isPocket)
      add(
        list,
        'small',
        'Drop a file here to keep a reusable copy on this device.'
      );
    for (const f of all.values()) {
      const row = add(list, 'div', '', 'nf-item');
      const main = btn(row, f.name, () => options(f), 'file', true);
      if (
        isPocket &&
        f.blob &&
        /^image\/(png|jpeg|webp|gif|avif)$/i.test(f.type)
      ) {
        const image = add(main, 'img');
        image.alt = '';
        image.src = URL.createObjectURL(f.blob);
        urls.push(image.src);
        main.firstChild?.remove();
      }
      const label = add(main, 'span', f.name);
      add(
        label,
        'small',
        (f.size < 1048576
          ? Math.ceil(f.size / 1024) + ' KB'
          : (f.size / 1048576).toFixed(1) + ' MB') +
          ' · ' +
          (busy.has(f.id)
            ? 'Uploading…'
            : f.pending
              ? 'Upload pending'
              : f.cloud
                ? 'Synced'
                : 'On this device')
      );
      btn(row, 'File options', () => options(f), 'more', true);
      if (!busy.has(f.id))
        btn(row, 'Remove ' + f.name, () => run(() => remove(f)), 'close', true);
    }
  }
  async function refresh(retry = true) {
    await draw();
    if (!remote || disposed) return;
    try {
      const token = ++refreshTurn;
      const result = await remote('fileList', {});
      if (disposed || token !== refreshTurn) return;
      cloud = result.files || [];
      const rows = await read(k);
      for (const f of rows) {
        if (disposed) return;
        if (
          token === refreshTurn &&
          f.cloud &&
          !cloud.some((r) => r.id === f.id)
        )
          await updateFile(f);
        else if (f.pending && retry) await upload(f);
      }
      await draw();
    } catch {
      status.textContent =
        'Showing files on this device. Reopen online to refresh.';
    }
  }
  const online = () => void run(() => refresh());
  const linked = (event: Event) => {
    if ((event as CustomEvent).detail === id) void draw();
  };
  window.addEventListener('board-media', linked);
  window.addEventListener('online', online);
  online();
  return () => {
    disposed = true;
    surface?.dispose();
    host.removeEventListener('reading', mode);
    host.removeEventListener('note-design', refreshDesign);
    previews.clear();
    release();
    root.remove();
    window.removeEventListener('board-media', linked);
    window.removeEventListener('online', online);
    drop.removeEventListener('dragover', dropHandler);
    drop.removeEventListener('drop', dropHandler);
    drop.removeEventListener('dragleave', leave);
    drop.removeEventListener('paste', paste);
  };
}

export async function receive({
  name,
  mime,
  bytes
}: {
  name: string;
  mime: string;
  bytes: string;
}) {
  if (
    typeof name !== 'string' ||
    typeof mime !== 'string' ||
    typeof bytes !== 'string' ||
    bytes.length > 27962028
  )
    throw Error('Invalid attachment.');
  const blob = new Blob(
    [Uint8Array.from(atob(bytes), (c) => c.charCodeAt(0))],
    { type: mime.slice(0, 100) }
  );
  await insert(key('device', 'pocket'), {
    id: '',
    name: safeName(name),
    type: blob.type || 'application/octet-stream',
    size: blob.size,
    blob
  });
}

// The bridge transfers one attachment at a time. Pocket and account files
// are outside its scope, including when both belong to the same user.
type LocalTransfer = { id: string; name: string; type: string; bytes: string };
export async function inventory(owner: string) {
  const result: Record<string, string[]> = {};
  for (const [k, items] of await entries<string, Entry[]>(db())) {
    if (!k.startsWith(owner + ':')) continue;
    const id = k.slice(owner.length + 1);
    if (!/^[a-f0-9-]{36}$/i.test(id)) continue;
    const ids = items.filter((f) => f.blob && !f.cloud).map((f) => f.id);
    if (ids.length) result[id] = ids.sort();
  }
  return result;
}
export async function localTransfer(
  owner: string,
  id: string,
  fileId: string
): Promise<LocalTransfer> {
  const f = (await read(key(owner, id))).find((f) => f.id === fileId);
  if (!f?.blob || f.cloud) throw Error('Attachment changed. Try again.');
  return { id: f.id, name: f.name, type: f.type, bytes: await encode(f.blob) };
}
export async function applyTransfer(
  owner: string,
  id: string,
  fileId: string,
  f?: LocalTransfer
) {
  if (!/^[a-f0-9-]{36}$/i.test(fileId) || !/^[a-f0-9-]{36}$/i.test(id))
    throw Error('Invalid attachment');
  const k = key(owner, id);
  if (!f)
    await update<Entry[]>(
      k,
      (items = []) => items.filter((v) => v.id !== fileId),
      db()
    );
  else if (!(await read(k)).some((v) => v.id === fileId)) {
    if (
      f.id !== fileId ||
      typeof f.bytes !== 'string' ||
      f.bytes.length > 27962028 ||
      typeof f.type !== 'string' ||
      typeof f.name !== 'string'
    )
      throw Error('Invalid attachment');
    const blob = new Blob(
      [Uint8Array.from(atob(f.bytes), (c) => c.charCodeAt(0))],
      { type: f.type.slice(0, 100) }
    );
    await insert(
      k,
      {
        id: fileId,
        name: safeName(f.name),
        type: blob.type,
        size: blob.size,
        blob
      },
      true
    );
  }
  if (typeof window !== 'undefined')
    window.dispatchEvent(new CustomEvent('board-media', { detail: id }));
}
export async function mirrorFiles(
  install: string,
  ids: string[],
  remote: Record<string, string[]>,
  send: (
    data: object
  ) => Promise<{ file?: LocalTransfer; ok?: boolean } | undefined>
) {
  const owner = 'this-device',
    journal = 'linked-files:' + install;
  const prev = (await get<Record<string, string[]>>(journal, db())) || {};
  const local = await inventory(owner),
    next: Record<string, string[]> = {};
  for (const id of ids) {
    const onDesk = new Set(local[id]),
      onToolbar = new Set(remote[id]);
    for (const fileId of new Set([...onDesk, ...onToolbar])) {
      const wasShared = prev[id]?.includes(fileId);
      if (onDesk.has(fileId) !== onToolbar.has(fileId)) {
        if (onDesk.has(fileId)) {
          if (wasShared) await applyTransfer(owner, id, fileId);
          else if (
            !(
              await send({
                id,
                fileId,
                put: await localTransfer(owner, id, fileId)
              })
            )?.ok
          )
            throw Error('Could not copy attachment to Sticky Notes.');
        } else {
          if (wasShared) {
            if (!(await send({ id, fileId, remove: true }))?.ok)
              throw Error('Could not remove attachment.');
          } else {
            const f = (await send({ id, fileId }))?.file;
            if (!f) throw Error('Could not load attachment from Sticky Notes.');
            await applyTransfer(owner, id, fileId, f);
          }
        }
        if (wasShared) continue;
      }
      (next[id] ??= []).push(fileId);
    }
  }
  await set(journal, next, db());
}
export async function localMedia(owner: string, id: string) {
  return read(key(owner, id));
}
export async function addLocal(
  owner: string,
  id: string,
  file: Blob,
  name: string,
  source?: string
) {
  await insert(key(owner, id), {
    id: '',
    name: safeName(name),
    blob: file,
    type: file.type || 'application/octet-stream',
    size: file.size,
    source
  });
}
export async function copyLocal(owner: string, from: string, to: string) {
  const items = await localMedia(owner, from);
  for (const f of items) if (f.blob) await insert(key(owner, to), f, true);
}
export async function pageMedia(owner: string, id: string) {
  const rows = await localMedia(owner, id);
  let budget = 20 * 1048576;
  return Promise.all(
    rows.map(async (f) => ({
      id: f.id,
      name: f.name,
      type: f.type,
      size: f.size,
      source: f.source,
      bytes:
        f.blob &&
        ['image', 'video', 'audio'].includes(mediaKind(f.type)) &&
        f.size <= budget &&
        (budget -= f.size) >= 0
          ? await encode(f.blob)
          : undefined
    }))
  );
}
