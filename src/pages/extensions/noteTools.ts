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
const papers = ['#fff1bb', '#d5f5df', '#daecff', '#ffe0e6'];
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
  else (at.closest('[role=dialog]') || document.body).append(dialog);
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
  preview.style.background = papers[note.tone];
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
export function menu(at: HTMLElement, items: [string, () => void][]) {
  const dialog = sheet(at, 'Note options');
  for (const [text, fn] of items)
    action(
      dialog,
      text,
      () => {
        dialog.close();
        fn();
      },
      'nt-wide'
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
  ctx.fillStyle = papers[n.tone];
  ctx.fillRect(0, 0, 550, canvas.height / 2);
  ctx.fillStyle = ['#ffca43', '#78d7a4', '#89bffd', '#fa9fb1'][n.tone];
  ctx.fillRect(0, 0, 550, 9);
  ctx.fillStyle = '#28251e';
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
  const n = { ...input },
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
