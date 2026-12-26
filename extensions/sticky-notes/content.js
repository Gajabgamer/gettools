// This file may be injected manually and by a site registration on the same page.
(() => {
  if (globalThis.toolsoStickyLoaded) return;
  globalThis.toolsoStickyLoaded = true;
  const { icon, palette, paint, paperCSS, send } = stickyUI;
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
 section{width:min(272px,calc(100vw - 16px));background:var(--paper);border:1px solid #3529071c;border-radius:13px;box-shadow:0 6px 25px #1d1a1026,0 1px 4px #1d1a1010;overflow:hidden}
 button{display:grid;place-items:center;color:var(--ink);background:none;cursor:pointer;padding:0;border:none;min-width:26px;height:26px;border-radius:6px}
 button:hover{background:#33200013}
 button:focus-visible{outline:2px solid #465ddc;outline-offset:-2px}
 header,footer{display:flex;align-items:center;gap:5px;padding:6px 10px;color:var(--ink);font-size:12px}
 header{background:linear-gradient(#fff2,#fff2),var(--spot);cursor:grab;user-select:none;touch-action:none;font-weight:600}
 header svg{flex:none}
 header:active{cursor:grabbing}
 header span{flex:1}
 textarea{display:block;resize:vertical;background:repeating-linear-gradient(transparent 0 25px,#3d230f16 25px 26px) local;margin:7px 13px 4px;width:calc(100% - 26px);height:104px;min-height:52px;max-height:45vh;font:15px/26px "Segoe UI",system-ui,sans-serif;color:inherit;outline:none;border:0;padding:0;scrollbar-width:thin}
 textarea::placeholder{color:#645d50}
 footer{padding:8px 13px 12px;justify-content:space-between}
 .palette button{min-width:20px}
 footer span{font-size:11px}
 .marker{width:34px;height:34px;background:var(--spot);color:#322a16}
 section.compact{width:auto;border-radius:10px}
 section.compact :is(header,textarea,footer){display:none}
 section:not(.compact)>.marker{display:none}
 .outline{position:fixed;pointer-events:none;outline:3px solid #5265dd;border-radius:5px;background:#536ce519}
 aside{top:16px;left:50%;transform:translateX(-50%);background:#22231f;color:white;border-radius:12px;padding:10px 15px;box-shadow:0 4px 20px #1113;display:flex;align-items:center;gap:15px;width:max-content;max-width:90vw}
 aside button{color:white}
 `;
  root.append(style);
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
        stop();
        call({
          type: 'anchor',
          id: message.id,
          tone: message.tone,
          key: message.key,
          create: message.create,
          target: identify(el)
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
  function layout() {
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    let index = 0;
    const stack = new Map();
    for (const card of cards.values()) {
      const { el, note } = card;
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
      const title = missing
        ? 'Target missing · pick again in toolbar'
        : { site: 'Website note', page: 'Page note', element: 'Attached note' }[
            note.link.kind
          ];
      el.querySelector('header span').textContent = title;
      el.querySelector('.marker').title = missing
        ? title
        : note.text.slice(0, 65) || title;
      if (r) {
        const rank = stack.get(anchor) || 0;
        stack.set(anchor, rank + 1);
        const right = r.right + 10;
        const x =
          right + el.offsetWidth + 8 <= innerWidth
            ? right
            : Math.max(8, r.right - el.offsetWidth - 8);
        const y =
          (right + el.offsetWidth + 8 <= innerWidth ? r.top : r.bottom + 8) +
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
      '<span></span><button title="Collapse" aria-label="Collapse note">' +
      icon('collapse') +
      '</button></header>' +
      '<textarea aria-label="Sticky note" dir="auto" placeholder="Write a note…" spellcheck="false"></textarea>' +
      '<footer><div class="palette"></div><span>Saved locally</span></footer>';
    const editor = el.querySelector('textarea');
    const bar = el.querySelector('header');
    const saved = el.querySelector('footer span');
    const card = { el, note, editor };
    let pending = 0;
    async function change(patch, before) {
      const edit = ++pending;
      saved.textContent = 'Saving…';
      try {
        const result = await call({
          type: 'patch',
          id: note.id,
          patch,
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
    palette(el.querySelector('.palette'), (tone) => {
      card.note.tone = tone;
      paint(el, tone);
      change({ tone });
    });
    editor.oninput = () => {
      const before = card.note.text;
      card.note.text = editor.value;
      change({ text: editor.value }, before);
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
    card.open = () => {
      el.classList.remove('compact');
      el.style.zIndex = ++top;
      const target = card.note.link.target;
      const anchor = target && resolve(target);
      if (anchor && el.hidden)
        anchor.scrollIntoView({ block: 'center', inline: 'nearest' });
      layout();
      editor.focus({ preventScroll: true });
      editor.setSelectionRange(editor.value.length, editor.value.length);
    };
    function close() {
      el.classList.add('compact');
      layout();
      el.querySelector('.marker').focus({ preventScroll: true });
    }
    el.querySelector('.marker').onclick = card.open;
    bar.querySelector('button').onclick = close;
    el.onkeydown = (e) => {
      if (e.key === 'Escape') close();
    };
    bar.onpointerdown = (e) => {
      if (e.button !== 0 || e.target.closest('button')) return;
      e.preventDefault();
      bar.setPointerCapture(e.pointerId);
      card.dragging = {
        x: e.clientX - el.offsetLeft,
        y: e.clientY - el.offsetTop
      };
    };
    bar.onpointermove = (e) => {
      if (card.dragging)
        move(card, e.clientX - card.dragging.x, e.clientY - card.dragging.y);
    };
    bar.onlostpointercapture = () => {
      if (!card.dragging) return;
      card.dragging = null;
      const link = card.note.link;
      const bounds =
        link.target && resolve(link.target)?.getBoundingClientRect();
      link.position = {
        x: el.offsetLeft - (bounds?.left || 0),
        y: el.offsetTop - (bounds?.top || 0)
      };
      change({ position: link.position });
    };
    root.append(el);
    return card;
  }

  const observer = new MutationObserver(invalidate);
  async function refresh(open) {
    const serial = ++request;
    const url = location.href;
    const notes = await call({ type: 'read' });
    if (serial !== request || location.href !== url) return;
    observer.disconnect();
    for (const [id, card] of cards) {
      if (!notes.some((n) => n.id === id)) {
        card.el.remove();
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
      card.note = n;
      card.el.querySelector('footer span').textContent = n.pending
        ? 'Waiting to sync'
        : n.synced
          ? 'Synced'
          : 'Saved locally';
      paint(card.el, n.tone);
    }
    if (notes.some((n) => n.link.target))
      observer.observe(document.documentElement, {
        childList: true,
        subtree: true,
        characterData: true
      });
    layout();
    if (open) cards.get(open)?.open();
  }
  function navigate() {
    if (location.href === currentURL) return;
    currentURL = location.href;
    cancelPick?.();
    for (const card of cards.values()) card.el.remove();
    cards.clear();
    refresh().catch(() => {});
  }
  chrome.runtime.onMessage.addListener((m, sender, reply) => {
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
