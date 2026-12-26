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
        stop();
        call({
          type: 'anchor',
          id: message.id,
          tone: message.tone,
          key: message.key,
          create: message.create,
          target: identify(el),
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
      const title = noteTools.name(note);
      const heading = el.querySelector('header span');
      heading.textContent = title;
      heading.title = title + ' · Rename';
      el.querySelector('.pick').hidden = !missing;
      el.querySelector('.marker').title = missing
        ? 'Target missing · ' + title
        : title;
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
      '<span role="button" tabindex="0" aria-label="Rename note" dir="auto"></span><input maxlength="120" aria-label="Note title" dir="auto" hidden><button class="pick" hidden title="Target missing">Pick again</button><button class="more" aria-label="Note options">' +
      icon('more') +
      '</button><button class="collapse" title="Collapse" aria-label="Collapse note">' +
      icon('collapse') +
      '</button></header>' +
      '<textarea aria-label="Sticky note" dir="auto" placeholder="Write a note…" spellcheck="false"></textarea>' +
      '<footer><div class="palette"></div><button class="style" aria-label="Text style">Aa</button><span>Saved locally</span></footer>';
    const editor = el.querySelector('textarea');
    const bar = el.querySelector('header');
    const saved = el.querySelector('footer span');
    const card = { el, note, editor };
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
    const heading = bar.querySelector('span'),
      title = bar.querySelector('input');
    function rename() {
      heading.hidden = true;
      title.hidden = false;
      title.value = card.note.title || '';
      title.placeholder = noteTools.autoName(card.note);
      title.focus();
      title.select();
    }
    heading.onclick = () => {
      if (!card.moved) rename();
    };
    heading.onkeydown = (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        rename();
      }
    };
    title.onkeydown = (e) => {
      if (e.isComposing) return;
      if (e.key === 'Escape') {
        e.stopPropagation();
        title.value = card.note.title || '';
        editor.focus();
      }
      if (e.key === 'Enter') {
        e.preventDefault();
        editor.focus();
      }
    };
    title.onblur = () => {
      heading.hidden = false;
      title.hidden = true;
      const value = title.value.trim();
      if (value !== (card.note.title || '')) {
        card.note.title = value;
        change({ title: value });
        layout();
      }
    };
    bar.querySelector('.pick').onclick = () =>
      call({ type: 'repick', id: note.id }).catch(() =>
        notice('Reopen the note in the toolbar.')
      );
    bar.querySelector('.more').onclick = (e) => {
      const items = [
        [
          'Share note',
          () =>
            call({ type: 'share', id: note.id }).catch(() =>
              notice('Reopen Sticky Notes to share.')
            )
        ]
      ];
      if (card.note.title)
        items.push([
          'Use automatic title',
          () => {
            card.note.title = '';
            change({ title: '' });
            layout();
          }
        ]);
      noteTools.menu(e.currentTarget, items);
    };
    el.querySelector('.style').onclick = async (e) => {
      const at = e.currentTarget;
      const defaults = await call({ type: 'defaults', id: note.id });
      noteTools.chooseStyle(at, card.note, defaults, (style, save) => {
        Object.assign(card.note, style);
        noteTools.styleEditor(editor, card.note);
        change(style, undefined, save);
      });
    };
    palette(el.querySelector('.palette'), (tone) => {
      card.note.tone = tone;
      paint(el, tone);
      change({ tone });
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
      el.style.zIndex = ++top;
      const target = card.note.link.target;
      const anchor = target && resolve(target);
      if (reveal === true && target) {
        const start = Date.now();
        const revealTarget = () => {
          if (!el.isConnected || el.classList.contains('compact')) return;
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
          const box = found.getBoundingClientRect(),
            outline = document.createElement('div');
          outline.className = 'outline';
          Object.assign(outline.style, {
            left: box.left + 'px',
            top: box.top + 'px',
            width: box.width + 'px',
            height: box.height + 'px'
          });
          root.append(outline);
          setTimeout(() => outline.remove(), 1050);
          layout();
        };
        revealTarget();
      } else if (anchor && el.hidden)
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
    bar.querySelector('.collapse').onclick = close;
    el.onkeydown = (e) => {
      if (e.key === 'Escape') close();
    };
    bar.onpointerdown = (e) => {
      if (e.button !== 0 || e.target.closest('button,input')) return;
      card.moved = false;
      card.down = { x: e.clientX, y: e.clientY };
      e.preventDefault();
      e.target.setPointerCapture(e.pointerId);
      card.dragging = {
        x: e.clientX - el.offsetLeft,
        y: e.clientY - el.offsetTop
      };
    };
    bar.onpointermove = (e) => {
      if (
        card.dragging &&
        Math.hypot(e.clientX - card.down.x, e.clientY - card.down.y) > 3
      ) {
        card.moved = true;
        move(card, e.clientX - card.dragging.x, e.clientY - card.dragging.y);
      }
    };
    bar.onlostpointercapture = () => {
      if (!card.dragging) return;
      card.dragging = null;
      if (!card.moved) return;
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
  let pendingOpen,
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
    if (data.open) pendingOpen = data.open;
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
      noteTools.styleEditor(card.editor, n);
    }
    if (notes.some((n) => n.link.target))
      observer.observe(document.documentElement, {
        childList: true,
        subtree: true,
        characterData: true
      });
    layout();
    if (pendingOpen) {
      for (const card of cards.values()) card.el.classList.add('compact');
      const card = cards.get(pendingOpen);
      card?.open(true);
      if (card && pendingVisit === pendingOpen && !card.el.hidden)
        call({ type: 'revealed', id: pendingOpen }).catch(() => {});
      pendingVisit = pendingOpen = null;
      layout();
    }
  }
  function navigate() {
    if (location.href === currentURL) return;
    currentURL = location.href;
    arrival = true;
    pendingOpen = pendingVisit = null;
    cancelPick?.();
    for (const card of cards.values()) card.el.remove();
    cards.clear();
    refresh().catch(() => {});
  }
  chrome.runtime.onMessage.addListener((m, sender, reply) => {
    if (m.type === 'resume') {
      blocked = false;
      refresh().catch(() => {});
    }
    if (m.type === 'hide') {
      blocked = true;
      request++;
      pendingOpen = null;
      cancelPick?.();
      observer.disconnect();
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
