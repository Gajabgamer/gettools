export type Layout = 'card' | 'text' | 'icon';
export type Appearance = { title?: string; mode?: Layout };
export type Links = Record<string, Appearance>;
type Kind = 'site' | 'video' | 'image' | 'pdf';
export function web(s: string) {
  if (!/^https?:\/\/\S+$/i.test(s)) return;
  try {
    const u = new URL(s);
    if (u.hostname && !u.username && !u.password) return u;
  } catch {
    return;
  }
}
export function describeLink(u: URL) {
  const host = u.hostname.replace(/^www\./, '');
  const code =
    host === 'youtu.be'
      ? u.pathname.split('/')[1]
      : [
            'youtube.com',
            'm.youtube.com',
            'music.youtube.com',
            'youtube-nocookie.com'
          ].includes(host)
        ? u.pathname.match(/^\/(?:embed|shorts|live)\/([^/]+)/)?.[1] ||
          u.searchParams.get('v')
        : null;
  const youtube = code && /^[\w-]{11}$/.test(code) ? code : '';
  const vimeo =
    ['vimeo.com', 'player.vimeo.com'].includes(host) &&
    /^\/(?:video\/)?\d+\/?$/.test(u.pathname);
  let file = u.pathname.split('/').filter(Boolean).pop() || '';
  try {
    file = decodeURIComponent(file);
  } catch {
    /* Keep malformed escapes visible. */
  }
  const kind: Kind =
    youtube || vimeo || /\.(mp4|webm|ogv|mov)$/i.test(file)
      ? 'video'
      : /\.(png|jpe?g|gif|webp|avif|bmp|svg)$/i.test(file)
        ? 'image'
        : /\.pdf$/i.test(file)
          ? 'pdf'
          : 'site';
  const pageName = file.replace(/[-_]+/g, ' ').replace(/\.html?$/i, '');
  const title = youtube
    ? 'YouTube video'
    : vimeo
      ? 'Vimeo video'
      : kind === 'site'
        ? pageName
          ? pageName.charAt(0).toUpperCase() + pageName.slice(1)
          : host
        : file;
  return { kind, host, title, youtube, vimeo };
}
const icons = {
  film: 'M3 5h18v14H3zM7 5v14m10-14v14M3 10h4m10 0h4M3 14h4m10 0h4',
  prefs:
    'M3 7h4m4 0h10M3 17h10m4 0h4M11 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0M17 17a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
  expand: 'M3 9V3h6m6 0h6v6M3 15v6h6m6 0h6v-6',
  site: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M2 12h20M12 2c-6 5-6 15 0 20 6-5 6-15 0-20',
  image: 'M3 4h18v16H3zM3 17l6-6 5 5 3-3 4 4M15 8h1',
  video: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M10 8l6 4-6 4z',
  pdf: 'M5 2h9l5 5v15H5zM14 2v6h5M9 12h6m-6 4h4',
  more: 'M5 12h.3M12 12h.3M19 12h.3',
  open: 'M14 3h7v7M21 3 10 14M10 5H4v15h15v-6',
  edit: 'M4 16 17 3l4 4L8 20l-5 1zM14 6l4 4',
  copy: 'M9 9h12v12H9zM5 15H3V3h12v2',
  remove: 'M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7',
  close: 'M6 6l12 12M18 6 6 18',
  card: 'M3 5h18v14H3zM7 10h2v4H7zM13 10h4m-4 4h3',
  text: 'M4 8h16M4 13h16M4 18h9',
  icon: 'M5 5h14v14H5zM9 12h6m-3-3v6'
};
type Icon = keyof typeof icons;
function el<K extends keyof HTMLElementTagNameMap>(
  parent: HTMLElement,
  tag: K,
  cls = '',
  label = ''
) {
  const item = parent.ownerDocument.createElement(tag);
  item.className = cls;
  item.textContent = label;
  parent.append(item);
  return item;
}
function glyph(parent: HTMLElement, key: Icon) {
  const svg = parent.ownerDocument.createElementNS(
    'http://www.w3.org/2000/svg',
    'svg'
  );
  const path = parent.ownerDocument.createElementNS(svg.namespaceURI, 'path');
  path.setAttribute('d', icons[key]);
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  if (key === 'more') path.setAttribute('stroke-width', '3.5');
  svg.append(path);
  parent.prepend(svg);
}
function isolate(element: HTMLElement) {
  for (const event of [
    'click',
    'pointerdown',
    'mousedown',
    'keydown',
    'dblclick',
    'dragstart',
    'wheel'
  ])
    element.addEventListener(event, (e) => e.stopPropagation());
}
function button(
  p: HTMLElement,
  key: Icon,
  label: string,
  action: () => void,
  mini = false
) {
  const b = el(
    p,
    'button',
    'nl-btn' + (mini ? ' nl-mini' : ''),
    mini ? '' : label
  );
  b.type = 'button';
  b.title = label;
  b.setAttribute('aria-label', label);
  glyph(b, key);
  b.onclick = action;
  return b;
}
function external(parent: HTMLElement, u: URL, label: string) {
  const a = el(parent, 'a', 'nl-btn', label);
  a.target = '_blank';
  a.rel = 'noopener noreferrer';
  a.href = u.href;
  a.draggable = false;
  return a;
}
function panel(parent: HTMLElement, label: string, anchor?: HTMLElement) {
  const d = el(parent, 'dialog', 'nl-panel');
  d.setAttribute('aria-label', label);
  isolate(d);
  d.onclose = () => d.remove();
  d.onclick = (e) => {
    if (e.target !== d) return;
    const r = d.getBoundingClientRect();
    if (
      e.clientX < r.left ||
      e.clientX > r.right ||
      e.clientY < r.top ||
      e.clientY > r.bottom
    )
      d.close();
  };
  function show() {
    d.showModal();
    if (!anchor) return;
    const r = anchor.getBoundingClientRect(),
      win = parent.ownerDocument.defaultView!;
    const y =
      r.bottom + 4 + d.offsetHeight <= win.innerHeight
        ? r.bottom + 4
        : r.top - d.offsetHeight - 4;
    d.style.margin = '0';
    d.style.left =
      Math.max(
        8,
        Math.min(r.right - d.offsetWidth, win.innerWidth - d.offsetWidth - 8)
      ) + 'px';
    d.style.top =
      Math.max(8, Math.min(y, win.innerHeight - d.offsetHeight - 8)) + 'px';
  }
  return { d, show };
}
export function linkEditor(
  parent: HTMLElement,
  save: (url: string, title: string) => void,
  raw = '',
  title = ''
) {
  const label = raw ? 'Edit link' : 'Add link',
    { d, show } = panel(parent, label);
  const form = el(d, 'form', 'nl-form');
  const top = el(form, 'div', 'nl-top');
  el(top, 'strong', '', label);
  button(top, 'close', 'Cancel', () => d.close(), true);
  const field = el(form, 'label', '', 'URL'),
    url = el(field, 'input');
  url.value = raw;
  url.placeholder = 'https://';
  url.type = 'url';
  url.required = true;
  url.autocomplete = 'off';
  url.maxLength = 12000;
  url.oninput = () => url.setCustomValidity('');
  const name = raw ? el(el(form, 'label', '', 'Display name'), 'input') : null;
  if (name) {
    name.value = title;
    name.placeholder = 'Automatic';
    name.maxLength = 100;
  }
  const go = el(
    form,
    'button',
    'nl-btn nl-primary',
    raw ? 'Save changes' : 'Add link'
  );
  go.type = 'submit';
  form.onsubmit = (e) => {
    e.preventDefault();
    const s = url.value.trim();
    if (!web(s)) {
      url.setCustomValidity('Use an http or https link without login details.');
      url.reportValidity();
      return;
    }
    d.close();
    save(s, name?.value.trim() || '');
  };
  show();
  (name || url).select();
}

// Preview permission is local to this browser session and never travels with a shared note.
const previews = new Set<string>();
function remember(key: string) {
  if (previews.size >= 128) previews.delete(previews.values().next().value!);
  previews.add(key);
}
function privateHost(p: HTMLElement) {
  return p.getRootNode() instanceof ShadowRoot;
}
function localKey(scope: string, url: string) {
  return scope + ' ' + url;
}
export function allowPaste(p: HTMLElement, scope: string, url: string) {
  if (privateHost(p)) return;
  const u = web(url);
  if (!u || u.protocol !== 'https:') return;
  const { kind } = describeLink(u);
  if ((kind === 'image' || kind === 'pdf') && defaults(p)[kind])
    remember(localKey(scope, url));
}
const defaultsKey = 'toolsome.linkPreferences';
function defaults(p: HTMLElement): {
  image: boolean;
  pdf: boolean;
  mode: Layout;
} {
  let value;
  if (!privateHost(p))
    try {
      value = JSON.parse(localStorage.getItem(defaultsKey) || '{}');
    } catch {
      /* Storage unavailable. */
    }
  return {
    image: value?.image !== false,
    pdf: value?.pdf !== false,
    mode: ['text', 'icon'].includes(value?.mode) ? value.mode : 'card'
  };
}
function preferences(parent: HTMLElement, apply: (layout: Layout) => void) {
  const { d, show } = panel(parent, 'Link preferences');
  const wrap = el(d, 'div', 'nl-form');
  const top = el(wrap, 'div', 'nl-top');
  el(top, 'strong', '', 'Link preferences');
  button(top, 'close', 'Cancel', () => d.close(), true);
  const prefs = defaults(parent);
  el(wrap, 'span', '', 'Default style on this device');
  choices(wrap, prefs.mode, (mode) => {
    prefs.mode = mode;
  });
  for (const [key, label] of [
    ['image', 'Preview images I paste'],
    ['pdf', 'Preview PDFs I paste']
  ] as const) {
    const line = el(wrap, 'label', 'nl-switch', label),
      toggle = el(line, 'input');
    toggle.type = 'checkbox';
    toggle.checked = prefs[key];
    toggle.onchange = () => {
      prefs[key] = toggle.checked;
    };
  }
  const save = el(wrap, 'button', 'nl-btn nl-primary', 'Save preferences');
  save.type = 'button';
  save.onclick = () => {
    try {
      localStorage.setItem(defaultsKey, JSON.stringify(prefs));
    } catch {
      save.textContent = 'Storage unavailable';
      return;
    }
    d.close();
    apply(prefs.mode);
  };
  show();
}
function choices(
  d: HTMLElement,
  selected: Layout,
  choose: (layout: Layout) => void
) {
  const list = el(d, 'div', 'nl-choices');
  list.setAttribute('role', 'group');
  list.setAttribute('aria-label', 'Link appearance');
  for (const [mode, title] of [
    ['card', 'Card'],
    ['icon', 'Icon'],
    ['text', 'Text']
  ] as const) {
    const b = button(list, mode, title, () => {
      list
        .querySelectorAll('button')
        .forEach((item) =>
          item.setAttribute('aria-pressed', String(item === b))
        );
      choose(mode);
    });
    b.setAttribute('aria-pressed', String(selected === mode));
  }
}
type Change = (url: string, style: Appearance) => void;
type Options = {
  scope: string;
  style?: Appearance;
  change?: Change;
  release: (fn: () => void) => void;
  preview: (box: HTMLElement, u: URL, close: () => void) => () => void;
};
export function linkCard(
  parent: HTMLElement,
  raw: string,
  { scope, style = {}, change, release, preview }: Options
) {
  const u = web(raw);
  if (!u) return false;
  const { kind, title, host, youtube, vimeo } = describeLink(u);
  const name = style.title || title;
  const open = {
    site: 'Open site',
    video: 'Open video',
    image: 'Open image',
    pdf: 'Open PDF'
  }[kind];
  const action = {
    site: '',
    video: 'Play video in note',
    image: 'Show image',
    pdf: 'View PDF'
  }[kind];
  const card = el(parent, 'div', 'nl-card');
  isolate(card);
  card.dataset.type = kind;
  const row = el(card, 'div', 'nl-row');
  const a = external(row, u, '');
  a.className = 'nl-main';
  a.title = open + ' · ' + u.href;
  a.setAttribute('aria-label', open + ' · ' + name);
  const icon = el(a, 'span', 'nl-icon');
  glyph(icon, kind === 'video' ? 'film' : kind);
  const copy = el(a, 'span', 'nl-copy');
  el(copy, 'strong', '', name);
  el(copy, 'small', '', name === host ? 'Open site' : host);
  const box = el(card, 'div', 'nl-preview');
  box.hidden = true;
  const key = localKey(scope, raw);
  let stop: (() => void) | undefined;
  const canPreview =
    kind !== 'site' && (u.protocol === 'https:' || !!youtube || !!vimeo);
  const showInline = () => {
    if (stop) return;
    if (privateHost(card) && kind !== 'image') {
      card.dispatchEvent(
        new CustomEvent('private-play', {
          bubbles: true,
          detail: Array.from(
            card.closest('.ns-sheet')!.querySelectorAll('.nl-launch')
          ).indexOf(launch!)
        })
      );
      return;
    }
    if (kind !== 'video' && !privateHost(card) && change) remember(key);
    box.hidden = false;
    stop = preview(box, u, collapse);
    refresh();
  };
  function collapse() {
    previews.delete(key);
    stop?.();
    stop = undefined;
    box.replaceChildren();
    box.hidden = true;
    refresh();
  }
  release(() => stop?.());
  const launch = canPreview
    ? button(
        row,
        kind === 'video' ? 'video' : 'expand',
        action,
        showInline,
        true
      )
    : null;
  launch?.classList.add('nl-launch');
  const hide = button(row, 'close', 'Show as link', collapse, true);
  let layout = style.mode || defaults(card).mode;
  function refresh() {
    card.dataset.layout = stop ? 'card' : layout;
    if (launch) launch.hidden = !!stop || layout === 'icon';
    hide.hidden = !stop;
  }
  function edit(url: string, next: Appearance) {
    if (url !== raw) previews.delete(key);
    change?.(url, next);
  }
  const more = button(
    row,
    'more',
    'Link options',
    () => {
      const { d, show } = panel(card, 'Link options', more);
      const item = (key: Icon, label: string, run: () => void) =>
        button(d, key, label, () => {
          d.close();
          run();
        });
      if (stop) item('card', 'Show as link', collapse);
      else if (canPreview) item(kind, action, showInline);
      const link = external(d, u, open);
      glyph(link, 'open');
      link.onclick = () => d.close();
      const clip = button(d, 'copy', 'Copy link', async () => {
        try {
          await navigator.clipboard.writeText(raw);
          clip.textContent = 'Copied';
          setTimeout(() => d.close(), 650);
        } catch {
          const field = el(d, 'input');
          field.value = raw;
          field.readOnly = true;
          field.select();
        }
      });
      if (change) {
        item('edit', 'Edit link', () =>
          linkEditor(
            card,
            (url, title) =>
              edit(url, { mode: layout, ...(title ? { title } : {}) }),
            raw,
            style.title
          )
        );
        choices(d, layout, (mode) => {
          d.close();
          collapse();
          layout = mode;
          refresh();
          edit(raw, { ...style, mode });
        });
        if (!privateHost(card))
          item('prefs', 'Link preferences', () =>
            preferences(card, (mode) => {
              if (!style.mode) {
                layout = mode;
                refresh();
              }
            })
          );
        item('remove', 'Remove link', () => edit('', {})).classList.add(
          'nl-danger'
        );
      }
      show();
    },
    true
  );
  more.setAttribute('aria-haspopup', 'dialog');
  refresh();
  if (
    canPreview &&
    kind !== 'video' &&
    layout === 'card' &&
    change &&
    previews.has(key) &&
    !privateHost(card)
  )
    showInline();
  return true;
}

export const linkCSS = `
.nl-card,.nl-panel{font:500 13px/1.35 system-ui,sans-serif;letter-spacing:normal;text-align:left;white-space:normal;color:#292a37;color-scheme:light;box-sizing:border-box}
.ns-sheet .nl-card{margin:5px 0;max-width:100%;cursor:default;user-select:none}
.nl-card .nl-row,.nl-card a.nl-main,.nl-panel .nl-top{display:flex;gap:8px;align-items:center}
.nl-card .nl-row{border:1px solid #473b241c;border-radius:11px;padding:5px 4px 5px 7px;gap:1px;background:#fffB;box-shadow:0 1px 2px #452b0008}
.nl-card a.nl-main{min-width:0;flex:1;padding:2px 0;color:inherit;text-decoration:none;cursor:pointer}
.nl-card a.nl-main:hover strong{text-decoration:underline;text-underline-offset:2px}
.nl-card .nl-copy{display:block;min-width:0}
.nl-card .nl-copy strong,.nl-card .nl-copy small{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.nl-card .nl-copy strong{font:600 13px/18px system-ui,sans-serif}
.nl-card .nl-copy small{color:#60616c;font:400 11px/16px system-ui,sans-serif}
.nl-card .nl-icon{display:grid;place-items:center;flex:none;width:31px;height:31px;border-radius:8px;background:#e8edff;color:#4056be}
.nl-card[data-type=image] .nl-icon{background:#dcf5ea;color:#197553}
.nl-card[data-type=pdf] .nl-icon{background:#ffe4dc;color:#b93d29}
.nl-card[data-type=video] .nl-icon{background:#eee6ff;color:#7145bf}
.nl-row svg,.nl-panel svg{display:block;width:17px;height:17px;flex:none;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linejoin:round;stroke-linecap:round}
.nl-row .nl-icon svg{width:19px;height:19px}
.nl-panel .nl-btn,.nl-card .nl-row button.nl-btn{display:flex;align-items:center;justify-content:flex-start;gap:9px;border:none;background:transparent;color:#30384b;border-radius:7px;font:500 13px/18px system-ui,sans-serif;min-height:33px;width:100%;height:auto;padding:7px 10px;text-decoration:none;cursor:pointer;box-shadow:none;box-sizing:border-box}
.nl-panel .nl-btn.nl-mini,.nl-card .nl-row button.nl-btn{justify-content:center;width:29px;min-width:0;flex:none;padding:0;color:#52576a}
.nl-panel .nl-btn:hover,.nl-card .nl-row button.nl-btn:hover,.nl-panel .nl-choices .nl-btn[aria-pressed=true]{background:#475de314;color:#3649ba}
.nl-panel .nl-btn:focus-visible,.nl-card .nl-row :focus-visible{outline:2px solid #475de3;outline-offset:-2px}
.nl-card .nl-row button.nl-btn[hidden],.nl-card .nl-preview[hidden],.nl-card[data-layout=icon] .nl-copy,.nl-card[data-layout=text] .nl-icon,.nl-card[data-layout=text] small{display:none!important}
.nl-card[data-layout=icon] .nl-row{width:fit-content;padding:3px}
.nl-card[data-layout=text] .nl-row{background:none;border:none;box-shadow:none;padding:0}
.nl-card[data-layout=text] strong{color:#3047a6;text-decoration:underline}
.nl-card .nl-preview{margin-top:4px}
.nl-preview > .ns-frame[data-kind=pdf]{display:flex;flex-direction:column}
.nl-preview > .ns-frame[data-kind=pdf] .ns-foot{order:-1}
.nl-card .nl-preview video{max-height:min(54vh,360px);background:#171a24}
dialog.nl-panel{position:fixed;inset:0;margin:auto;box-sizing:border-box;border-radius:13px;padding:5px;background:#fff;color:#232839;border:1px solid #e2e5ed;box-shadow:0 10px 36px #171a332d;width:min(222px,100vw - 16px);max-height:calc(100dvh - 16px);overflow:auto;scrollbar-width:thin;overscroll-behavior:contain}
dialog.nl-panel::backdrop{background:transparent}
dialog.nl-panel:has(.nl-form){width:min(330px,100vw - 20px);padding:14px}
dialog.nl-panel:has(.nl-form)::backdrop{background:#11162d33}
.nl-panel .nl-choices{display:flex;gap:3px;border-block:1px solid #e8ebf0;padding:5px 0;margin:4px}
.nl-panel .nl-choices button.nl-btn{flex-direction:column;gap:2px;padding:6px 0;font-size:11px}
.nl-panel .nl-danger.nl-btn{color:#b83238}
.nl-panel .nl-form{display:grid;gap:12px;margin:0;min-width:0}
.nl-panel .nl-top{justify-content:space-between;font-size:15px}
.nl-panel .nl-form label{display:block;font:600 12px/17px system-ui;text-align:left;min-width:0}
.nl-panel .nl-form label.nl-switch{display:flex;align-items:center;justify-content:space-between;gap:8px;cursor:pointer;font-weight:500;font-size:13px}
.nl-panel .nl-switch input[type=checkbox]{accent-color:#495cdf;width:17px;height:17px;cursor:pointer;margin:0}
.nl-panel .nl-form input:not([type=checkbox]),.nl-panel>input{display:block;margin:4px 0 0;background:white;color:#172039;padding:8px 10px;border:1px solid #d8ddeb;border-radius:7px;width:100%;min-width:0;box-sizing:border-box;font:400 14px/20px system-ui}
.nl-panel input:focus{outline:2px solid #5366e5;outline-offset:-1px}
.nl-panel .nl-form .nl-btn.nl-primary{background:#495cdf;color:white;justify-content:center;min-height:36px}
`;
