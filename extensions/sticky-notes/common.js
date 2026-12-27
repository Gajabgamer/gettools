// Shared by the toolbar and the isolated content script.
globalThis.stickyUI = (() => {
  const glyphs = {
    board: 'M3 3h7v9H3zM14 3h7v5h-7zM3 16h7v5H3zM14 12h7v9h-7z',
    down: 'M6 9l6 6 6-6',
    keyboard:
      'M2 5h20v14H2zM6 9h.1m4 0h.1m4 0h.1m4 0h.1M6 12h.1m4 0h.1m4 0h.1m4 0h.1M8 15h8',
    bell: 'M4 17h16l-2-4V9a6 6 0 0 0-12 0v4zM10 20q2 3 4 0M12 2v1',
    backup: 'M4 15v5h16v-5M12 3v12m-5-5 5 5 5-5',
    restore: 'M4 11a8 8 0 1 1 2 7M4 5v6h6M12 8v5l3 1',

    info: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 11v6M12 7h.01',
    camera: 'M3 7h4l2-3h6l2 3h4v13H3zM16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
    stack: 'M7 3h14v14H7zM3 7v14h14',
    top: 'M3 19V5h18v6M3 19h6M12 13h10v8H12zM6 10l2-2 2 2m-2-2v6',
    cloud: 'M6 18a5 5 0 0 1-.8-9.93A7 7 0 0 1 18.5 10a4 4 0 1 1 0 8Z',
    settings:
      'M9 4l1-2h4l1 2 2 1 2-.2 2 3.5-1.5 2v3l1.5 2-2 3.5-2-.2-2 1-1 2h-4l-1-2-2-1-2 .2-2-3.5 1.5-2v-3L3 8.3l2-3.5L7 5z M15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0',
    edit: 'm4 16 12-12q1-1 2 0l2 2q1 1 0 2L8 20l-5 1z M14 6l4 4',
    more: 'M5 12h.1M12 12h.1M19 12h.1',
    open: 'M14 4h6v6m0-6L10 14M10 5H5v15h15v-5',
    plus: 'M5 12h14M12 5v14',
    pin: 'm15 3 6 6-2 1-4 4v4l-1 1-9-9 1-1h4l4-4zM9.5 14.5 3 21',
    trash: 'M3 6h18M9 6V3h6v3m-10 0 1 13q0 2 2 2h8q2 0 2-2l1-13M10 10v7m4-7v7',
    search: 'M18 10a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0ZM16 16l5 5',
    page: 'M5 3h10l4 4v14H5zM14 3v5h5M9 12h6m-6 4h4',
    site: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM2 12h20M12 2Q3 12 12 22 21 12 12 2Z',
    element: 'M8 3H3v5m13-5h5v5M3 16v5h5m2-11 10 4-4 2-2 4zM16 16l5 5',
    quick: 'M3 4h18v11l-6 6H3zM15 21v-6h6M7 9h9m-9 4h4',
    check: 'm4 12 5 5L20 6',
    close: 'm6 6 12 12M6 18 18 6',
    collapse: 'M5 12h14',
    drag: 'M9 6h.1M15 6h.1M9 12h.1M15 12h.1M9 18h.1M15 18h.1',
    unlink:
      'M8 3v3M3 8h3m10 13v-3m5-2h-3M9 14l-1 1a4 4 0 0 0 6 6l3-3a4 4 0 0 0 0-6M15 10l1-1a4 4 0 0 0-6-6L7 6a4 4 0 0 0 0 6'
  };
  function icon(name) {
    return (
      '<svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18" stroke="currentColor" stroke-width="' +
      (name === 'more' ? 3.6 : name === 'drag' ? 3 : 1.8) +
      '" stroke-linejoin="round" stroke-linecap="round" fill="none"><path d="' +
      glyphs[name] +
      '"/></svg>'
    );
  }
  const colors = noteTools.noteTones.map((tone) => tone.name);
  function palette(box, select) {
    colors.forEach((name, i) => {
      const b = document.createElement('button');
      b.title = name;
      b.setAttribute('aria-label', name);
      b.dataset.tone = i;
      b.innerHTML = icon('check');
      b.onclick = () => select(i);
      box.append(b);
    });
  }
  function paint(box, tone) {
    box.dataset.tone = tone;
    box
      .querySelectorAll('button[data-tone]')
      .forEach((b) =>
        b.setAttribute('aria-pressed', Number(b.dataset.tone) === tone)
      );
  }
  const paperCSS =
    noteTools.noteTones
      .map(
        (tone, index) =>
          '[data-tone="' +
          index +
          '"]{--paper:' +
          tone.paper +
          ';--spot:' +
          tone.band +
          ';--ink:' +
          tone.ink +
          '}'
      )
      .join('\n') +
    `
 .palette{display:flex;align-items:center;gap:5px}
 .palette button{display:grid;place-items:center;background:var(--spot);color:#292823;border:1px solid #0002;border-radius:50%;width:20px;height:20px;padding:0}
 .palette button[aria-pressed=true]{outline:1.5px solid currentColor;outline-offset:1.5px}
 .palette button[aria-pressed=false] svg{display:none}
 .palette svg{width:13px;height:13px;stroke-width:2.6}
 .palette button:focus-visible{outline:2px solid #445cdb;outline-offset:2px}
 `;
  async function send(message) {
    const response = await chrome.runtime.sendMessage(message);
    if (!response?.ok)
      throw Error(response?.error || 'Reopen Sticky Notes and try again.');
    return response.value;
  }
  const shortcuts = {
    edit: ['Edit or finish', 'Alt+Shift+E'],
    settings: ['Note settings', 'Alt+Shift+S'],
    pin: ['Pin or unpin', 'Alt+Shift+P'],
    checklist: ['Add checklist item', 'Alt+Shift+C'],
    attach: ['Attach file', 'Alt+Shift+A']
  };
  const factoryKeys = () =>
    Object.fromEntries(Object.entries(shortcuts).map(([k, v]) => [k, v[1]]));
  function combo(e) {
    if (
      !/^Key[A-Z]$|^Digit[0-9]$/.test(e.code) ||
      !e.altKey ||
      e.metaKey ||
      e.getModifierState('AltGraph') ||
      e.ctrlKey === e.shiftKey
    )
      return '';
    return (e.ctrlKey ? 'Ctrl+Alt+' : 'Alt+Shift+') + e.code.slice(-1);
  }
  return {
    icon,
    palette,
    paint,
    paperCSS,
    send,
    shortcuts,
    factoryKeys,
    combo
  };
})();
