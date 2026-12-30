import {
  linkCSS,
  linkCard,
  web,
  describeLink,
  linkEditor,
  allowPaste,
  type Links,
  type Appearance
} from './noteLinks';
import { linkKey } from './noteLinkKeys';
import { mountWriting, focusWriting } from './noteWriting';
import { noteLines } from './noteMarkup';
// Shared by the extension's isolated page, floating window and Desk.
// The text remains plain text for older clients. No user markup is inserted as HTML.
export type Medium = {
  id: string;
  name: string;
  type: string;
  size: number;
  blob?: Blob;
  source?: string;
};
export type Design = {
  links?: Links;
  paper?: string;
  align?: 'left' | 'center' | 'right';
  alpha?: number;
  locked?: boolean;
  tags?: string;
  remind?: number;
  repeat?: string;
  sound?: boolean;
  width?: number;
  height?: number;
};
const glyph = {
  read: 'M2 12Q12 -3 22 12Q12 27 2 12ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  edit: 'M4 16 16 4l4 4L8 20l-5 1zM14 6l4 4',
  plus: 'M5 12h14M12 5v14',
  minus: 'M5 12h14',
  fit: 'M8 4H4v4m12-4h4v4M4 16v4h4m8 0h4v-4',
  width: 'M3 4v16m18-16v16M6 12h12m-9-3-3 3 3 3m6-6 3 3-3 3',
  one: 'M4 9l3-3v12m5-8v.1m0 4v.1M16 9l3-3v12',
  expand: 'M4 10V4h6m4 0h6v6M4 14v6h6m4 0h6v-6',
  back: 'm14 6-6 6 6 6',
  next: 'm10 6 6 6-6 6',
  close: 'M6 6l12 12M18 6 6 18',
  check: 'M4 4h16v16H4zM8 12l3 3 5-6',
  mark: 'm5 13 9-10 6 6-10 9zM3 21h18M5 14l-2 4h5',
  link: 'M10 7l2-2a5 5 0 0 1 7 7l-2 2M7 10l-2 2a5 5 0 0 0 7 7l2-2M8 16l8-8',
  title: 'M4 7V4h16v3M12 4v16m-4 0h8',
  play: 'M7 4v16l13-8z',
  photo: 'M3 5h18v14H3zM3 16l5-5 4 4 3-3 6 6M15 9h.1'
};
function node<K extends keyof HTMLElementTagNameMap>(
  p: HTMLElement,
  t: K,
  c = '',
  v = ''
) {
  const x = p.ownerDocument.createElement(t);
  x.className = c;
  x.textContent = v;
  p.append(x);
  return x;
}
function tool(
  p: HTMLElement,
  i: keyof typeof glyph,
  title: string,
  fn: () => unknown
) {
  const b = node(p, 'button', 'ns-btn');
  b.type = 'button';
  b.title = title;
  b.setAttribute('aria-label', title);
  b.innerHTML =
    '<svg aria-hidden="true" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="' +
    glyph[i] +
    '"/></svg>';
  b.onclick = (e) => {
    e.stopPropagation();
    fn();
  };
  return b;
}
export const surfaceCSS =
  linkCSS +
  `
.ns-sheet{min-width:0;display:flex;flex-direction:column;gap:6px;color:#30291e;position:relative;line-height:1.48}
.ns-sheet[hidden],.ns-hide{display:none!important}
.ns-sheet *{box-sizing:border-box}.ns-inline [hidden]{display:none!important}
.ns-text{white-space:pre-wrap;overflow-wrap:anywhere}
.ns-source,.ns-write[hidden]{display:none!important}
.ns-write{min-width:0;white-space:pre-wrap;overflow-wrap:anywhere;overflow:auto;cursor:text;outline:none;scrollbar-width:thin;user-select:text;box-sizing:border-box}
.ns-write:empty::before{content:attr(data-hint);opacity:.62;pointer-events:none}
.ns-write strong{font-weight:700}
.ns-write .ns-edit-check{display:inline-block;position:relative;vertical-align:-2px;overflow:hidden;white-space:nowrap;width:15px;height:15px;margin-right:7px;border-radius:4px;border:1.4px solid #55452e85;background:#ffffff59;color:transparent;cursor:pointer;box-sizing:border-box;user-select:none}
.ns-write .ns-edit-check:hover{border-color:#685735}
.ns-write .ns-edit-check[aria-checked=true]{background:#3f56bb;border-color:#3f56bb}
.ns-write .ns-edit-check[aria-checked=true]::after{content:"";position:absolute;top:1px;left:4px;width:4px;height:8px;border:solid white;border-width:0 2px 2px 0;transform:rotate(45deg)}
.ns-inline button.ns-btn[aria-pressed=true]:not(:first-child){background:#44321122;box-shadow:inset 0 0 0 1px #44321132}
.ns-inline button.ns-btn[aria-label="Highlight selection"][aria-pressed=true]{background:#ffbd368c}
.ns-text mark,.ns-write mark{background:#ffc54099;color:inherit;border-radius:3px}
.ns-sheet .ns-tick{display:flex;align-items:baseline;gap:7px;cursor:pointer;font:inherit;margin:0}
.ns-sheet .ns-tick input{appearance:none;display:inline-grid;place-content:center;align-self:flex-start;flex:none;margin:calc((1lh - 15px)/2) 0 0;font:inherit;width:15px;height:15px;border-radius:4px;border:1.4px solid #55452e85;background:#ffffff59;cursor:pointer}
.ns-sheet .ns-tick input:enabled:hover{border-color:#685735;background:#ffffff9c}
.ns-sheet .ns-tick input:checked{background:#3f56bb;border-color:#3f56bb}
.ns-sheet .ns-tick input:checked:enabled:hover{background:#354aab}
.ns-sheet .ns-tick input:checked::after{content:"";width:4px;height:8px;border:solid white;border-width:0 2px 2px 0;transform:translateY(-1px) rotate(45deg)}
.ns-sheet .ns-tick input:focus-visible{outline:2px solid #3f56bb;outline-offset:2px}
@media(forced-colors:active){.ns-sheet .ns-tick input{appearance:auto}.ns-sheet .ns-tick input:checked::after{content:none}}
.ns-tick input:checked+span{text-decoration:line-through;opacity:.6}
.ns-frame{position:relative;border-radius:9px;overflow:hidden;min-width:0;background:#00000008;flex:none}
.ns-frame video,.ns-frame iframe,.ns-frame audio,.ns-frame canvas{display:block;width:100%;max-width:100%;border:0}
.ns-frame iframe{aspect-ratio:16/9;min-height:200px;min-width:200px;background:#10131d}
.ns-expanded .ns-frame iframe{height:100%}
.ns-expanded .ns-frame[data-kind=stream]{padding-top:42px;box-sizing:border-box}
.ns-sheet a.ns-watch{font:600 12px system-ui;align-self:flex-start;color:#31479e;text-decoration:none;padding:5px 0}
.ns-sheet a.ns-watch:hover{text-decoration:underline}
.ns-expanded .ns-overlay a.ns-watch{display:inline-flex;text-decoration:none;align-self:center;font:600 12px system-ui;color:white;padding:4px 8px}
.ns-sheet .ns-file{color:inherit;display:flex;align-items:center;gap:7px;width:100%;border:0;background:#ffffff50;cursor:pointer;border-radius:9px;text-align:left;padding:8px 10px;font:500 13px system-ui;overflow-wrap:anywhere}
.ns-file svg{width:16px;flex:none}
.ns-file:hover{background:#ffffff9a}
.ns-frame[data-kind=stream] .ns-overlay{top:0;bottom:auto}
.ns-frame video{max-height:68vh;background:#111}
.ns-view{width:100%;overflow:auto;scrollbar-width:thin;cursor:zoom-in;line-height:0}
.ns-view img{max-width:none!important;display:block;user-select:none;margin:auto;border-radius:0!important}
.ns-inline{display:flex;align-items:center;gap:2px;flex-wrap:wrap;flex-shrink:0}
.ns-inline button.ns-btn,.ns-overlay button.ns-btn,.ns-sheet button.ns-btn{border:0;display:inline-grid;place-items:center;width:29px;min-width:29px;height:29px;min-height:29px;padding:0;color:inherit;border-radius:7px;background:none;cursor:pointer;flex:none}
.ns-inline .ns-btn:hover,.ns-sheet .ns-btn:hover,.ns-overlay .ns-btn:hover{background:#90909038}
.ns-overlay{position:absolute;top:5px;right:5px;display:flex;align-items:center;border-radius:9px;padding:2px;background:#141929dd;color:white;font:600 11px system-ui;opacity:0;transition:opacity .12s;z-index:2}
.ns-frame:hover>.ns-overlay,.ns-overlay:focus-within,.ns-expanded .ns-overlay{opacity:1}
.ns-expanded{box-sizing:border-box;position:fixed;inset:0;width:100vw;height:100dvh;max-width:none;max-height:none;background:#10121b;color:white;border:none;margin:0;padding:8px;z-index:2147483647;pointer-events:auto}
.ns-expanded::backdrop{background:#10121b}
.ns-expanded .ns-frame,.ns-expanded .ns-view{height:100%!important;max-height:none!important}
.ns-expanded .ns-view{display:grid;align-items:center}
.ns-expanded .ns-frame canvas{width:auto;max-width:100%;height:calc(100% - 42px);object-fit:contain;margin:auto}
.ns-expanded .ns-frame video{max-height:100%;height:100%}
.ns-hint{font:12px/1.4 system-ui;padding:6px}
.ns-foot .ns-btn{background:none;border:0;cursor:pointer;color:inherit;display:grid;place-items:center;width:34px;height:34px}.ns-expanded .ns-foot .ns-btn:last-child{display:none}
.ns-foot{font:600 12px system-ui;display:flex;align-items:center;gap:6px;justify-content:center}
@media(hover:none){.ns-overlay{opacity:1;top:auto;bottom:4px}.ns-frame[data-kind=image]>.ns-overlay{position:static;justify-content:space-evenly;margin:4px auto 0;width:fit-content;max-width:100%;overflow:auto}.ns-expanded .ns-frame[data-kind=image] .ns-view{height:calc(100% - 48px)!important}.ns-overlay button.ns-btn{height:36px;width:36px}}
@media(prefers-reduced-motion:reduce){.ns-overlay{transition:none}}
`;
export function texture(d: Design = {}) {
  return d.paper === 'dots'
    ? 'radial-gradient(#43351128 1px,transparent 1px) 0 0/16px 16px'
    : d.paper === 'grid'
      ? 'linear-gradient(#46362511 1px,transparent 1px) 0 0/20px 20px,linear-gradient(90deg,#46362511 1px,transparent 1px) 0 0/20px 20px'
      : d.paper === 'rules'
        ? 'repeating-linear-gradient(transparent 0 calc(1lh - 1px), var(--ruling, #57391421) calc(1lh - 1px) 1lh)'
        : 'none';
}
export function applyDesign(el: HTMLElement, d: Design = {}) {
  el.style.background = texture(d);
  el.dataset.paper = d.paper || 'plain';
  if (d.paper === 'rules') {
    el.style.backgroundOrigin = 'content-box';
    el.style.backgroundAttachment = 'local';
    el.style.backgroundRepeat = 'no-repeat';
  }
  el.style.textAlign = d.align || 'left';
}
declare const __NOTE_PLAYER__: string;
function timestamp(v: string) {
  const t = /^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s?)?$/i.exec(v);
  return t
    ? Math.min(
        9999999,
        Number(t[1] || 0) * 3600 + Number(t[2] || 0) * 60 + Number(t[3] || 0)
      )
    : 0;
}
function previewLink(
  root: HTMLElement,
  u: URL,
  scope: string,
  close: () => void
) {
  const { youtube, vimeo, kind, title } = describeLink(u);
  if (youtube || vimeo) {
    const start = timestamp(
      u.searchParams.get('start') ||
        u.searchParams.get('t') ||
        u.hash.replace(/^#(?:t=)?/, '')
    );
    const box = node(root, 'div', 'ns-frame');
    box.dataset.kind = 'stream';
    const link = node(
      root,
      'a',
      'ns-watch',
      youtube ? 'Open on YouTube' : 'Open on Vimeo'
    );
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.href = u.href;
    if (!navigator.onLine) {
      if (!box.querySelector('.ns-hint'))
        node(box, 'div', 'ns-hint', 'Offline. Reconnect and try again.');
      return () => {};
    }
    box.querySelector('.ns-hint')?.remove();
    if (box.clientWidth < 350 || box.closest('.nw-Board')) {
      enlarge(box, () => {});
      const tools = box.querySelector('.ns-overlay');
      if (tools) tools.prepend(link.cloneNode(true));
    }
    const frame = node(box, 'iframe');
    frame.title = youtube ? 'YouTube video' : 'Vimeo video';
    frame.allow = 'autoplay; encrypted-media; fullscreen; picture-in-picture';
    frame.allowFullscreen = true;
    frame.referrerPolicy = youtube
      ? 'no-referrer'
      : 'strict-origin-when-cross-origin';
    const origin =
      typeof __NOTE_PLAYER__ === 'string' ? __NOTE_PLAYER__ : location.origin;
    frame.src = youtube
      ? origin + '/extensions/sticky-player#' + youtube + '@' + start
      : 'https://player.vimeo.com/video/' +
        u.pathname.split('/').filter(Boolean).pop() +
        '?autoplay=1';
    const dialog = box.closest<HTMLDialogElement>('dialog.ns-expanded');
    dialog?.addEventListener('close', close, { once: true });
    return () => {
      frame.remove();
      dialog?.close();
    };
  }
  const file = { name: title, id: linkKey(u.href), size: 0 };
  if (kind === 'image')
    return renderMedium(root, { ...file, type: 'image/png' }, u.href, scope);
  if (kind === 'video') {
    const clean = renderMedium(
      root,
      { ...file, type: 'video/mp4' },
      u.href,
      scope
    );
    const video = root.querySelector('video');
    void video?.play().catch(() => {});
    return clean;
  }
  const loading = node(root, 'div', 'ns-hint', 'Loading PDF…');
  const abort = new AbortController();
  let dispose: (() => void) | undefined;
  const limit = 20 * 1024 * 1024;
  const timer = setTimeout(() => abort.abort(), 30000);
  async function loadPDF() {
    const result = await fetch(u.href, {
      signal: abort.signal,
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      redirect: 'error'
    });
    if (
      !result.ok ||
      !result.body ||
      Number(result.headers.get('content-length')) > limit
    )
      throw Error();
    const reader = result.body.getReader(),
      parts: Uint8Array<ArrayBuffer>[] = [];
    let size = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > limit) throw Error();
      parts.push(new Uint8Array(value));
    }
    const blob = new Blob(parts, { type: 'application/pdf' });
    if (!(await blob.slice(0, 1024).text()).includes('%PDF-')) throw Error();
    if (abort.signal.aborted || !root.isConnected) return;
    loading.remove();
    const url = URL.createObjectURL(blob);
    const clean = renderMedium(
      root,
      { ...file, size, type: 'application/pdf', blob },
      url,
      scope
    );
    dispose = () => {
      clean();
      URL.revokeObjectURL(url);
    };
  }
  void loadPDF()
    .catch(() => {
      abort.abort();
      loading.textContent = 'Preview unavailable. Open PDF in a new tab.';
    })
    .finally(() => clearTimeout(timer));
  return () => {
    clearTimeout(timer);
    abort.abort();
    dispose?.();
  };
}
type LinkContext = {
  scope: string;
  links?: Links;
  release: (fn: () => void) => void;
  edit?: (at: number, raw: string, url: string, appearance: Appearance) => void;
  counts: Map<string, number>;
};
export function formatted(
  root: HTMLElement,
  text: string,
  change?: (value: string) => void,
  start = 0,
  context?: LinkContext
) {
  const wrap = node(root, 'div', 'ns-text');
  let saved = text;
  noteLines(text).forEach(({ line, at: rawAt, source, flags }) => {
    const at = start + rawAt;
    function renderText(parent: HTMLElement, pos = 0, end = line.length) {
      while (pos < end) {
        const first = pos,
          offset = source[first],
          style = flags[offset];
        while (
          ++pos < end &&
          source[pos] === source[pos - 1] + 1 &&
          flags[source[pos]] === style
        ) {}
        const run = node(parent, 'span');
        run.dataset.source = String(start + offset);
        const mark = style & 1 ? node(run, 'mark') : run;
        const content = style & 2 ? node(mark, 'strong') : mark;
        content.textContent = line.slice(first, pos);
      }
    }
    const tick = line.match(/^(?:- )?\[([ xX])\] (.*)$/);
    let cursor = 0;
    function paragraph(from: number, to: number) {
      if (!line.slice(from, to).trim()) return;
      const p = node(wrap, 'div');
      p.dataset.at = String(start + source[from]);
      renderText(p, from, to);
    }
    for (const match of line.matchAll(/https?:\/\/\S+/gi)) {
      const raw = match[0],
        from = match.index!,
        pos = source[from],
        count = context?.counts.get(raw) ?? 0;
      context?.counts.set(raw, count + 1);
      if (tick || (from && !/\s/.test(line[from - 1])) || !web(raw)) continue;
      paragraph(cursor, from);
      linkCard(wrap, raw, {
        scope: context?.scope ?? '',
        style: context?.links?.[linkKey(raw, count)],
        release: context?.release ?? (() => {}),
        preview: (box, url, close) =>
          previewLink(box, url, context?.scope ?? '', close),
        change:
          context?.edit && text.slice(pos, pos + raw.length) === raw
            ? (next, style) => context.edit!(start + pos, raw, next, style)
            : undefined
      });
      cursor = from + raw.length;
    }
    if (cursor) {
      paragraph(cursor, line.length);
      return;
    }
    if (tick) {
      const label = node(wrap, 'label', 'ns-tick'),
        box = node(label, 'input');
      box.type = 'checkbox';
      box.checked = tick[1] !== ' ';
      box.disabled = !change;
      const prefix = line.length - tick[2].length;
      renderText(node(label, 'span'), prefix);
      const state = source[prefix - 3];
      box.onchange = () => {
        saved =
          saved.slice(0, state) +
          (box.checked ? 'x' : ' ') +
          saved.slice(state + 1);
        change?.(saved);
      };
    } else {
      const p = node(wrap, 'div');
      p.dataset.at = String(at);
      renderText(p);
      if (!line) p.append(root.ownerDocument.createElement('br'));
    }
  });
}
function enlarge(frame: HTMLElement, reset: () => void) {
  const anchor = frame.parentElement;
  if (!anchor) return;
  const placeholder = node(anchor, 'div');
  frame.before(placeholder);
  const dialog = node(
    frame.closest<HTMLElement>('[role=dialog],dialog') || anchor,
    'dialog',
    'ns-expanded'
  );
  dialog.append(frame);
  dialog.onclose = () => {
    placeholder.replaceWith(frame);
    dialog.remove();
    reset();
  };
  dialog.onkeydown = (e) => e.stopPropagation();
  const actions =
    frame.querySelector<HTMLElement>('.ns-overlay') ||
    node(frame, 'div', 'ns-overlay');
  const x = tool(actions, 'close', 'Close viewer', () => dialog.close());
  dialog.addEventListener('close', () => x.remove());
  dialog.showModal();
  x.focus();
  reset();
}
export function mediaKind(type: string) {
  return /^image\/(png|jpeg|gif|avif|webp|bmp)$/i.test(type)
    ? 'image'
    : /^video\/(mp4|webm|ogg|quicktime)$/i.test(type)
      ? 'video'
      : /^audio\//i.test(type)
        ? 'audio'
        : type === 'application/pdf'
          ? 'pdf'
          : 'file';
}
export function renderMedium(
  root: HTMLElement,
  f: Medium,
  url: string,
  saveKey: string,
  compact = false
) {
  const kind = mediaKind(f.type);
  const frame = node(root, 'div', 'ns-frame');
  frame.dataset.kind = kind;
  if (kind === 'image') {
    const view = node(frame, 'div', 'ns-view'),
      img = node(view, 'img');
    img.alt = f.name;
    img.draggable = false;
    const tools = node(frame, 'div', 'ns-overlay');
    let zoom = 0,
      mode = 'width',
      pan: { x: number; y: number; l: number; t: number } | undefined;
    const key = 'toolsome-view:' + saveKey + ':' + f.id;
    const privatePage = saveKey.startsWith('page:');
    if (!compact && !privatePage)
      try {
        const old = JSON.parse(localStorage.getItem(key) || 'null');
        if (old) {
          mode = old.mode;
          zoom = old.zoom;
        }
      } catch {
        /* storage disabled */
      }
    const redraw = () => {
      const full = !!frame.closest('.ns-expanded');
      const w = view.clientWidth || 300,
        h = full
          ? innerHeight - 16
          : compact
            ? 260
            : Math.max(
                120,
                innerHeight - (location.hash.startsWith('#float=') ? 68 : 160)
              );
      const natural = img.naturalWidth || w;
      const factor =
        mode === 'width'
          ? w / natural
          : mode === 'fit'
            ? Math.min(w / natural, h / (img.naturalHeight || h))
            : zoom || 1;
      img.style.width = Math.round(natural * factor) + 'px';
      view.style.maxHeight = h + 'px';
      view.style.cursor = natural * factor > w + 1 ? 'grab' : 'zoom-in';
      view.style.touchAction = natural * factor > w + 1 ? 'none' : 'pan-y';
      if (!compact && !privatePage)
        try {
          localStorage.setItem(key, JSON.stringify({ mode, zoom }));
        } catch {
          /* optional */
        }
    };
    const snapshot = () => ({
      mode,
      zoom,
      x: view.scrollLeft,
      y: view.scrollTop
    });
    type State = ReturnType<typeof snapshot>;
    const restore = (s: State) => {
      mode = s.mode;
      zoom = s.zoom;
      redraw();
      view.scrollTo(s.x, s.y);
    };
    const commit = (before: State, burst = false) => {
      redraw();
      const after = snapshot();
      if (before.mode === after.mode && before.zoom === after.zoom) return;
      frame.dispatchEvent(
        new CustomEvent('desk-image-zoom', {
          bubbles: true,
          composed: true,
          detail: {
            key,
            burst,
            before: () => restore(before),
            after: () => restore(after)
          }
        })
      );
    };
    const scale = (n: number, burst = false) => {
      const before = snapshot();
      zoom = Math.max(
        0.08,
        Math.min(8, (img.width / img.naturalWidth || 1) * n)
      );
      mode = 'zoom';
      commit(before, burst);
    };
    tool(tools, 'minus', 'Zoom out', () => scale(0.8));
    tool(tools, 'plus', 'Zoom in', () => scale(1.25));
    tool(tools, 'width', 'Fit width', () => {
      const before = snapshot();
      mode = 'width';
      commit(before);
    });
    tool(tools, 'fit', 'Fit note', () => {
      const before = snapshot();
      mode = 'fit';
      commit(before);
    });
    tool(tools, 'one', 'Actual size', () => {
      const before = snapshot();
      mode = 'zoom';
      zoom = 1;
      commit(before);
    });
    const toggle = () => {
      const dialog = frame.closest<HTMLDialogElement>('dialog.ns-expanded');
      if (dialog) dialog.close();
      else enlarge(frame, redraw);
    };
    tool(tools, 'expand', 'Expand image', toggle);
    view.ondblclick = toggle;
    view.onwheel = (e) => {
      if (
        !e.ctrlKey &&
        !frame.closest('.ns-expanded') &&
        !location.hash.startsWith('#float=')
      )
        return;
      e.preventDefault();
      scale(e.deltaY > 0 ? 0.88 : 1.14, true);
    };
    view.onpointerdown = (e) => {
      if (
        view.scrollWidth <= view.clientWidth &&
        view.scrollHeight <= view.clientHeight
      )
        return;
      view.setPointerCapture(e.pointerId);
      pan = {
        x: e.clientX,
        y: e.clientY,
        l: view.scrollLeft,
        t: view.scrollTop
      };
    };
    view.onpointermove = (e) => {
      if (pan) {
        view.scrollLeft = pan.l + pan.x - e.clientX;
        view.scrollTop = pan.t + pan.y - e.clientY;
      }
    };
    view.onlostpointercapture = () => {
      pan = undefined;
    };
    img.onload = redraw;
    img.onerror = () => {
      view.textContent = 'Image unavailable.';
    };
    img.referrerPolicy = 'no-referrer';
    img.src = url;
    const ro = new ResizeObserver(redraw);
    ro.observe(view);
    if (f.source && web(f.source)) {
      const link = node(root, 'a', 'ns-watch', 'Open source');
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.href = f.source;
    }
    return () => ro.disconnect();
  }
  if (kind === 'video' || kind === 'audio') {
    const media = node(frame, kind);
    media.controls = true;
    media.preload = 'metadata';
    media.src = url;
    media.onerror = () =>
      node(
        frame,
        'div',
        'ns-hint',
        url.startsWith('blob:')
          ? 'Playback unavailable. Download to open.'
          : 'Playback unavailable. Open video in a new tab.'
      );
    return () => {
      media.onerror = null;
      media.pause();
      media.removeAttribute('src');
      media.load();
    };
  }
  if (kind === 'pdf' && !saveKey.startsWith('page:')) {
    let disposed = false;
    let releasePdf: (() => void) | undefined;
    const base =
      location.protocol === 'chrome-extension:'
        ? location.origin + '/'
        : '/assets/';
    const load = async () => {
      const modulePath = base + 'sticky-pdf.mjs';
      const pdf = await import(/* @vite-ignore */ modulePath);
      if (disposed) return;
      pdf.GlobalWorkerOptions.workerSrc = base + 'sticky-pdf-worker.mjs';
      const loadingTask = pdf.getDocument({
        url,
        isEvalSupported: false,
        useSystemFonts: true
      });
      releasePdf = () => {
        void loadingTask.destroy().catch(() => {});
      };
      const doc = await loadingTask.promise;
      if (disposed) return;
      const canvas = node(frame, 'canvas'),
        bar = node(frame, 'div', 'ns-foot');
      let current = 1,
        working = false;
      const draw = async (n: number) => {
        if (working || n < 1 || n > doc.numPages) return;
        working = true;
        try {
          const page = await doc.getPage(n);
          const viewport = page.getViewport({
            scale: Math.min(
              2,
              1400 / page.getViewport({ scale: 1 }).width,
              2000 / page.getViewport({ scale: 1 }).height
            )
          });
          canvas.width = viewport.width;
          canvas.height = viewport.height;
          await page.render({ canvas, viewport }).promise;
          current = n;
          label.textContent = n + ' / ' + doc.numPages;
        } catch {
          if (!disposed) label.textContent = 'Page unavailable';
        } finally {
          working = false;
        }
      };
      tool(bar, 'back', 'Previous page', () => draw(current - 1));
      const label = node(bar, 'span');
      tool(bar, 'next', 'Next page', () => draw(current + 1));
      tool(bar, 'expand', 'Expand PDF', () => enlarge(frame, () => {}));
      await draw(1);
    };
    void load().catch(() =>
      node(
        frame,
        'div',
        'ns-hint',
        'Open PDF in the note editor or download it.'
      )
    );
    return () => {
      disposed = true;
      releasePdf?.();
    };
  }
  node(frame, 'small', 'ns-hint', f.name);
  return () => {};
}
export function mountSurface(
  host: HTMLElement,
  editor: HTMLTextAreaElement | null,
  scope: string,
  compact = false
) {
  const style = node(host, 'style', '', surfaceCSS);
  const bar = node(host, 'div', 'ns-inline');
  const surface = node(host, 'div', 'ns-sheet');
  const editorBox =
    editor?.closest<HTMLElement>('.MuiTextField-root') || editor;
  let files: Medium[] = [],
    release: (() => void)[] = [],
    reading = !editor,
    activated = false,
    plain = '',
    design: Design = {},
    change: ((text: string, design?: Design) => void) | undefined;
  const paper = host.closest<HTMLElement>(
    '#paper,.ns-paper,section[data-tone]'
  );
  function cleanup() {
    for (const fn of release) fn();
    release = [];
    surface.replaceChildren();
  }
  const toggle = editor
    ? tool(bar, 'read', 'Read note', () => {
        activated = true;
        if (host.closest('[data-inline]')) {
          host.dispatchEvent(
            new CustomEvent('finish-writing', { bubbles: true })
          );
          return;
        }
        reading = !reading;
        render();
        if (!reading) focusWriting(editor);
      })
    : null;
  function write(text: string) {
    if (!editor) {
      change?.(text);
      return;
    }
    const setter = Object.getOwnPropertyDescriptor(
      HTMLTextAreaElement.prototype,
      'value'
    )?.set;
    setter?.call(editor, text);
    editor.dispatchEvent(new Event('input', { bubbles: true }));
    plain = text;
  }
  let writing: ReturnType<typeof mountWriting> | undefined;
  function insert(value: string) {
    if (!editor || design.locked || writing?.insert(value)) return;
    const { selectionStart: a, selectionEnd: b } = editor;
    if (value === '[ ] ' && a && editor.value[a - 1] !== '\n')
      value = '\n' + value;
    const next = editor.value.slice(0, a) + value + editor.value.slice(b);
    if (next.length > 12000) return;
    write(next);
    reading = false;
    activated = true;
    render();
    focusWriting(editor, a + value.length);
  }
  if (editor && editorBox) {
    tool(bar, 'check', 'Add checklist item', () => insert('[ ] '));
    const mark = tool(
      bar,
      'mark',
      'Highlight selection',
      () => writing?.format(1)
    );
    const bold = tool(bar, 'title', 'Bold selection', () => writing?.format(2));
    writing = mountWriting(editor, editorBox, write, bold, mark);
    tool(bar, 'link', 'Insert link', () =>
      linkEditor(host, (href) => {
        if (editor.value.length + href.length + 2 > 12000) {
          node(host, 'div', 'ns-hint', 'Link too long for this note.');
          return;
        }
        allowPaste(host, scope, href);
        const start = editor.selectionStart,
          end = editor.selectionEnd;
        const prefix =
          writing?.active() || (start && editor.value[start - 1] !== '\n')
            ? '\n'
            : '';
        const suffix =
          writing?.active() ||
          (end < editor.value.length && editor.value[end] !== '\n')
            ? '\n'
            : '';
        insert(prefix + href + suffix);
        reading = !host.closest('[data-inline]');
        render();
      })
    );
  }
  function pasted(e: ClipboardEvent) {
    if (e.isTrusted)
      allowPaste(
        host,
        scope,
        e.clipboardData?.getData('text/plain').trim() || ''
      );
  }
  editor?.addEventListener('paste', pasted);
  writing?.field.addEventListener('paste', pasted);

  function render() {
    cleanup();
    const body = editor?.value ?? plain;
    const hasMedia = files.some((f) => mediaKind(f.type) !== 'file');
    const ref = !!editor && reading && hasMedia && !body.trim();
    paper?.classList.toggle('ns-reference', ref);
    if (editorBox) editorBox.classList.toggle('ns-hide', reading);
    if (editor) editor.readOnly = !!design.locked;
    if (toggle) {
      toggle.setAttribute('aria-pressed', String(reading));
      toggle.title = host.closest('[data-inline]')
        ? 'Done'
        : reading
          ? 'Edit content'
          : 'Read note';
      toggle.setAttribute('aria-label', toggle.title);
      toggle
        .querySelector('path')
        ?.setAttribute('d', reading ? glyph.edit : glyph.read);
      for (const b of Array.from(bar.querySelectorAll('button')).slice(1))
        b.hidden = reading || !!design.locked;
    }
    surface.hidden = !reading && !hasMedia;
    applyDesign(surface, design);
    if (editor) applyDesign(editor, design);
    if (writing) {
      writing.update(reading);
      applyDesign(writing.field, design);
    }
    if (editor) {
      const computed = getComputedStyle(editor);
      surface.style.fontFamily = computed.fontFamily;
      surface.style.fontSize = computed.fontSize;
      surface.style.lineHeight = computed.lineHeight;
    }
    if (
      reading &&
      !body.trim() &&
      !hasMedia &&
      !files.length &&
      (scope.startsWith('page:') || host.closest('.reader'))
    )
      node(
        surface,
        'div',
        'ns-hint',
        design.locked ? 'Text locked' : 'Click to write'
      );
    const used = new Set<number>();
    const show = (i: number) => {
      const f = files[i];
      if (!f || used.has(i)) return;
      used.add(i);
      if (
        (!f.blob || mediaKind(f.type) === 'file') &&
        (host.closest('.reader') || scope.startsWith('page:'))
      ) {
        const file = node(surface, 'button', 'ns-file');
        file.type = 'button';
        file.title = 'Manage in private editor';
        file.innerHTML =
          '<svg viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.7" fill="none"><path d="M5 3h9l5 5v13H5zM14 3v6h5M8 13h8M8 17h6"/></svg>';
        file.append(f.name);
        file.onclick = () =>
          surface.dispatchEvent(
            new CustomEvent('private-edit', { bubbles: true })
          );
        return;
      }
      if (!f.blob) {
        node(surface, 'div', 'ns-hint', f.name + ' · Open to load');
        return;
      }
      const url = URL.createObjectURL(f.blob);
      release.push(renderMedium(surface, f, url, scope, compact), () =>
        URL.revokeObjectURL(url)
      );
    };
    if (reading && body.trim()) {
      const context: LinkContext = {
        scope,
        links: design.links,
        counts: new Map(),
        release: (fn) => release.push(fn),
        edit:
          design.locked || (!editor && !change)
            ? undefined
            : (pos, raw, url, style) => {
                if ((editor?.value ?? plain) !== body) return;
                const end = pos + raw.length;
                let next = body.slice(0, pos) + url + body.slice(end);
                if (
                  !url &&
                  (!pos || body[pos - 1] === '\n') &&
                  body[end] === '\n'
                )
                  next = body.slice(0, pos) + body.slice(end + 1);
                if (next.length > 12000) {
                  node(
                    surface,
                    'div',
                    'ns-hint',
                    'Link too long for this note.'
                  );
                  return;
                }
                // Re-key duplicate links after removing or changing one occurrence.
                const before = new Map<string, number>(),
                  after = new Map<string, number>(),
                  links: Links = {};
                for (const m of body.matchAll(/https?:\/\/\S+/gi)) {
                  const value = m[0],
                    count = before.get(value) || 0;
                  before.set(value, count + 1);
                  const target = m.index === pos ? url : value;
                  if (!target) continue;
                  const idx = after.get(target) || 0;
                  after.set(target, idx + 1);
                  const preference =
                    m.index === pos
                      ? style
                      : design.links?.[linkKey(value, count)];
                  if (preference) links[linkKey(target, idx)] = preference;
                }
                if (Object.keys(links).length > 64) {
                  node(
                    surface,
                    'div',
                    'ns-hint',
                    'Up to 64 customized links per note.'
                  );
                  return;
                }
                design = { ...design, links };
                if (!editor) {
                  change?.(next, design);
                  return;
                }
                editor.value = next;
                plain = next;
                host.dispatchEvent(
                  new CustomEvent('note-links', {
                    bubbles: true,
                    detail: { text: next, links: design.links }
                  })
                );
                render();
              }
      };
      let start = 0;
      for (const token of body.matchAll(/\[\[media:([\da-f-]{36}|\d+)\]\]/gi)) {
        const i =
          token[1].length === 36
            ? files.findIndex((f) => f.id === token[1])
            : Number(token[1]) - 1;
        const before = start;
        if (token.index > before)
          formatted(
            surface,
            body.slice(before, token.index),
            design.locked || (!editor && !change)
              ? undefined
              : (changed) =>
                  write(
                    body.slice(0, before) + changed + body.slice(token.index)
                  ),
            before,
            context
          );
        if (files[i]) show(i);
        else
          node(
            surface,
            'div',
            'ns-hint',
            'Attachment unavailable on this device'
          );
        start = token.index + token[0].length;
      }
      const tail = body.slice(start);
      if (tail)
        formatted(
          surface,
          tail,
          design.locked || (!editor && !change)
            ? undefined
            : (changed) => write(body.slice(0, start) + changed),
          start,
          context
        );
    }
    files.forEach((f, i) => {
      if (
        mediaKind(f.type) !== 'file' ||
        compact ||
        (reading && (host.closest('.reader') || scope.startsWith('page:')))
      )
        show(i);
    });
  }
  function input() {
    if (reading) render();
    else if (writing?.active()) writing.update(false);
  }
  editor?.addEventListener('input', input);
  return {
    surface,
    bar,
    set(
      items: Medium[],
      text?: string,
      d?: Design,
      onChange?: (text: string, design?: Design) => void
    ) {
      files = items;
      plain = text ?? plain;
      design = d ?? design;
      change = onChange;
      if (editor && (scope.startsWith('page:') || host.closest('.reader')))
        reading = true;
      else if (editor && host.closest('[data-inline]')) reading = false;
      else if (!activated && editor)
        reading =
          !!design.locked ||
          (!editor.value.trim() &&
            files.some((f) => mediaKind(f.type) !== 'file')) ||
          (!editor.matches(':focus') &&
            !writing?.active() &&
            /\[.\] |https?:\/\/|==[\s\S]+?==|\*\*[\s\S]+?\*\*|\[\[media:/.test(
              editor.value
            ));
      render();
    },
    update(d: Design) {
      design = d;
      if (editor) {
        editor.readOnly = !!d.locked;
        applyDesign(editor, d);
      }
      applyDesign(surface, d);
      if (writing) {
        writing.update(reading);
        applyDesign(writing.field, d);
      }
      if (editor) {
        const t = getComputedStyle(editor);
        surface.style.fontFamily = t.fontFamily;
        surface.style.fontSize = t.fontSize;
        surface.style.lineHeight = t.lineHeight;
      }
    },
    insert,
    place(id: string) {
      insert('[[media:' + id + ']]');
    },
    forget(id: string) {
      if (editor && editor.value.includes('[[media:' + id + ']]'))
        write(editor.value.replaceAll('[[media:' + id + ']]', ''));
    },
    mode(read: boolean) {
      activated = true;
      reading = read;
      render();
    },
    read() {
      reading = true;
      activated = true;
      render();
    },
    dispose() {
      cleanup();
      writing?.dispose();
      editor?.removeEventListener('input', input);
      editor?.removeEventListener('paste', pasted);
      writing?.field.removeEventListener('paste', pasted);
      editorBox?.classList.remove('ns-hide');
      paper?.classList.remove('ns-reference');
      bar.remove();
      surface.remove();
      style.remove();
    }
  };
}

// Map a click in rendered text back to its source, including hidden formatting.
export function writingPosition(event: MouseEvent, text: string) {
  const el = event.target as HTMLElement;
  if (
    event.button !== 0 ||
    event.defaultPrevented ||
    event.ctrlKey ||
    event.shiftKey ||
    event.metaKey ||
    event.altKey ||
    el.closest(
      'button,input,textarea,label,video,audio,a,iframe,.ns-frame,.ns-view,dialog,.ns-overlay,[role=menu]'
    )
  )
    return null;
  const selection = el.ownerDocument.getSelection();
  if (selection && !selection.isCollapsed && selection.containsNode(el, true))
    return null;
  const line = el.closest<HTMLElement>('[data-at]');
  if (!line) return text.length;
  const at = Number(line.dataset.at);
  const p = el.ownerDocument.caretRangeFromPoint?.(
    event.clientX,
    event.clientY
  );
  if (!p || !line.contains(p.startContainer))
    return Math.min(text.length, at + (line.textContent?.length || 0));
  const run =
    p.startContainer.parentElement?.closest<HTMLElement>('[data-source]');
  if (run)
    return Math.min(text.length, Number(run.dataset.source) + p.startOffset);
  return Math.min(at + p.startOffset, text.length);
}

export function watchWriting(root: HTMLElement, done: () => void) {
  const doc = root.ownerDocument,
    view = doc.defaultView!;
  let composing = false,
    pending = false,
    timer = 0;
  const blocked = () =>
    !!doc.querySelector('dialog[open],[data-picking]') ||
    !!doc.fullscreenElement;
  function finish() {
    if (blocked()) return;
    if (composing) pending = true;
    else done();
  }
  function away(e: Event) {
    if (
      !e.composedPath().includes(root) &&
      !(e.target as Element)?.closest?.('dialog,[role=menu]')
    )
      finish();
  }
  function blur() {
    view.clearTimeout(timer);
    timer = view.setTimeout(() => {
      if (!doc.hasFocus()) finish();
    }, 140);
  }
  function start() {
    composing = true;
  }
  function end() {
    composing = false;
    if (pending) {
      pending = false;
      view.setTimeout(finish, 0);
    }
  }
  root.addEventListener('compositionstart', start);
  root.addEventListener('compositionend', end);
  root.addEventListener('finish-writing', finish);
  doc.addEventListener('pointerdown', away, true);
  doc.addEventListener('focusin', away, true);
  // An attached editor receives outside clicks from its owning content script.
  // Chromium also blurs a subframe when revealing or resizing it.
  if (view === view.top) view.addEventListener('blur', blur);
  return () => {
    view.clearTimeout(timer);
    root.removeEventListener('compositionstart', start);
    root.removeEventListener('compositionend', end);
    root.removeEventListener('finish-writing', finish);
    doc.removeEventListener('pointerdown', away, true);
    doc.removeEventListener('focusin', away, true);
    view.removeEventListener('blur', blur);
  };
}
