export { focusWriting } from './noteWriting';
export {
  mountSurface,
  applyDesign,
  texture,
  writingPosition,
  watchWriting
} from './noteCanvas';
import handwriting from './kalam.woff2';
import { quickTitle } from './noteTitles';
export { shortLabel, quickTitle } from './noteTitles';

export type NoteStyle = { font?: string; size?: string };
type Paper = NoteStyle & {
  text: string;
  title?: string;
  suggestion?: string;
  tone: number;
  link?: { origin: string } | null;
};
const fonts = [
  ['clean', 'Clean', '"Segoe UI", system-ui, sans-serif'],
  ['hand', 'Handwritten', 'ToolsKalam, cursive'],
  ['serif', 'Serif', 'Georgia, serif'],
  ['mono', 'Mono', 'Consolas, monospace']
];
const sizes = ['small', 'regular', 'large'];
// The North Ridge demo, Desk, extensions and image exports share the same pairs.
export const noteTones = [
  { name: 'Honey', band: '#ffd160', paper: '#fff0b5', ink: '#332a13' },
  { name: 'Mint', band: '#78d7a4', paper: '#d5f5df', ink: '#153d2d' },
  { name: 'Sky', band: '#89bffd', paper: '#daecff', ink: '#183551' },
  { name: 'Rose', band: '#fa9fb1', paper: '#ffe0e6', ink: '#502031' },
  { name: 'Lilac', band: '#b69aef', paper: '#e8e1ff', ink: '#342053' },
  { name: 'Peach', band: '#ffa863', paper: '#ffe0be', ink: '#4d2b13' }
];
export function notePaint(tone = 0) {
  const { band, paper, ink } = noteTones[tone] || noteTones[0];
  return {
    '--spot': band,
    '--paper': paper,
    '--ink': ink
  } as import('react').CSSProperties;
}
let face: Promise<unknown> | undefined;
function loadFont() {
  if (!face) {
    // Extension builds embed the font. Desk serves a hashed offline asset.
    const binary = handwriting.startsWith('data:')
      ? Uint8Array.from(atob(handwriting.split(',')[1]), (c) => c.charCodeAt(0))
      : 'url("' + handwriting + '")';
    const kalam = new FontFace('ToolsKalam', binary);
    document.fonts.add(kalam);
    face = kalam.load().catch(() => undefined);
  }
  return face;
}
export function typography(note: NoteStyle) {
  const font = fonts.find((f) => f[0] === note.font) || fonts[0];
  if (font[0] === 'hand') void loadFont();
  const fontSize =
    ([14, 16, 19][sizes.indexOf(note.size || '')] || 16) +
    (font[0] === 'hand' ? 2 : 0);
  return {
    fontFamily: font[2],
    fontSize,
    lineHeight: Math.round(fontSize * 1.6) + 'px'
  };
}
export function styleEditor(el: HTMLElement, n: NoteStyle) {
  const t = typography(n);
  Object.assign(el.style, { ...t, fontSize: t.fontSize + 'px' });
  el.style.setProperty('--rule', t.lineHeight);
}
export function autoName(note: Paper) {
  return (
    note.suggestion ||
    (note.link ? new URL(note.link.origin).host : quickTitle(note.text))
  );
}
export type TrashEntry = {
  id: string;
  title: string;
  text: string;
  tone: number;
  board: string;
  scope: string;
  until: number;
  synced: boolean;
  files: number;
};
export function trashList(
  host: HTMLElement,
  entries: TrashEntry[],
  act: (items: TrashEntry[], purge: boolean) => Promise<void>,
  mixed = false
) {
  const selected = new Set<string>();
  let source = 'All',
    search = '';
  const add = <K extends keyof HTMLElementTagNameMap>(
    at: HTMLElement,
    k: K,
    value = '',
    cls = ''
  ) => {
    const el = document.createElement(k);
    el.className = cls;
    el.textContent = value;
    at.append(el);
    return el;
  };
  host.replaceChildren();
  host.classList.add('nt-bin');
  const tools = add(host, 'div', '', 'bin-tools');
  const body = add(host, 'div');
  const button = (
    at: HTMLElement,
    label: string,
    click: () => void,
    cls = ''
  ) => {
    const b = add(at, 'button', label, cls);
    b.type = 'button';
    b.onclick = click;
    return b;
  };
  let busy = false;
  async function run(items: TrashEntry[], purge = false) {
    if (!items.length || busy) return;
    const synced = items.some((n) => n.synced);
    if (
      purge &&
      !confirm(
        'Permanently delete ' +
          (items.length === 1
            ? '“' + items[0].title + '”'
            : items.length + ' notes') +
          ' and their files' +
          (synced ? ' on all synced devices' : ' on this device') +
          '? This cannot be undone.'
      )
    )
      return;
    busy = true;
    host.inert = true;
    try {
      await act(items, purge);
    } finally {
      host.inert = false;
      busy = false;
    }
  }
  if (mixed) {
    const input = add(tools, 'input');
    input.type = 'search';
    input.placeholder = 'Search Trash';
    input.setAttribute('aria-label', 'Search Trash');
    input.oninput = () => {
      search = input.value.trim().toLowerCase();
      selected.clear();
      draw();
    };
    for (const label of ['All', 'Device', 'Synced']) {
      const b = button(tools, label, () => {
        source = label;
        selected.clear();
        draw();
      });
      b.dataset.source = label;
    }
  }
  function draw() {
    body.replaceChildren();
    tools
      .querySelectorAll<HTMLButtonElement>('button')
      .forEach((b) =>
        b.setAttribute('aria-pressed', String(b.dataset.source === source))
      );
    const rows = entries
      .filter(
        (n) =>
          (source === 'All' || n.synced === (source === 'Synced')) &&
          [n.title, n.scope, n.text, n.board]
            .join(' ')
            .toLowerCase()
            .includes(search)
      )
      .sort((a, b) => b.until - a.until);
    if (!rows.length) {
      add(
        body,
        'div',
        entries.length ? 'No matching notes' : 'Trash is empty',
        'bin-empty'
      );
      return;
    }
    const bar = add(body, 'div', '', 'bin-tools');
    const select = button(bar, 'Select all', () => {
      if (selected.size === rows.length) selected.clear();
      else rows.forEach((n) => selected.add(n.id));
      draw();
    });
    const count = add(bar, 'span');
    const chosen = () => rows.filter((n) => selected.has(n.id));
    const restore = button(bar, 'Restore', () => void run(chosen()));
    const purge = button(
      bar,
      '',
      () => void run(selected.size ? chosen() : rows, true),
      'bin-delete'
    );
    function update() {
      count.textContent = selected.size
        ? selected.size + ' selected'
        : rows.length + (rows.length === 1 ? ' note' : ' notes');
      restore.hidden = !selected.size;
      select.textContent =
        selected.size === rows.length ? 'Deselect all' : 'Select all';
      purge.textContent = selected.size
        ? 'Delete forever'
        : rows.length === entries.length
          ? 'Empty Trash'
          : 'Delete results';
    }
    for (const n of rows) {
      const row = add(body, 'div', '', 'bin-row');
      const check = add(row, 'input');
      check.type = 'checkbox';
      check.checked = selected.has(n.id);
      check.setAttribute('aria-label', 'Select ' + n.title);
      check.onchange = () => {
        if (check.checked) selected.add(n.id);
        else selected.delete(n.id);
        update();
      };
      const thumb = add(row, 'span', '', 'bin-paper');
      const tone = noteTones[n.tone] || noteTones[0];
      thumb.style.backgroundColor = tone.paper;
      thumb.style.borderTopColor = tone.band;
      const copy = add(row, 'div', '', 'bin-copy');
      add(copy, 'strong', n.title).dir = 'auto';
      if (n.text && n.title !== n.text) add(copy, 'div', n.text).dir = 'auto';
      const days = Math.max(0, Math.ceil((n.until - Date.now()) / 86400000));
      add(
        copy,
        'small',
        [
          n.synced ? 'Synced' : 'Device',
          n.board,
          n.scope,
          n.files ? n.files + (n.files === 1 ? ' file' : ' files') : ''
        ]
          .filter(Boolean)
          .join(' · ')
      );
      add(
        copy,
        'small',
        new Date(n.until - 30 * 86400000).toLocaleDateString() +
          ' · ' +
          (days
            ? days + (days === 1 ? ' day left' : ' days left')
            : 'Expires today')
      );
      const actions = add(row, 'div', '', 'bin-actions');
      for (const [label, path, permanent] of [
        ['Restore', 'M4 11a8 8 0 1 1 2 7M4 5v6h6M12 8v5l3 1', false],
        [
          'Delete forever',
          'M3 6h18M9 6V3h6v3m-10 0 1 15h12l1-15M10 10v7m4-7v7',
          true
        ]
      ] as const) {
        const b = button(
          actions,
          '',
          () => void run([n], permanent),
          permanent ? 'bin-delete' : ''
        );
        b.title = label;
        b.setAttribute('aria-label', label);
        b.innerHTML = menuIcon(path);
      }
    }
    update();
  }
  draw();
}

export function name(note: Paper) {
  return note.title || autoName(note);
}
const sheetCSS = `
.nt-sheet {font:14px/1.45 "Segoe UI",system-ui,sans-serif;position:fixed;inset:0;margin:auto;box-sizing:border-box;color:#242724;background:#fff;border:1px solid #dedfdc;border-radius:18px;padding:16px;width:min(348px,calc(100vw - 22px));max-height:calc(100dvh - 22px);box-shadow:0 12px 48px #12182430;pointer-events:auto;scrollbar-width:thin;text-align:start}
.nt-sheet::backdrop{background:#10182b54}
.nt-sheet *{box-sizing:border-box}
.nt-sheet .nt-line,.nt-sheet label,.nt-sheet button{display:flex;align-items:center;gap:8px}
.nt-sheet .nt-line{justify-content:space-between;flex-wrap:wrap}
.nt-sheet label{font:500 13px/1.4 system-ui;cursor:pointer;overflow-wrap:anywhere;margin:8px 0}
.nt-sheet input{width:16px;height:16px;accent-color:#485ac6;flex:none}
.nt-sheet button{cursor:pointer;justify-content:center;border:0;padding:6px 10px;background:transparent;color:inherit;font:600 13px/1.3 system-ui;min-height:34px;height:auto;border-radius:9px}
.nt-sheet button:hover{background:#78809b1c}
.nt-sheet button:focus-visible{outline:2px solid #5368ea;outline-offset:-2px}
.nt-sheet button[aria-pressed=true]{background:#e9edff;color:#283caa}
.nt-sheet .nt-option{width:100%;justify-content:space-between;font-size:16px;font-weight:500}
.nt-sheet .nt-primary{background:#4658c9;color:#fff}
.nt-sheet .nt-primary:hover{background:#3246bc}
.nt-sheet .nt-wide{width:100%;margin-top:6px}
.nt-sheet .nt-preview{margin:10px 0;padding:13px;border-radius:12px;max-height:110px;overflow:auto;white-space:pre-wrap;overflow-wrap:anywhere;color:#28251e}
.nt-sheet .nt-actions{display:flex;gap:6px;flex-wrap:wrap;margin-top:10px}
.nt-sheet .nt-share{display:grid;grid-template-columns:repeat(2,minmax(0,1fr))}
.nt-sheet .nt-share button:last-child:nth-child(odd){grid-column:1/-1}
.nt-sheet .nt-actions button{flex:auto;border:1px solid #8884}
.nt-sheet .nt-status{font-size:12px;display:block;margin-top:6px}
.nt-sheet .nt-caption{margin:12px 0 4px;font-size:12px;font-weight:600;opacity:.74}
.nt-sheet canvas{display:block;margin:auto;max-width:100%;height:auto;border-radius:9px}
.nt-sheet .nt-image{max-height:36dvh;overflow:auto;margin:10px 0}
@media(prefers-color-scheme:dark){.nt-sheet{background:#24252a;color:#f5f5f6;border-color:#45464a}.nt-sheet button[aria-pressed=true]{background:#393f67;color:#edf0ff}}
`;
function add<K extends keyof HTMLElementTagNameMap>(
  parent: HTMLElement,
  tag: K,
  text = '',
  cls = ''
) {
  const el = document.createElement(tag);
  el.className = cls;
  el.textContent = text;
  parent.append(el);
  return el;
}
function action(parent: HTMLElement, text: string, fn: () => void, cls = '') {
  const b = add(parent, 'button', text, cls);
  b.type = 'button';
  b.onclick = fn;
  return b;
}
function sheet(at: HTMLElement, label: string) {
  const dialog = document.createElement('dialog');
  dialog.className = 'nt-sheet';
  dialog.setAttribute('aria-label', label);
  const root = at.getRootNode();
  if (root instanceof ShadowRoot) root.append(dialog);
  else (at.closest('[role=dialog]') || at.ownerDocument.body).append(dialog);
  add(dialog, 'style', sheetCSS);
  const line = add(dialog, 'div', '', 'nt-line');
  add(line, 'strong', label);
  const x = action(line, '', () => dialog.close());
  x.setAttribute('aria-label', 'Close');
  x.innerHTML =
    '<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
  dialog.onclose = () => dialog.remove();
  dialog.onkeydown = (e) => e.stopPropagation();
  dialog.onclick = (e) => {
    if (e.target === dialog && !dialog.matches(':hover')) dialog.close();
  };
  dialog.showModal();
  return dialog;
}
export function chooseStyle(
  at: HTMLElement,
  note: Paper,
  defaults: NoteStyle,
  apply: (style: Required<NoteStyle>, asDefault: boolean) => void,
  settings = false,
  demo = false
) {
  const box = sheet(at, settings ? 'Default appearance' : 'Text style');
  const preview = add(
    box,
    'div',
    note.text || 'A little reminder for later.',
    'nt-preview'
  );
  preview.dir = 'auto';
  preview.style.background = noteTones[note.tone].paper;
  const value = { font: note.font || 'clean', size: note.size || 'regular' };
  const choices: (() => void)[] = [];
  function render() {
    styleEditor(preview, value);
    choices.forEach((fn) => fn());
  }
  void loadFont();
  for (const [id, label, family] of fonts) {
    const b = action(
      box,
      label,
      () => {
        value.font = id;
        render();
      },
      'nt-option'
    );
    b.style.fontFamily = family;
    const check = add(b, 'span');
    check.innerHTML =
      '<svg width="18" height="18" viewBox="0 0 24 24"><path d="m4 12 5 5L20 6" stroke="currentColor" stroke-width="2" fill="none"/></svg>';
    choices.push(() => {
      check.hidden = id !== value.font;
      b.setAttribute('aria-pressed', String(id === value.font));
    });
  }
  add(box, 'div', 'Size', 'nt-caption');
  const row = add(box, 'div', '', 'nt-actions');
  for (const size of sizes) {
    const b = action(row, size[0].toUpperCase() + size.slice(1), () => {
      value.size = size;
      render();
    });
    choices.push(() =>
      b.setAttribute('aria-pressed', String(value.size === size))
    );
  }
  const label = add(box, 'label');
  const checkbox = add(label, 'input');
  checkbox.type = 'checkbox';
  label.append('Default for new notes on this device');
  label.hidden = settings;
  if (settings || demo) label.style.display = 'none';
  const footer = add(box, 'div', '', 'nt-line');
  action(footer, settings || demo ? 'Reset' : 'Use default', () => {
    value.font = defaults.font || 'clean';
    value.size = defaults.size || 'regular';
    render();
  });
  action(
    footer,
    'Apply',
    () => {
      apply(value, settings || checkbox.checked);
      box.close();
    },
    'nt-primary'
  );
  render();
}
const optionIcons: Record<string, string> = {
  'Change placement':
    'M12 22s7-7.5 7-13a7 7 0 0 0-14 0c0 5.5 7 13 7 13ZM15 9a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  'Delete note': 'M3 6h18M9 6V3h6v3m-10 0 1 14h12l1-14M10 10v7m4-7v7',
  'Show on board': 'M3 3h7v9H3zM14 3h7v5h-7zM3 16h7v5H3zM14 12h7v9h-7z',
  'Move to board': 'M3 5h11v4H3zM3 13h7v6H3zM13 16h8m-3-3 3 3-3 3',
  'Share note':
    'M9 11l6-4m-6 6 6 4M9 12a3 3 0 1 0-6 0 3 3 0 1 0 6 0M21 5a3 3 0 1 0-6 0 3 3 0 1 0 6 0M21 19a3 3 0 1 0-6 0 3 3 0 1 0 6 0',
  Attachments:
    'M20 11 11 20A6 6 0 0 1 3 12L13 2a4 4 0 0 1 6 6L9 18a2 2 0 0 1-3-3L15 6',
  Pocket: 'M3 4h18v8a9 9 0 0 1-18 0zM8 10l4 4 4-4',
  Quick: 'M3 3h18v12l-6 6H3zM15 21v-6h6M7 8h9m-9 4h5',
  Page: 'M5 3h9l5 5v13H5ZM14 3v6h5M9 14h6m-6 3h4',
  Site: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM3 12h18M12 3q-8 9 0 18 8-9 0-18',
  Element: 'M3 9V3h6m6 0h6v6m-18 6v6h6m1-11 11 4-5 2-2 5z',
  'Use automatic title': 'M4 6V4h16v2M12 4v16M8 20h8',
  'Back up notes and local files': 'M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5',
  'Show on next visit': 'M4 17h16l-2-4V9a6 6 0 1 0-12 0v4ZM10 21h4',
  'Cancel next visit reminder':
    'M4 17h16l-2-4V9a6 6 0 1 0-12 0v4ZM10 21h4M3 3l18 18',
  'Remember this page': 'M6 3h12v18l-6-4-6 4z',
  'Forget page link': 'M6 3h12v18l-6-4-6 4zM3 3l18 18'
};
function menuIcon(path: string) {
  return (
    '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' +
    path +
    '"/></svg>'
  );
}
export function menu(
  at: HTMLElement,
  items: [string, () => void][],
  label = 'Note options',
  selected = ''
) {
  const dialog = sheet(at, label);
  for (const [text, fn] of items) {
    const button = action(
      dialog,
      text,
      () => {
        dialog.close();
        fn();
      },
      'nt-wide'
    );
    button.style.justifyContent = 'flex-start';
    if (Object.hasOwn(optionIcons, text))
      button.insertAdjacentHTML('afterbegin', menuIcon(optionIcons[text]));
    if (text === 'Delete note') {
      button.style.color = 'light-dark(#ae2836,#ff9999)';
      button.style.borderTop = '1px solid #8883';
    }
    if (text === selected || text === 'Change placement') {
      button.insertAdjacentHTML(
        'beforeend',
        menuIcon(text === selected ? 'M4 12l5 5L20 6' : 'M9 6l6 6-6 6')
      );
      (button.lastElementChild as SVGElement).style.marginLeft = 'auto';
      if (text === selected) button.setAttribute('aria-pressed', 'true');
    }
  }
}
export function placement(
  at: HTMLElement,
  kind: string,
  choose: (type: string) => void
) {
  const names = ['Quick', 'Page', 'Site', 'Element'];
  menu(
    at,
    names.map((n) => [n, () => choose(n.toLowerCase())]),
    'Change placement',
    names.find((n) => n.toLowerCase() === kind)
  );
}

// Draw only sender-approved fields. Never rasterize the page or the editor.
function renderImage(n: Paper, title: string, source: string) {
  if (n.text.length > 6000) return null;
  const canvas = document.createElement('canvas'),
    ctx = canvas.getContext('2d')!;
  const style = typography(n);
  const lines: { text: string; font: string; y: number; rtl: boolean }[] = [];
  let y = 36;
  const segments = new Intl.Segmenter(undefined, { granularity: 'grapheme' });
  function wrap(input: string, font: string, height: number) {
    if (!input) return;
    ctx.font = font;
    for (const paragraph of input.split(/\r?\n/)) {
      const rtl = /^[^\p{L}]*[\p{Script=Arabic}\p{Script=Hebrew}]/u.test(
        paragraph
      );
      let text = '';
      const push = () => {
        lines.push({ text, font, y, rtl });
        y += height;
        text = '';
      };
      for (const word of paragraph.split(/(\s+)/)) {
        if (text && ctx.measureText(text + word).width > 476) push();
        if (ctx.measureText(word).width > 476) {
          for (const { segment } of segments.segment(word)) {
            if (text && ctx.measureText(text + segment).width > 476) push();
            text += segment;
          }
        } else text += word;
      }
      push();
    }
    y += 14;
  }
  wrap(title, 'bold 23px system-ui', 34);
  const bandHeight = title ? y - 4 : 9;
  if (title) y += 19;
  wrap(
    n.text,
    style.fontSize + 4 + 'px ' + style.fontFamily,
    (style.fontSize + 4) * 1.6
  );
  wrap(source, '15px system-ui', 24);
  if (y > 2000) return null;
  canvas.width = 1100;
  canvas.height = Math.ceil(Math.max(220, y + 25) * 2);
  ctx.scale(2, 2);
  ctx.fillStyle = noteTones[n.tone].paper;
  ctx.fillRect(0, 0, 550, canvas.height / 2);
  ctx.fillStyle = noteTones[n.tone].band;
  ctx.fillRect(0, 0, 550, bandHeight);
  ctx.fillStyle = noteTones[n.tone].ink;
  ctx.textBaseline = 'top';
  for (const line of lines) {
    ctx.font = line.font;
    ctx.direction = line.rtl ? 'rtl' : 'ltr';
    ctx.textAlign = 'start';
    ctx.fillText(line.text, line.rtl ? 513 : 37, line.y, 476);
  }
  canvas.setAttribute('aria-label', 'Note image preview');
  return canvas;
}
export function shareNote(at: HTMLElement, input: Paper) {
  const n = {
      ...input,
      text: input.text
        .replace(/\[\[media:(?:[\da-f-]{36}|\d+)\]\]/gi, '')
        .trim()
    },
    origin = n.link ? new URL(n.link.origin).origin : '';
  const dialog = sheet(at, 'Share a copy');
  const options = add(dialog, 'div');
  function option(label: string, checked: boolean) {
    const line = add(options, 'label');
    const b = add(line, 'input');
    b.type = 'checkbox';
    b.checked = checked;
    b.onchange = () => void preview();
    line.append(label);
    return b;
  }
  const include = option('Include title', !!n.title);
  const website = origin ? option('Include website · ' + origin, false) : null;
  const panel = add(dialog, 'div', '', 'nt-image');
  const buttons = add(dialog, 'div', '', 'nt-actions nt-share');
  const status = add(dialog, 'span', '', 'nt-status');
  status.setAttribute('role', 'status');
  let generation = 0;
  async function preview() {
    const serial = ++generation;
    buttons.replaceChildren();
    panel.replaceChildren();
    const title = include.checked ? name(n) : '',
      source = website?.checked ? origin : '';
    const text = [title, n.text, source].filter(Boolean).join('\n\n');
    if (!text.trim()) {
      status.textContent = 'Add text or include the title.';
      return;
    }
    status.textContent = '';
    if (n.font === 'hand') await loadFont();
    if (serial !== generation || !dialog.open) return;
    const image = renderImage(n, title, source);
    if (image) panel.append(image);
    else {
      add(panel, 'div', text, 'nt-preview').dir = 'auto';
      status.textContent =
        'Too long for a single image. Share the full text instead.';
    }
    const blob = image
      ? await new Promise<Blob | null>((resolve) => image.toBlob(resolve))
      : null;
    if (serial !== generation || !dialog.open) return;
    async function share(data: ShareData) {
      try {
        await navigator.share(data);
        dialog.close();
      } catch (e) {
        if ((e as Error).name !== 'AbortError')
          status.textContent = 'Save the image or copy the text instead.';
      }
    }
    if (blob) {
      const files = [
        new File([blob], 'sticky-note.png', { type: 'image/png' })
      ];
      if (
        typeof navigator.share === 'function' &&
        navigator.canShare?.({ files })
      )
        action(buttons, 'Share image', () => share({ files }), 'nt-primary');
      action(buttons, 'Save image', () => {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = 'sticky-note.png';
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 30000);
      });
    }
    if (typeof navigator.share === 'function')
      action(buttons, 'Share text', () => share({ text }));
    action(buttons, 'Copy text', async () => {
      try {
        await navigator.clipboard.writeText(text);
        status.textContent = 'Text copied';
      } catch {
        const field = add(panel, 'textarea');
        field.value = text;
        field.select();
        status.textContent = 'Copy the selected text.';
      }
    });
  }
  void preview();
}

import type { Design } from './noteCanvas';
export function customize(
  at: HTMLElement,
  design: Design,
  apply: (next: Design) => void
) {
  const d = sheet(at, 'Paper and reminders'),
    next = { ...design };
  add(
    d,
    'style',
    '.nt-sheet .np-input{width:100%;height:38px;border:1px solid #8993aa55;border-radius:9px;font:14px system-ui;padding:7px 10px;color:inherit;background:transparent}.nt-sheet .np-group{display:flex;flex-wrap:wrap;gap:4px}'
  );
  function choice(
    key: 'paper' | 'align' | 'repeat',
    label: string,
    values: string[]
  ) {
    add(d, 'div', label, 'nt-caption');
    const row = add(d, 'div', '', 'np-group');
    for (const v of values) {
      const name =
        v === 'plain'
          ? 'Boring'
          : v === 'rules'
            ? 'Ruled'
            : v[0].toUpperCase() + v.slice(1);
      const b = action(row, name, () => {
        Object.assign(next, { [key]: v });
        for (const item of row.children)
          item.setAttribute('aria-pressed', String(item === b));
      });
      b.setAttribute(
        'aria-pressed',
        String((design[key] || (key === 'paper' ? 'plain' : values[0])) === v)
      );
    }
  }
  choice('paper', 'Paper', ['rules', 'dots', 'grid', 'plain']);
  choice('align', 'Alignment', ['left', 'center', 'right']);
  add(d, 'div', 'Opacity', 'nt-caption');
  const alpha = add(d, 'input', '', 'np-input');
  alpha.type = 'range';
  alpha.min = '45';
  alpha.max = '100';
  alpha.value = String((design.alpha || 1) * 100);
  alpha.setAttribute('aria-label', 'Opacity');
  const lock = add(d, 'label');
  const locked = add(lock, 'input');
  locked.type = 'checkbox';
  locked.checked = !!design.locked;
  lock.append('Lock note text');
  const tags = add(d, 'input', '', 'np-input');
  tags.placeholder = 'Tags, separated by commas';
  tags.maxLength = 180;
  tags.value = design.tags || '';
  tags.setAttribute('aria-label', 'Tags');
  add(d, 'div', 'Reminder · local time', 'nt-caption');
  const when = add(d, 'input', '', 'np-input');
  when.type = 'datetime-local';
  when.setAttribute('aria-label', 'Reminder time');
  if (design.remind) {
    const dt = new Date(design.remind);
    when.value = new Date(+dt - dt.getTimezoneOffset() * 60000)
      .toISOString()
      .slice(0, 16);
  }
  choice('repeat', 'Repeat', ['once', 'daily', 'weekly']);
  const line = add(d, 'label'),
    sound = add(line, 'input');
  sound.type = 'checkbox';
  sound.checked = !!design.sound;
  line.append('Notification sound');
  const actions = add(d, 'div', '', 'nt-actions');
  action(actions, 'Clear reminder', () => {
    when.value = '';
  });
  action(
    actions,
    'Apply',
    async () => {
      const remind = when.value ? new Date(when.value).getTime() : 0;
      if (
        remind &&
        location.protocol !== 'chrome-extension:' &&
        typeof Notification !== 'undefined' &&
        Notification.permission === 'default'
      )
        await Notification.requestPermission().catch(() => {});
      apply({
        ...next,
        tags: tags.value.trim(),
        alpha: +alpha.value / 100,
        locked: locked.checked,
        remind,
        sound: sound.checked
      });
      d.close();
    },
    'nt-primary'
  );
}
