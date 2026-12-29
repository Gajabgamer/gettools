// This file may be injected manually and by a site registration on the same page.
(() => {
  if (globalThis.toolsoStickyLoaded) return;
  globalThis.toolsoStickyLoaded = true;
  const { icon, paint, paperCSS, send } = stickyUI;
  const host = document.createElement('div');
  host.style.cssText =
    'all:initial!important;position:fixed!important;inset:0!important;pointer-events:none!important;z-index:2147483647!important;display:block!important';
  const root = host.attachShadow({ mode: 'closed' });
  const style = document.createElement('style');
  style.textContent =
    paperCSS +
    `
 *{box-sizing:border-box}
 [hidden]{display:none!important}
 section,aside{font:14px/1.45 "Segoe UI",system-ui,sans-serif;direction:ltr;position:fixed;color:#28251e;pointer-events:auto}
 section{width:min(272px,calc(100vw - 16px));background:var(--paper);border:1px solid #3529071c;border-radius:13px;box-shadow:0 5px 15px #37332522;overflow:hidden}
 button{display:grid;place-items:center;color:var(--ink);background:none;cursor:pointer;padding:0;border:none;min-width:26px;height:26px;border-radius:6px}
 button:hover{background:#33200013}
 button:focus-visible{outline:2px solid #465ddc;outline-offset:-2px}
 header,footer{display:flex;align-items:center;gap:5px;padding:6px 10px;color:var(--ink);font-size:12px}
 header{background:var(--spot);cursor:grab;user-select:none;touch-action:none;font-weight:650}
 header svg{flex:none}
 header:active{cursor:grabbing}
 header span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;cursor:text}
 header input{flex:1;min-width:0;border:0;border-radius:4px;padding:3px 5px;font:inherit;background:#ffffff91;color:#28251e}
 header .pick{width:auto;padding:0 6px;display:flex;font-size:11px}
 footer .style{font-weight:650;font-size:14px}
 footer span{margin-left:auto}
 .nt-sheet button{display:flex}
 .nt-sheet{touch-action:auto;user-select:text}
 .nt-sheet input{accent-color:#4658c9}
 textarea{display:block;resize:vertical;background:repeating-linear-gradient(transparent 0 calc(var(--rule,26px) - 1px),#3d230f16 calc(var(--rule,26px) - 1px) var(--rule,26px)) local;margin:7px 13px 4px;width:calc(100% - 26px);height:104px;min-height:52px;max-height:45vh;font:15px/26px "Segoe UI",system-ui,sans-serif;color:inherit;outline:none;border:0;padding:0;scrollbar-width:thin}
 textarea::placeholder{color:#645d50}
 footer{padding:8px 13px 12px;justify-content:space-between}
 .palette button{min-width:20px}
 footer span{font-size:11px}
 .marker{width:34px;height:34px;background:var(--spot);color:#322a16}
 section.compact{width:auto;border-radius:10px}
 section.compact :is(header,textarea,footer,.page-files){display:none}
 section:not(.compact){resize:both;min-width:min(270px,95vw);min-height:160px;max-width:95vw;max-height:92vh;display:flex;flex-direction:column;overflow:auto;scrollbar-width:thin}
 section:not(.compact) header{color:var(--ink);font-size:13px}
 section:not(.compact) textarea{flex:1 0 62px;resize:none}
 section:not(.compact) .page-files{overflow:auto;scrollbar-width:thin;flex-shrink:0}
 section:not(.compact) .ns-sheet{max-height:48vh;overflow:auto}
 section:not(.compact) .ns-inline{display:flex;gap:3px}
 section:not(.compact) .ns-inline .attach{margin-left:auto}
 section:not(.compact) .ns-overlay button{color:white}
 section.ns-reference footer{display:none}
 footer .palette{gap:3px}
 footer .palette button{width:17px;height:17px;min-width:17px}
 footer>span{min-width:0;white-space:nowrap;text-overflow:ellipsis;overflow:hidden}

 section:not(.compact)>.marker{display:none}
 section:not(.compact) .page-files{display:flex;flex-direction:column;flex:1;min-height:0;padding:12px 14px;cursor:text;outline:none}
 section:not(.compact) header span{cursor:grab}
 section:not(.compact) header{padding:6px 8px 6px 12px;gap:3px;flex-shrink:0}
 section:not(.compact) header button{height:28px;width:28px}
 section:not(.compact) .ns-sheet{max-height:none;color:var(--ink);--ruling:#52411724}
 section:not(.compact) .ns-sheet[data-paper=rules]{flex:1 0 auto;min-height:100%}
 section:not(.compact) footer{padding:3px 12px 7px}
 section:not(.compact) textarea{display:none!important}
 .outline{position:fixed;pointer-events:none;outline:3px solid #5265dd;border-radius:5px;background:#536ce519}
 aside{top:16px;left:50%;transform:translateX(-50%);background:#22231f;color:white;border-radius:12px;padding:10px 15px;box-shadow:0 4px 20px #1113;display:flex;align-items:center;gap:15px;width:max-content;max-width:90vw}
 aside button{color:white}
 `;
  style.textContent += `
   section.in-note:not(.compact){resize:none;overflow:hidden;max-width:calc(100vw - 16px);max-height:calc(100dvh - 16px);min-width:0;min-height:0}
   section.in-note:not(.compact)>:not(iframe,.edit-grip),.edit-grip{display:none}
   section.in-note.movable .edit-grip{display:grid;place-items:center;position:absolute;left:4px;top:4px;width:29px;height:30px;z-index:2;cursor:grab;touch-action:none;color:var(--ink);border-radius:7px}
   section.in-note.movable .edit-grip:active{cursor:grabbing}
   section.in-note.moving{transition:none!important}
   section.in-note iframe{display:block;width:100%;height:100%;flex:1;min-height:0;border:0;background:var(--paper)}
   section.compact iframe{display:none}
   @media(prefers-reduced-motion:no-preference){section.in-note{transition:width .15s ease,height .15s ease,left .15s ease,top .15s ease}}
  `;
  root.append(style);
  let access = {};
  const accessibility = document.createElement('style');
  root.append(accessibility);
  function setAccess(prefs = {}) {
    access = prefs;
    accessibility.textContent = [
      prefs.large
        ? 'section:not(.compact) header button,section .ns-btn, section .marker{min-width:36px;min-height:36px}section .ns-tick input{width:21px;height:21px}'
        : '',
      prefs.focus
        ? ':focus-visible{outline:3px solid #185bf2!important;outline-offset:-3px!important;box-shadow:inset 0 0 0 5px white!important}'
        : '',
      prefs.motion
        ? '*{transition:none!important;animation:none!important;scroll-behavior:auto!important}'
        : ''
    ].join(' ');
  }
  const cards = new Map();
  let currentURL = location.href;
  let cancelPick;
  let top = 0;
  let frame;
  let request = 0;
  const call = (data) => send({ ...data, href: location.href });
  function mount() {
    if (!host.isConnected) document.documentElement.append(host);
  }
  function notice(text) {
    mount();
    const box = document.createElement('aside');
    box.textContent = text;
    root.append(box);
    setTimeout(() => box.remove(), 4000);
  }

  // Prefer stable identifiers. A structural fallback is accepted only if the
  // same type of element still has the same label. Never store selected markup.
  function unique(selector) {
    try {
      const found = document.querySelectorAll(selector);
      return found.length === 1 ? found[0] : null;
    } catch {
      return null;
    }
  }
  function label(el) {
    const sample = (el.textContent || '')
      .trim()
      .replace(/\s+/g, ' ')
      .slice(0, 120);
    let result = 0;
    for (const c of sample)
      result = (Math.imul(result, 31) + c.codePointAt(0)) | 0;
    return result;
  }
  function identify(el) {
    const tag = el.localName;
    for (const name of ['id', 'data-testid', 'data-test', 'name']) {
      const attr = el.getAttribute(name);
      if (!attr || attr.length > 100) continue;
      const selector =
        CSS.escape(tag) + '[' + name + '="' + CSS.escape(attr) + '"]';
      if (unique(selector) === el) return { selector };
    }
    const parts = [];
    for (let n = el; n && n !== document.documentElement; n = n.parentElement) {
      let index = 1;
      for (
        let sib = n.previousElementSibling;
        sib;
        sib = sib.previousElementSibling
      ) {
        if (sib.localName === n.localName) index++;
      }
      parts.unshift(CSS.escape(n.localName) + ':nth-of-type(' + index + ')');
    }
    return { selector: 'html > ' + parts.join(' > '), label: label(el) };
  }
  function elementLabel(el) {
    if (
      el.closest('[contenteditable],input,textarea,select,[aria-hidden=true]')
    )
      return '';
    const heading = el
      .closest('section,article,main,fieldset')
      ?.querySelector('h1,h2,h3,legend');
    const short = el.innerText?.trim();
    if (
      short &&
      short.length < 55 &&
      /\p{L}/u.test(short) &&
      !el.querySelector('input,textarea,[contenteditable]')
    )
      return short;
    if (
      heading &&
      heading.getClientRects().length &&
      !heading.closest('[contenteditable],[aria-hidden=true]')
    )
      return heading.innerText?.trim().slice(0, 60);
    return '';
  }
  function resolve(target) {
    const el = unique(target.selector);
    if (!el || (target.label !== undefined && label(el) !== target.label))
      return null;
    return el;
  }
  function pick(message) {
    cancelPick?.();
    mount();
    const outline = document.createElement('div');
    outline.className = 'outline';
    const hint = document.createElement('aside');
    hint.innerHTML =
      'Click an element to stick your note · Esc to cancel<button aria-label="Cancel">' +
      icon('close') +
      '</button>';
    root.append(outline, hint);
    const controller = new AbortController();
    const listen = (type, fn) =>
      window.addEventListener(type, fn, {
        capture: true,
        signal: controller.signal
      });
    const stop = () => {
      controller.abort();
      hint.remove();
      outline.remove();
      cancelPick = null;
    };
    cancelPick = stop;
    hint.querySelector('button').onclick = stop;
    listen('keydown', (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopImmediatePropagation();
        stop();
      }
    });
    listen('pointermove', (e) => {
      if (e.target === host) {
        outline.hidden = true;
        return;
      }
      const r = e.target.getBoundingClientRect();
      outline.hidden = false;
      Object.assign(outline.style, {
        top: r.top + 'px',
        left: r.left + 'px',
        width: r.width + 'px',
        height: r.height + 'px'
      });
    });
    for (const type of [
      'pointerdown',
      'mousedown',
      'pointerup',
      'mouseup',
      'click'
    ]) {
      listen(type, (e) => {
        if (e.target === host) return;
        e.preventDefault();
        e.stopImmediatePropagation();
        if (type !== 'click') return;
        const el = e.target;
        if (
          !(el instanceof Element) ||
          el === document.documentElement ||
          el === document.body
        )
          return;
        const target = identify(el);
        if (!target || resolve(target) !== el) {
          notice('Choose a unique element.');
          return;
        }
        stop();
        call({
          type: 'anchor',
          id: message.id,
          tone: message.tone,
          key: message.key,
          create: message.create,
          target,
          font: message.font,
          size: message.size,
          exact: message.exact,
          label: elementLabel(el)
        }).catch(() => notice('Page changed. Open Sticky Notes to try again.'));
      });
    }
  }
  function clamp(value, max) {
    return Math.max(8, Math.min(value, max - 8));
  }
  function move(card, x, y) {
    const el = card.el;
    el.style.left = clamp(x, innerWidth - el.offsetWidth) + 'px';
    el.style.top = clamp(y, innerHeight - el.offsetHeight) + 'px';
  }
  let revealId = 0,
    guide;
  function stopGuide() {
    revealId++;
    guide?.remove();
    guide = null;
  }
  function connect(card, target, anchor, serial) {
    const url = location.href,
      start = performance.now(),
      reduced =
        access.motion || matchMedia('(prefers-reduced-motion: reduce)').matches;
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('aria-hidden', 'true');
    svg.style.cssText =
      'position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:2147483647;';
    svg.style.color = getComputedStyle(card.el).getPropertyValue('--ink');
    svg.innerHTML =
      '<path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-dasharray="1 5"/><circle r="3" fill="currentColor"/><circle r="3" fill="currentColor"/>';
    root.append(svg);
    guide = svg;
    const [path, a, b] = svg.children;
    function draw() {
      if (revealId !== serial) return;
      const t = performance.now() - start;
      if (
        t >= 1000 ||
        location.href !== url ||
        card.el.hidden ||
        !card.el.isConnected ||
        card.dragging ||
        resolve(target) !== anchor
      )
        return stopGuide();
      const r = anchor.getBoundingClientRect(),
        n = card.el.getBoundingClientRect();
      const x = Math.max(0, r.left),
        y = Math.max(0, r.top),
        end = Math.min(innerWidth, r.right),
        bottom = Math.min(innerHeight, r.bottom);
      if (end <= x || bottom <= y) return stopGuide();
      const clampTo = (v, l, h) => Math.min(h, Math.max(l, v));
      const sx = clampTo((x + end) / 2, n.left, n.right),
        sy = clampTo((y + bottom) / 2, n.top, n.bottom);
      const ex = clampTo(sx, x, end),
        ey = clampTo(sy, y, bottom);
      const outline = reduced || Math.hypot(ex - sx, ey - sy) < 4;
      path.setAttribute(
        'd',
        outline
          ? 'M' + x + ' ' + y + 'H' + end + 'V' + bottom + 'H' + x + 'Z'
          : 'M' +
              sx +
              ' ' +
              sy +
              ' Q' +
              ((sx + ex) / 2 + Math.sign(ey - sy) * 12) +
              ' ' +
              ((sy + ey) / 2 - Math.sign(ex - sx) * 12) +
              ' ' +
              ex +
              ' ' +
              ey
      );
      for (const [dot, cx, cy] of [
        [a, sx, sy],
        [b, ex, ey]
      ]) {
        dot.setAttribute('cx', cx);
        dot.setAttribute('cy', cy);
        dot.style.display = outline ? 'none' : '';
      }
      if (!reduced) svg.style.opacity = Math.min(1, (1000 - t) / 300);
      requestAnimationFrame(draw);
    }
    draw();
  }
  function layout() {
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    let index = 0;
    const stack = new Map();
    for (const card of cards.values()) {
      const { el, note } = card;
      if (card.inline) {
        card.fitInline();
        continue;
      }
      if (card.dragging) continue;
      const { target, position } = note.link;
      const anchor = target && resolve(target);
      const r = anchor?.getBoundingClientRect();
      const missing = target && !anchor;
      const offscreen =
        r &&
        (!r.width ||
          !r.height ||
          r.bottom < 0 ||
          r.top > innerHeight ||
          r.left > innerWidth ||
          r.right < 0);
      el.hidden = !!offscreen && !el.matches(':focus-within');
      if (el.hidden) continue;
      const title = noteTools.name(note);
      const heading = el.querySelector('header span');
      heading.textContent =
        title === note.text.trim() ? new URL(note.link.origin).hostname : title;
      heading.title = title;
      el.querySelector('.pick').hidden = !missing;
      el.querySelector('.marker').title = missing
        ? 'Target missing · ' + title
        : title;
      if (r) {
        const rank = stack.get(anchor) || 0;
        stack.set(anchor, rank + 1);
        const gap = el.classList.contains('compact') ? 10 : 48;
        const right = r.right + gap;
        const x =
          right + el.offsetWidth + 8 <= innerWidth
            ? right
            : Math.max(8, r.right - el.offsetWidth - 8);
        const y =
          (right + el.offsetWidth + 8 <= innerWidth ? r.top : r.bottom + gap) +
          rank * 40;
        move(
          card,
          position ? r.left + position.x : x,
          position ? r.top + position.y : y
        );
      } else {
        move(
          card,
          position && !missing ? position.x : innerWidth - el.offsetWidth - 20,
          position && !missing ? position.y : 70 + index++ * 44
        );
      }
    }
  }
  function invalidate() {
    if (!frame && cards.size) frame = requestAnimationFrame(layout);
  }
  function createCard(note) {
    const el = document.createElement('section');
    el.className = 'compact';
    el.innerHTML =
      '<button class="marker" aria-label="Open sticky note">' +
      icon('quick') +
      '</button>' +
      '<header>' +
      icon('drag') +
      '<span dir="auto"></span><button class="pick" hidden title="Target missing">Pick again</button><button class="configure" aria-label="Note settings" title="Note settings">' +
      icon('settings') +
      '</button><button class="more" aria-label="Note options">' +
      icon('more') +
      '</button><button class="collapse" title="Collapse" aria-label="Collapse note">' +
      icon('collapse') +
      '</button></header>' +
      '<textarea hidden aria-hidden="true" readonly></textarea><div class="page-files" tabindex="0" aria-label="Note contents"></div><footer hidden><span></span></footer>';
    const editor = el.querySelector('textarea');
    const bar = el.querySelector('header');
    const grip = document.createElement('button');
    grip.className = 'edit-grip';
    grip.title = 'Move note';
    grip.setAttribute('aria-label', 'Move note');
    grip.innerHTML = icon('drag');
    el.append(grip);
    const saved = el.querySelector('footer span');
    const card = { el, note, editor };
    const wrap = el.querySelector('.page-files');
    const surface = noteTools.mountSurface(wrap, editor, 'page:' + note.id);
    surface.bar.remove();
    const openPrivate = (options) =>
      call({ type: 'float', id: note.id, ...options }).catch((err) =>
        notice(err.message)
      );
    // The card keeps its original geometry and reader while the extension frame edits.
    card.fitInline = () => {
      const state = card.inline;
      if (!state) return;
      const { rect, settings } = state;
      const w = Math.min(
        innerWidth - 16,
        Math.max(rect.width, settings ? 420 : 320)
      );
      const h = Math.min(
        innerHeight - 16,
        settings ? Math.max(rect.height, 500) : Math.max(rect.height + 54, 230)
      );
      el.style.width = w + 'px';
      el.style.height = h + 'px';
      el.style.left = clamp(rect.left, innerWidth - w) + 'px';
      el.style.top = clamp(rect.top, innerHeight - h) + 'px';
    };
    const outside = (event) => {
      if (!card.inline) return;
      const path = event.composedPath();
      if (
        path.includes(el) ||
        (event.currentTarget === window && path.includes(host))
      )
        return;
      if (!card.inline.ready) return card.endInline();
      chrome.runtime
        .sendMessage({ type: 'inlineOutside', token: card.inline.token })
        .catch(() => {});
    };
    card.endInline = (restore = true) => {
      const state = card.inline;
      if (!state) return;
      clearTimeout(state.timeout);
      root.removeEventListener('pointerdown', outside, true);
      root.removeEventListener('focusin', outside, true);
      window.removeEventListener('pointerdown', outside, true);
      window.removeEventListener('focusin', outside, true);
      card.inline = null;
      state.frame.remove();
      el.classList.remove('in-note', 'movable', 'moving');
      if (!restore) return;
      card.appearance();
      layout();
      void card.load();
    };
    function startInline(action) {
      if (card.inline || el.classList.contains('compact')) return;
      if (action.write && card.note.design?.locked) return;
      const token = crypto.randomUUID();
      const frame = document.createElement('iframe');
      frame.title = action === 'share' ? 'Share a copy' : 'Edit sticky note';
      if (action === 'share') frame.allow = 'clipboard-write; web-share';
      frame.referrerPolicy = 'no-referrer';
      frame.src = chrome.runtime.getURL('inline.html') + '#' + token;
      const rect = el.getBoundingClientRect();
      const state = (card.inline = {
        token,
        rect,
        frame,
        action,
        settings: action === 'settings'
      });
      stopGuide();
      el.style.zIndex = ++top;
      el.style.width = rect.width + 'px';
      el.style.height = rect.height + 'px';
      el.append(frame);
      frame.style.visibility = 'hidden';
      frame.style.position = 'absolute';
      state.timeout = setTimeout(() => {
        if (card.inline === state) {
          card.endInline();
          notice(
            'The editor could not load here. Choose Pop out from the note menu.'
          );
        }
      }, 6000);
      root.addEventListener('pointerdown', outside, true);
      root.addEventListener('focusin', outside, true);
      window.addEventListener('pointerdown', outside, true);
      window.addEventListener('focusin', outside, true);
    }
    card.startInline = startInline;
    bar.querySelector('.configure').onclick = () => startInline('settings');
    const writeAt = (caret) => startInline({ write: true, caret });
    wrap.addEventListener('click', (event) => {
      const caret = noteTools.writingPosition(event, card.note.text);
      if (caret !== null) writeAt(caret);
    });
    wrap.addEventListener('keydown', (e) => {
      if (e.target === wrap && e.key === 'Enter') {
        e.preventDefault();
        writeAt(card.note.text.length);
      }
    });
    wrap.addEventListener('private-edit', () => writeAt(card.note.text.length));
    wrap.addEventListener('private-play', (e) =>
      openPrivate({ play: e.detail })
    );
    let generation = 0;
    card.size = () => {
      if (card.inline) return;
      el.style.width = el.classList.contains('compact')
        ? ''
        : (card.note.design?.width || 294) + 'px';
      el.style.height = el.classList.contains('compact')
        ? ''
        : card.note.design?.height
          ? card.note.design.height + 'px'
          : '';
    };
    card.load = async () => {
      const serial = ++generation;
      try {
        const rows = await call({ type: 'media', id: note.id });
        if (
          serial !== generation ||
          !el.isConnected ||
          el.classList.contains('compact')
        )
          return;
        const items = rows.map(({ bytes, ...f }) => ({
          ...f,
          blob: bytes
            ? new Blob(
                [Uint8Array.from(atob(bytes), (ch) => ch.charCodeAt(0))],
                { type: f.type }
              )
            : undefined
        }));
        surface.set(items, undefined, card.note.design);
        layout();
      } catch {
        notice('Open the extension editor to see attachments.');
      }
    };
    card.dispose = () => {
      card.endInline(false);
      wrap.replaceChildren();
      generation++;
      surface.dispose();
      el.remove();
    };
    card.appearance = () => {
      const d = card.note.design || {};
      surface.update(d);
      el.style.backgroundColor =
        'color-mix(in srgb,var(--paper) ' +
        (d.alpha || 1) * 100 +
        '%,transparent)';
      el.querySelector('footer').hidden = !card.note.pending;
      card.size();
    };
    let resizing = false;
    el.addEventListener('pointerdown', (ev) => {
      const r = el.getBoundingClientRect();
      resizing =
        !el.classList.contains('compact') &&
        ev.clientX > r.right - 22 &&
        ev.clientY > r.bottom - 22;
      if (resizing)
        window.addEventListener(
          'pointerup',
          () => {
            const design = {
              ...card.note.design,
              width: Math.min(2400, Math.max(200, el.offsetWidth)),
              height: Math.min(2400, Math.max(110, el.offsetHeight))
            };
            card.note.design = design;
            change({ design });
            resizing = false;
          },
          { once: true }
        );
    });
    let pending = 0;
    async function change(patch, before, asDefault = false) {
      const edit = ++pending;
      saved.textContent = 'Saving…';
      try {
        const result = await call({
          type: 'patch',
          id: note.id,
          patch,
          asDefault,
          before
        });
        if (edit === pending)
          saved.textContent = result?.pending
            ? 'Waiting to sync'
            : result?.synced
              ? 'Synced'
              : 'Saved locally';
      } catch {
        saved.textContent = 'Save failed';
        notice(
          'Copy your text before leaving. Reopen Sticky Notes to check it.'
        );
      }
    }
    bar.querySelector('.pick').onclick = () =>
      call({ type: 'repick', id: note.id }).catch(() =>
        notice('Reopen the note in the toolbar.')
      );
    bar.querySelector('.more').onclick = (e) => {
      const items = [
        ['Pop out', () => openPrivate({})],
        ['Share note', () => startInline('share')]
      ];
      const at = e.currentTarget;
      const dispatch = (type) =>
        call({ type, id: note.id }).catch((err) => notice(err.message));
      items.unshift([
        card.note.pinned ? 'Unpin note' : 'Pin note',
        () => {
          card.note.pinned = !card.note.pinned;
          change({ pinned: card.note.pinned });
        }
      ]);
      items.push([
        'Delete note',
        () => {
          if (
            confirm(
              card.note.synced
                ? 'Move this note to Trash on all devices?'
                : 'Move this note to Trash?'
            )
          )
            dispatch('remove');
        }
      ]);
      noteTools.menu(at, items);
    };
    wrap.addEventListener('note-links', ({ detail }) => {
      const before = card.note.text;
      const patch = {
        text: detail.text,
        design: { ...card.note.design, links: detail.links }
      };
      Object.assign(card.note, patch);
      change(patch, before);
      invalidate();
    });
    editor.oninput = () => {
      const before = card.note.text;
      card.note.text = editor.value;
      change({ text: editor.value }, before);
      invalidate();
    };
    for (const type of [
      'keydown',
      'keyup',
      'keypress',
      'input',
      'paste',
      'copy',
      'cut'
    ]) {
      el.addEventListener(type, (e) => e.stopPropagation());
    }
    el.onpointerdown = () => (el.style.zIndex = ++top);
    card.open = (reveal = false) => {
      el.classList.remove('compact');
      card.appearance();
      void card.load();
      el.style.zIndex = ++top;
      const target = card.note.link.target;
      const anchor = target && resolve(target);
      stopGuide();
      const serial = revealId;
      if (reveal === true && target) {
        const start = Date.now();
        const revealTarget = () => {
          if (
            serial !== revealId ||
            !el.isConnected ||
            el.classList.contains('compact')
          )
            return;
          const found = resolve(target);
          if (!found) {
            if (Date.now() - start < 3000) setTimeout(revealTarget, 200);
            return;
          }
          const rect = found.getBoundingClientRect();
          if (
            rect.top < 0 ||
            rect.bottom > innerHeight ||
            rect.left < 0 ||
            rect.right > innerWidth
          )
            found.scrollIntoView({
              block: 'center',
              inline: 'nearest',
              behavior: 'instant'
            });
          layout();
          connect(card, target, found, serial);
        };
        revealTarget();
      } else if (anchor && el.hidden)
        anchor.scrollIntoView({ block: 'center', inline: 'nearest' });
      layout();
      wrap.focus({ preventScroll: true });
    };
    function close() {
      stopGuide();
      el.classList.add('compact');
      generation++;
      card.size();
      surface.set([], undefined, card.note.design);
      layout();
      el.querySelector('.marker').focus({ preventScroll: true });
    }
    el.querySelector('.marker').onclick = () => card.open(true);
    bar.querySelector('.collapse').onclick = close;
    el.onkeydown = (e) => {
      if (e.key === 'Escape') close();
    };
    bar.onpointerdown = grip.onpointerdown = (e) => {
      if (
        e.button !== 0 ||
        (e.currentTarget === bar && e.target.closest('button,input'))
      )
        return;
      card.moved = false;
      card.down = { x: e.clientX, y: e.clientY };
      e.preventDefault();
      e.currentTarget.setPointerCapture(e.pointerId);
      card.dragging = {
        x: e.clientX - el.offsetLeft,
        y: e.clientY - el.offsetTop
      };
    };
    bar.onpointermove = grip.onpointermove = (e) => {
      if (
        card.dragging &&
        Math.hypot(e.clientX - card.down.x, e.clientY - card.down.y) > 3
      ) {
        stopGuide();
        card.moved = true;
        el.classList.add('moving');
        move(card, e.clientX - card.dragging.x, e.clientY - card.dragging.y);
        updateOrigin();
      }
    };
    function updateOrigin() {
      if (!card.inline) return;
      card.inline.rect.x = el.offsetLeft;
      card.inline.rect.y = el.offsetTop;
    }
    bar.onlostpointercapture = grip.onlostpointercapture = () => {
      if (!card.dragging) return;
      el.classList.remove('moving');
      card.dragging = null;
      if (card.moved) savePosition();
    };
    grip.onkeydown = (event) => {
      const delta = {
        ArrowUp: [0, -1],
        ArrowDown: [0, 1],
        ArrowLeft: [-1, 0],
        ArrowRight: [1, 0]
      }[event.key];
      if (!delta) return;
      event.preventDefault();
      const step = event.shiftKey ? 24 : 8;
      move(
        card,
        el.offsetLeft + delta[0] * step,
        el.offsetTop + delta[1] * step
      );
      updateOrigin();
      savePosition();
    };
    function savePosition() {
      const link = card.note.link;
      const bounds =
        link.target && resolve(link.target)?.getBoundingClientRect();
      link.position = {
        x: el.offsetLeft - (bounds?.left || 0),
        y: el.offsetTop - (bounds?.top || 0)
      };
      change({ position: link.position });
    }
    root.append(el);
    return card;
  }

  const observer = new MutationObserver(invalidate);
  let pendingWrite,
    pendingOpen,
    pendingVisit,
    blocked = false,
    arrival = true;
  async function refresh(open) {
    if (blocked) return;
    if (open) pendingOpen = open;
    const serial = ++request;
    const url = location.href;
    const first = arrival;
    arrival = false;
    const data = await call({ type: 'read', arrival: first });
    if (blocked || location.href !== url) return;
    if (data.visit) pendingVisit = data.visit;
    const notes = data.notes;
    setAccess(data.access);
    if (data.open) pendingOpen = data.open;
    if (serial !== request || location.href !== url) return;
    observer.disconnect();
    for (const [id, card] of cards) {
      if (!notes.some((n) => n.id === id)) {
        card.dispose();
        cards.delete(id);
      }
    }
    if (notes.length) mount();
    for (const n of notes) {
      const card = cards.get(n.id) || createCard(n);
      cards.set(n.id, card);
      const clean = card.editor.value === card.note.text;
      if (
        (clean || root.activeElement !== card.editor) &&
        card.editor.value !== n.text
      )
        card.editor.value = n.text;
      const refreshBody =
        card.note.text !== n.text ||
        JSON.stringify(card.note.design?.links) !==
          JSON.stringify(n.design?.links) ||
        card.note.design?.locked !== n.design?.locked;
      card.note = n;
      if (refreshBody && !card.el.classList.contains('compact'))
        void card.load();
      card.el.querySelector('footer span').textContent = n.pending
        ? 'Waiting to sync'
        : n.synced
          ? 'Synced'
          : 'Saved locally';
      paint(card.el, n.tone);
      noteTools.styleEditor(card.editor, n);
      card.appearance();
    }
    if (notes.some((n) => n.link.target))
      observer.observe(document.documentElement, {
        childList: true,
        subtree: true,
        characterData: true
      });
    layout();
    if (pendingOpen) {
      for (const card of cards.values()) {
        if (card.inline) continue;
        card.el.classList.add('compact');
        card.size();
      }
      const card = cards.get(pendingOpen);
      card?.open(true);
      if (card && pendingWrite === pendingOpen)
        card.startInline({ write: true, caret: 0 });
      pendingWrite = null;
      if (card && pendingVisit === pendingOpen && !card.el.hidden)
        call({ type: 'revealed', id: pendingOpen }).catch(() => {});
      pendingVisit = pendingOpen = null;
      layout();
    }
  }
  function navigate() {
    if (location.href === currentURL) return;
    stopGuide();
    currentURL = location.href;
    arrival = true;
    pendingOpen = pendingVisit = null;
    cancelPick?.();
    for (const card of cards.values()) card.dispose();
    cards.clear();
    refresh().catch(() => {});
  }
  chrome.runtime.onMessage.addListener((m, sender, reply) => {
    if (m.type === 'inlineContext' || m.type === 'inlineView') {
      const card = Array.from(cards.values()).find(
        (c) => c.inline?.token === m.token
      );
      const state = card?.inline;
      if (!state?.frame.isConnected || blocked || currentURL !== location.href)
        return;
      if (m.type === 'inlineContext') {
        if (m.bind && !state.documentId) state.documentId = m.documentId;
        if (state.documentId === m.documentId)
          reply({
            id: card.note.id,
            href: location.href,
            action: state.action
          });
        return;
      }
      reply(true);
      if (m.view === 'close') {
        card.endInline();
        return;
      }
      clearTimeout(state.timeout);
      state.ready = true;
      state.settings = m.view === 'settings';
      card.el.classList.add('in-note');
      card.el.classList.toggle('movable', state.action !== 'share');
      state.frame.style.visibility = '';
      state.frame.style.position = '';
      card.fitInline();
      state.frame.focus({ preventScroll: true });
      return;
    }
    if (m.type === 'refresh' && m.write) pendingWrite = m.open;
    if (m.type === 'resume') {
      blocked = false;
      refresh().catch(() => {});
    }
    if (m.type === 'hide') {
      stopGuide();
      blocked = true;
      request++;
      pendingOpen = null;
      cancelPick?.();
      observer.disconnect();
      for (const card of cards.values()) card.dispose();
      cards.clear();
      root.replaceChildren(style);
      host.remove();
    }
    if (m.type === 'pick' || m.open) blocked = false;
    if (m.type === 'pick') pick(m);
    if (m.type === 'refresh')
      refresh(m.open).catch(() =>
        notice('Reopen Sticky Notes to reload this page.')
      );
    reply(true);
  });
  window.addEventListener('scroll', invalidate, {
    capture: true,
    passive: true
  });
  window.addEventListener('resize', invalidate);
  window.addEventListener('pageshow', () => refresh().catch(() => {}));
  window.addEventListener('hashchange', navigate);
  window.addEventListener('popstate', navigate);
  window.navigation?.addEventListener('currententrychange', navigate);
  refresh().catch(() => {});
})();
