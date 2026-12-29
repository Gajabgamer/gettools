const { icon, send, paint, palette, paperCSS } = stickyUI;
const inline = globalThis.inlineNote;
let floating =
  inline?.id ||
  (location.hash.startsWith('#float=') ? location.hash.slice(7) : '');
let toolbarSettings = false;
let pip,
  disposeFiles,
  fileKey,
  newOwner = 'device';
const $ = (selector) =>
  pip?.document.querySelector(selector) || document.querySelector(selector);
if (floating) {
  document.documentElement.classList.add('floating');
  if (inline) document.documentElement.classList.add('attached');
  $('#paper').classList.add('reader');
}
const editor = $('#editor');
const query = $('#query');
const title = $('#title');
let defaults = {},
  allSites = false;
$('#settings').onclick = () =>
  chrome.tabs.create({ url: chrome.runtime.getURL('sync.html') });
$('#remember').onchange = () =>
  chrome.storage.local.set({ remember: $('#remember').checked });
const toggle = $('#auto input');
$('#sync').onclick = () =>
  chrome.tabs.create({ url: chrome.runtime.getURL('sync.html#sync') });
document.head.appendChild(document.createElement('style')).textContent =
  paperCSS;
document
  .querySelectorAll('[data-icon]')
  .forEach((i) => (i.innerHTML = icon(i.dataset.icon)));

let tabId,
  page,
  notes = [],
  current,
  deleted,
  onlyHere = true,
  revision = 0;
function warn(error) {
  $('#message').textContent = error.message;
  $('#message').hidden = false;
  if (floating) setTimeout(() => ($('#message').hidden = true), 6000);
}
function scope(note) {
  return note.link ? new URL(note.link.origin).host : 'Quick note';
}
function controls() {
  const kind = current.link?.kind ?? 'quick';
  const quick = !current.link;
  $('#switchQuick').hidden = !floating || !!inline || !quick;
  const launchLabel =
    quick && window.documentPictureInPicture
      ? 'Open Quick Note on top'
      : 'Open floating note';
  $('#float').title = launchLabel;
  $('#float').setAttribute('aria-label', launchLabel);
  const labels = { page: 'Page', site: 'Site', element: 'Element' };
  $('#scope').innerHTML = icon(kind) + '<span></span>';
  $('#scope span').textContent =
    (current.link ? labels[kind] + ' · ' : '') + scope(current);
  $('#pin').disabled = $('#del').disabled = !notes.includes(current);
  $('#pin').setAttribute('aria-pressed', current.pinned);
  $('#pin').title = current.pinned ? 'Unpin note' : 'Pin note';
  $('#detach').hidden = !current.link;
  $('#show').hidden = !current.here;
  if (title.ownerDocument.activeElement !== title)
    title.value = current.title || '';
  title.placeholder = noteTools.autoName(current);
  noteTools.styleEditor(editor, current);
  $('#rememberRow').hidden =
    !page || page.policy === 'blocked' || !!current.here;
  paint($('#paper'), current.tone);
  // A storage refresh must not overwrite the unsaved appearance selection.
  const swatches = $('#ns-config .palette');
  if (draft && swatches) paint(swatches, draft.tone);
  bindFiles();
  $('#paper').style.setProperty(
    '--alpha',
    (current.design?.alpha || 1) * 100 + '%'
  );
  if (floating || toolbarSettings) {
    const name = noteTools.name(current);
    $('#scope span').textContent = draft
      ? 'Note settings'
      : name === current.text.trim()
        ? scope(current)
        : name;
    $('#scope').title = scope(current);
    $('#noteSettings').hidden = !!draft;
    $('#paper').classList.toggle(
      'pending',
      !!(current.pending || current.review)
    );
  }
  $('#attachments').dispatchEvent(
    new CustomEvent('note-design', { detail: current.design || {} })
  );
  if (floating) document.title = noteTools.name(current);
}
let boards = {},
  boardFilter = '',
  toneFilter = -1;
const indexFor = (n) => (n.synced ? boards.synced : boards.local);
const boardFor = (n) =>
  (n.synced ? 'synced' : 'local') +
  ':' +
  (indexFor(n)?.membership[n.id] || 'inbox');
function openBoard(n, board, name) {
  if (n && !n.synced && !boards.local)
    return chrome.tabs.create({
      url: chrome.runtime.getURL('sync.html#boards')
    });
  return send({ type: 'board', id: n?.id, board, name }).catch(warn);
}
$('#board').onclick = () => {
  if (!boards.local && !boards.synced)
    return noteTools.menu(
      $('#board'),
      [
        [
          'Connect this browser',
          () =>
            chrome.tabs.create({
              url: chrome.runtime.getURL('sync.html#boards')
            })
        ],
        ['Open without connecting', () => openBoard()],
        ['Sign in to Desk', () => $('#sync').click()]
      ],
      'My Board'
    );
  return openBoard();
};
function moveBoard(n, at) {
  const index = indexFor(n);
  if (!index) return openBoard(n);
  const options = index.boards.map((b) => [b.name, () => openBoard(n, b.id)]);
  options.push([
    'Create board',
    () => {
      const name = ownerDoc().defaultView.prompt('Board name')?.trim();
      if (!name) return;
      if (name.length > 48)
        return warn(Error('Choose a name under 49 characters.'));
      openBoard(n, crypto.randomUUID(), name);
    }
  ]);
  noteTools.menu(
    at,
    options,
    'Move to board',
    index.boards.find((b) => b.id === (index.membership[n.id] || 'inbox'))?.name
  );
}
function filtersForNotes() {
  const used = new Set(notes.map(boardFor));
  const groups = [];
  for (const section of ['local', 'synced']) {
    for (const b of boards[section]?.boards || []) {
      const id = section + ':' + b.id;
      if (used.has(id))
        groups.push([
          id,
          b.name +
            (boards.local && boards.synced
              ? section === 'local'
                ? ' · Device'
                : ' · Synced'
              : '')
        ]);
    }
  }
  const tones = [...new Set(notes.map((n) => n.tone))]
    .filter((i) => noteTools.noteTones[i])
    .sort();
  return { groups, tones };
}
const filterButton = $('#filterOptions');
filterButton.onclick = () => {
  const { groups, tones } = filtersForNotes();
  const items = [];
  if (boardFilter || toneFilter >= 0)
    items.push([
      'Clear filters',
      () => {
        boardFilter = '';
        toneFilter = -1;
        list();
        query.focus();
      }
    ]);
  if (groups.length > 1)
    for (const [id, name] of groups) {
      items.push([
        (id === boardFilter ? 'Remove board filter · ' : 'Board · ') + name,
        () => {
          boardFilter = boardFilter === id ? '' : id;
          list();
          query.focus();
        }
      ]);
    }
  if (tones.length > 1)
    for (const i of tones) {
      items.push([
        (i === toneFilter ? 'Remove colour filter · ' : 'Colour · ') +
          noteTools.noteTones[i].name,
        () => {
          toneFilter = toneFilter === i ? -1 : i;
          list();
          query.focus();
        }
      ]);
    }
  noteTools.menu(filterButton, items, 'Filter notes');
};
function list() {
  const { groups, tones } = filtersForNotes();
  if (groups.length < 2 || !groups.some(([id]) => id === boardFilter))
    boardFilter = '';
  if (tones.length < 2 || !tones.includes(toneFilter)) toneFilter = -1;
  const active = Number(!!boardFilter) + Number(toneFilter >= 0);
  filterButton.hidden = groups.length < 2 && tones.length < 2;
  filterButton.setAttribute('aria-pressed', String(!!active));
  filterButton.firstChild.textContent = active
    ? 'Filters (' + active + ')'
    : 'Filters';
  const separateScopes =
    !!page && notes.some((n) => n.here) && notes.some((n) => !n.here);
  if (!separateScopes) onlyHere = false;
  $('#here').hidden = $('#all').hidden = !separateScopes;
  $('#filters').hidden = !separateScopes && filterButton.hidden;
  $('#libraryStatus').hidden = separateScopes && !filterButton.hidden;
  $('#libraryStatus').textContent = notes.some((n) => n.pending)
    ? 'Sync pending'
    : boards.synced
      ? 'Synced'
      : boards.local
        ? 'Desk linked'
        : 'On device';
  $('#libraryStatus').title = boards.issue || '';
  $('#here').setAttribute('aria-pressed', onlyHere);
  $('#all').setAttribute('aria-pressed', !onlyHere);
  $('#auto').hidden = !page || toggle.disabled;
  const term = query.value.trim().toLowerCase();
  const matches = notes
    .filter(
      (n) =>
        (!boardFilter || boardFor(n) === boardFilter) &&
        (toneFilter < 0 || n.tone === toneFilter)
    )
    .filter((n) =>
      [
        n.text,
        n.design?.tags || '',
        noteTools.name(n),
        n.suggestion || '',
        scope(n)
      ].some((s) => s.toLowerCase().includes(term))
    )
    .sort(
      (a, b) => Number(b.pinned) - Number(a.pinned) || b.updated - a.updated
    );
  const onPage = matches.filter((n) => n.here);
  $('#here span').textContent = onPage.length;
  $('#all span').textContent = matches.length;
  const items = onlyHere ? onPage : matches;
  const box = $('#notes');
  box.replaceChildren();
  for (const n of items) {
    const row = document.createElement('button');
    row.className = 'item';
    row.dataset.tone = n.tone;
    row.setAttribute('aria-current', n === current);
    row.innerHTML =
      '<span dir="auto"></span>' +
      (n.pinned ? icon('pin') : '') +
      '<small></small>' +
      icon(n.link?.kind ?? 'quick');
    row.querySelector('span').textContent = noteTools.name(n);
    row.title = n.link ? 'Open attached note' : 'Open Quick Note';
    row.querySelector('small').textContent =
      onlyHere || (n.link && noteTools.name(n) === scope(n))
        ? n.link.kind[0].toUpperCase() + n.link.kind.slice(1)
        : n.link
          ? scope(n)
          : '';
    const line = document.createElement('div');
    line.className = 'note-line';
    row.onclick = () => {
      if (n.link) return revisit(n);
      select(n);
      mode(true);
      if (navigator.userActivation.isActive) void launch();
    };
    line.append(row);
    {
      const edit = document.createElement('button');
      edit.className = 'edit';
      edit.title = 'Edit in toolbar';
      edit.setAttribute('aria-label', 'Edit ' + noteTools.name(n));
      edit.innerHTML = icon('edit');
      edit.onclick = () => {
        select(n);
        mode(!!n.design?.locked);
      };
      line.append(edit);
    }
    box.append(line);
  }
  if (!items.length) {
    const hint = document.createElement('p');
    hint.textContent =
      term || boardFilter || toneFilter >= 0
        ? 'No matching notes.'
        : onlyHere
          ? 'No notes on this page'
          : 'No notes yet';
    box.append(hint);
  }
}
async function revisit(note) {
  select(note);
  try {
    const result = await send({ type: 'revisit', id: note.id, tabId });
    if (result?.missing) {
      noteTools.menu(editor, [
        [
          'Open site homepage',
          async () => {
            await send({ type: 'revisit', id: note.id, tabId, homepage: true });
            window.close();
          }
        ],
        ['Edit here', () => noteTools.focusWriting(editor)]
      ]);
      warn(Error('No saved link. Visit the exact page to remember it.'));
      return;
    }
    if (result?.permission) {
      const choices = [];
      if (!result.syncHost)
        choices.push([
          'Allow on this site and open',
          async () => {
            try {
              if (
                await chrome.permissions.request({
                  origins: [result.permission]
                })
              )
                await revisit(note);
            } catch (e) {
              warn(e);
            }
          }
        ]);
      choices.push([
        'Open page without automatic display',
        async () => {
          await send({ type: 'revisit', id: note.id, tabId, manual: true });
          window.close();
        }
      ]);
      noteTools.menu(editor, choices);
      return;
    }
    window.close();
  } catch (e) {
    warn(e);
  }
}
function select(note) {
  $('#message').hidden = true;
  current = note || {
    id: crypto.randomUUID(),
    owner: newOwner,
    tone: 0,
    design: { paper: 'rules' },
    ...defaults,
    text: '',
    pinned: false,
    link: null
  };
  editor.value = current.text;
  $('#saved').textContent = saveLabel(current);
  controls();
  list();
  noteTools.focusWriting(editor, editor.value.length);
  editor.scrollTop = 0;
}
async function write(message) {
  const version = ++revision;
  $('#saved').textContent = 'Saving…';
  try {
    const saved = await send(message);
    if (version === revision && saved && current.id === saved.id) {
      current.synced = !!saved.synced;
      current.pending = !!saved.pending;
      $('#saved').textContent = saveLabel(saved);
    }
    return true;
  } catch (e) {
    $('#saved').textContent = 'Save failed';
    warn(e);
    return false;
  }
}
function patch(fields, asDefault = false) {
  const before = current.text;
  const create = !notes.includes(current);
  Object.assign(current, fields);
  if (create && !current.text && !current.title) {
    controls();
    return;
  }
  if (create) notes.push(current);
  if ('text' in fields) current.updated = Date.now();
  if (fields.link === null) {
    current.here = false;
    delete current.suggestion;
    current.canReturn = false;
  }
  const result = write({
    type: 'patch',
    before,
    id: current.id,
    patch: create
      ? { font: current.font, size: current.size, ...fields }
      : fields,
    asDefault,
    create,
    tone: current.tone
  });
  if (floating && ('text' in fields || 'title' in fields)) {
    pendingText = result;
    result.then((ok) => {
      if (pendingText === result) {
        unsaved = !ok;
        pendingText = null;
        $('#retry-edit').hidden = ok;
      }
    });
  }
  controls();
  list();
  return result;
}
title.onchange = () => {
  title.value = title.value.trim();
  patch({ title: title.value });
};
title.onkeydown = (e) => {
  if (e.isComposing) return;
  if (e.key === 'Escape') {
    e.preventDefault();
    e.stopPropagation();
    title.value = current.title || '';
    noteTools.focusWriting(editor);
  }
  if (e.key === 'Enter') {
    e.preventDefault();
    noteTools.focusWriting(editor);
  }
};
$('#style').onclick = (e) =>
  noteTools.chooseStyle(e.currentTarget, current, defaults, (style, save) => {
    if (save) {
      defaults = { ...defaults, ...style };
      chrome.storage.local.set({ noteDefaults: defaults });
    }
    patch(style, save);
  });
$('#more').onclick = (e) => {
  const at = e.currentTarget;
  const items = [
    [
      'Paper and reminders',
      () =>
        noteTools.customize(at, current.design || {}, (design) =>
          patch({ design })
        )
    ],
    [
      'Change placement',
      () => noteTools.placement(at, current.link?.kind || 'quick', place)
    ],
    [
      'Pocket',
      () =>
        chrome.tabs.create({ url: chrome.runtime.getURL('sync.html#pocket') })
    ],
    ['Share note', () => noteTools.shareNote(editor, current)]
  ];
  if (!inline && notes.includes(current))
    items.splice(
      0,
      0,
      ['Show on board', () => openBoard(current)],
      ['Move to board', () => moveBoard(current, at)]
    );
  if (!floating && !current.link && window.documentPictureInPicture)
    items.push(['Open in regular window', () => launch(false, false)]);
  if (!current.link && notes.includes(current))
    items.push([
      current.restore ? 'Stop reopening at startup' : 'Reopen at startup',
      () =>
        send({
          type: 'restoreWindow',
          id: current.id,
          enabled: !current.restore
        }).catch(warn)
    ]);
  if (page && !floating && notes.includes(current))
    items.push([
      'Add page snapshot',
      () => capturePage('snapshot', current.id)
    ]);
  if (current.title)
    items.push(['Use automatic title', () => patch({ title: '' })]);
  if (current.link)
    items.push([
      current.visit ? 'Cancel next visit reminder' : 'Show on next visit',
      () =>
        send({ type: 'visit', id: current.id, enabled: !current.visit }).catch(
          warn
        )
    ]);
  if (current.link?.key) {
    if (current.canReturn)
      items.push([
        'Forget page link',
        () => send({ type: 'forget', id: current.id })
      ]);
    else if (current.here && page?.policy !== 'blocked')
      items.push([
        'Remember this page',
        () => {
          if (
            page.policy !== 'exact' ||
            confirm(
              'Save the full link, including query or fragment, on this device?'
            )
          )
            send({
              type: 'remember',
              id: current.id,
              tabId,
              key: page.key,
              exact: true
            }).catch(warn);
        }
      ]);
  }
  if (notes.includes(current))
    items.push(['Delete note', () => $('#del').click()]);
  if (floating) {
    const actions = [
      [
        current.pinned ? 'Unpin from list' : 'Pin to list',
        () => patch({ pinned: !current.pinned })
      ]
    ];
    if (!current.design?.locked)
      actions.unshift(['Edit note', () => openMode('edit')]);
    if (window.documentPictureInPicture)
      actions.push([
        pip ? 'Stop keeping on top' : 'Keep on top',
        () => onTop.click()
      ]);
    return noteTools.menu(at, [
      ...actions,
      ...items.filter(([label]) =>
        [
          'Show on board',
          'Move to board',
          'Share note',
          'Delete note'
        ].includes(label)
      )
    ]);
  }
  noteTools.menu(at, items);
};
$('#attachments').addEventListener('note-links', ({ detail }) => {
  patch({
    text: detail.text,
    design: { ...current.design, links: detail.links }
  });
});
editor.oninput = () => patch({ text: editor.value });
palette($('.palette'), (tone) => patch({ tone }));
$('#pin').onclick = () => patch({ pinned: !current.pinned });
$('#detach').onclick = () => place('quick');
$('#new').onclick = () => {
  select();
  if (page && boards.prefs?.newType && boards.prefs.newType !== 'quick')
    void place(boards.prefs.newType);
};
$('#del').onclick = async () => {
  if (current.synced && !confirm('Move this note to trash on all devices?'))
    return;
  deleted = current;
  if (!(await write({ type: 'remove', id: current.id }))) return;
  if (floating) return dismiss();
  notes = notes.filter((n) => n !== current);
  $('#undo').hidden = false;
  select();
};
$('#undo button').onclick = async () => {
  if (!(await write({ type: 'undo', id: deleted.id }))) return;
  notes.push(deleted);
  $('#undo').hidden = true;
  select(deleted);
};
function drawer(show, focus = true) {
  $('#closeSearch').hidden = !show;
  $('#drawer').inert = !show;
  if (show && focus) {
    query.focus({ preventScroll: true });
    requestAnimationFrame(() => query.scrollIntoView({ block: 'nearest' }));
  } else if (!show) {
    query.value = '';
    boardFilter = '';
    toneFilter = -1;
    onlyHere = false;
    if (focus) query.blur();
  }
  list();
}
$('#here').onclick = () => {
  onlyHere = true;
  list();
};
$('#all').onclick = () => {
  onlyHere = false;
  list();
};
const openSearch = () => {
  if ($('#drawer').inert) drawer(true);
};
query.onfocus = openSearch;
query.onclick = openSearch;
$('#closeSearch').onclick = () => drawer(false);
query.oninput = () => {
  if ($('#drawer').inert) drawer(true);
  else list();
};
document.addEventListener('keydown', (e) => {
  if (
    e.key === 'Escape' &&
    !$('#drawer').inert &&
    !document.querySelector('dialog[open]')
  ) {
    e.preventDefault();
    drawer(false);
  }
});
$('#show').onclick = async () => {
  try {
    await send({ type: 'show', id: current.id, tabId, key: page.key });
    window.close();
  } catch (e) {
    warn(e);
  }
};
for (const button of document.querySelectorAll('[data-kind]'))
  button.onclick = () => place(button.dataset.kind);
// Browsers can suppress native confirmation prompts inside cross-origin frames.
function confirmAction(message, label = 'Attach note') {
  if (!inline) return confirm(message);
  return new Promise((resolve) => {
    noteTools.menu(
      editor,
      [
        [label, () => resolve(true)],
        ['Cancel', () => resolve(false)]
      ],
      message
    );
    document
      .querySelector('dialog.nt-sheet[open]')
      .addEventListener('close', () => resolve(false), { once: true });
  });
}
async function place(kind) {
  if (kind === 'quick') {
    if (!current.link) return;
    if (await patch({ link: null })) {
      if (inline) return dismiss();
      if (editing) return finish();
      onlyHere = false;
      list();
    }
    return;
  }
  try {
    if (floating) ({ tabId, page } = await send({ type: 'target' }));
    if (!page) throw Error('Open Sticky Notes on a website first.');
    if (
      (kind === 'site' || floating) &&
      !(await confirmAction(
        'Attach to ' +
          (kind === 'site' ? 'all of ' : '') +
          new URL(page.origin).host +
          '?'
      ))
    )
      return;
    const exact =
      kind !== 'site' &&
      $('#remember').checked &&
      page.policy === 'exact' &&
      (await confirmAction(
        'Save this full page link on this device?',
        'Save link'
      ));
    await send({
      type: 'place',
      kind,
      exact,
      id: current.id,
      create: !notes.includes(current),
      tone: current.tone,
      font: current.font,
      size: current.size,
      tabId,
      key: page.key
    });
    if (inline || !floating || kind !== 'element') dismiss();
  } catch (err) {
    warn(err);
  }
}
async function ensureNote() {
  if (notes.includes(current)) return;
  const n = current;
  if (
    !(await write({
      type: 'patch',
      id: n.id,
      patch: { text: n.text, title: n.title, font: n.font, size: n.size },
      create: true,
      tone: n.tone
    }))
  )
    throw Error('Save the note before adding files.');
  if (!notes.includes(n)) notes.push(n);
  controls();
  list();
}
function bindFiles() {
  const n = current,
    owner = n.owner || 'device',
    key = owner + n.id;
  if (fileKey === key) return;
  fileKey = key;
  disposeFiles?.();
  disposeFiles = noteFiles.mount($('#attachments'), {
    owner,
    id: n.id,
    drop: $('#paper'),
    confirmAction,
    ensure: ensureNote,
    design: n.design,
    onMedia: (items) => {
      if (
        !floating ||
        inline ||
        editing ||
        n.text ||
        !items[0]?.blob ||
        !items[0].type.startsWith('image/') ||
        window.autoFit
      )
        return;
      window.autoFit = true;
      createImageBitmap(items[0].blob)
        .then(async (img) => {
          const win = await chrome.windows.getCurrent();
          if (
            !editing &&
            win.type === 'popup' &&
            win.width <= 390 &&
            win.height <= 370
          ) {
            const width = Math.round(
              Math.min(
                screen.availWidth * 0.85,
                Math.max(380, img.width + 30),
                820
              )
            );
            const height = Math.round(
              Math.min(
                screen.availHeight * 0.85,
                Math.max(300, (width * img.height) / img.width + 112)
              )
            );
            await chrome.windows.update(win.id, { width, height });
          }
          img.close();
        })
        .catch(() => {});
    },
    transfer: sendCopy,
    recipient,
    remote:
      owner === 'device'
        ? undefined
        : (action, data) =>
            send({ type: 'files', action, id: n.id, owner, data })
  });
}
async function launch(detach = false, preferTop = true) {
  try {
    const selected = current;
    await ensureNote();
    if (selected.id !== current.id) return;
    const {
      availLeft: left,
      availTop: top,
      availWidth: width,
      availHeight: height
    } = screen;
    const session = !!(
      preferTop &&
      !current.link &&
      window.documentPictureInPicture &&
      navigator.userActivation.isActive
    );
    const host = await send({
      type: 'float',
      session,
      id: current.id,
      detach,
      area: { left, top, width, height }
    });
    if (session && host) {
      // Relay this click to a persistent window. The toolbar popup itself closes on blur.
      let ready = false;
      for (let i = 0; i < 32 && !ready; i++) {
        const response = await chrome.runtime
          .sendMessage({ type: 'resumeQuick', tab: host.tab, id: selected.id })
          .catch(() => null);
        ready = response?.handled;
        if (!ready) await new Promise((resolve) => setTimeout(resolve, 60));
      }
      if (!ready)
        await chrome.windows.update(host.window, {
          state: 'normal',
          focused: true
        });
    }
    if (!floating && !(await chrome.tabs.getCurrent())) window.close();
  } catch (e) {
    warn(e);
  }
}
function dismiss() {
  if (inline)
    return send({ type: 'inlineView', view: 'close' }).catch(() => {});
  pip?.close();
  window.close();
}
$('#float').onclick = () => launch();
const onTop = $('#top');
const ownerDoc = () => pip?.document || document;
let sessionTab,
  starting,
  returning = false,
  fallbackTimer;
let pipWindowId;
// The extension can move its own PiP window only if Chromium exposes it.
// Identify its single child tab by opener and geometry, never by focus or title.
async function findPinnedWindow(view) {
  for (let retry = 0; retry < 5 && !view.closed; retry++) {
    const windows = await chrome.windows.getAll({ populate: true });
    const matches = windows.filter(
      (w) =>
        w.tabs?.length === 1 &&
        w.tabs[0].openerTabId === sessionTab?.id &&
        Math.abs(w.left - view.screenX) <= 2 &&
        Math.abs(w.top - view.screenY) <= 2 &&
        Math.abs(w.width - view.outerWidth) <= 2 &&
        Math.abs(w.height - view.outerHeight) <= 2
    );
    if (matches.length === 1) return matches[0].id;
    await new Promise((resolve) => setTimeout(resolve, 60));
  }
}
function topControls() {
  const label = pip ? 'Stop keeping on top' : 'Keep on top';
  onTop.hidden = !floating || !!inline || !window.documentPictureInPicture;
  onTop.title = label;
  onTop.setAttribute('aria-label', label);
  onTop.setAttribute('aria-pressed', String(!!pip));
  const movable = !!floating && !inline && (!pip || pipWindowId != null);
  $('#moveWindow').hidden = $('#resizeWindow').hidden = !movable;
  $('#paper').classList.toggle('movable', movable);
}
topControls();
let needsCompactBounds = false;
async function restoreOwner() {
  const win = await chrome.windows.getCurrent();
  if (win.type !== 'popup') return;
  await chrome.windows.update(win.id, { state: 'normal', focused: true });
  if (needsCompactBounds) {
    needsCompactBounds = false;
    const { noteBounds = {} } = await chrome.storage.local.get('noteBounds');
    const { width = 312, height = 222 } = noteBounds[current.id] || {};
    await chrome.windows.update(win.id, {
      width: Math.min(width, screen.availWidth),
      height: Math.min(height, screen.availHeight)
    });
  }
}
async function stayOnTop() {
  if (pip || starting) return;
  starting = true;
  clearTimeout(fallbackTimer);
  try {
    const main = $('main');
    const win = await window.documentPictureInPicture.requestWindow({
      width: 294,
      height: 160,
      preferInitialWindowPlacement: true,
      disallowReturnToOpener: true
    });
    pip = win;
    const pinnedId = findPinnedWindow(win).catch(() => undefined);
    returning = false;
    for (const style of document.querySelectorAll(
      'style,link[rel=stylesheet]'
    )) {
      const copy = style.cloneNode(true);
      if (style.href) copy.href = style.href;
      win.document.head.append(copy);
    }
    win.document.documentElement.className =
      document.documentElement.className + ' on-top';
    const back = document.createElement('button');
    back.id = 'backToWindow';
    back.textContent = 'Return note to this window';
    back.onclick = leaveTop;
    document.body.append(back);
    win.document.body.append(main);
    win.document.addEventListener('keydown', handleShortcut, true);
    win.document.addEventListener('keydown', escapeEditor);
    win.document.addEventListener('pointerdown', () => tooltip?.(), true);
    topControls();
    win.addEventListener(
      'pagehide',
      () => {
        if (pip !== win) return;
        if (title.value.trim() !== (current.title || ''))
          void patch({ title: title.value.trim() });
        pip = null;
        pipWindowId = undefined;
        previousBounds = expanded = null;
        back.replaceWith(main);
        topControls();
        if (!returning) {
          window.close();
          return;
        }
        returning = false;
        void restoreOwner();
      },
      { once: true }
    );
    const pinned = await pinnedId;
    if (win.closed || pip !== win) return;
    pipWindowId = pinned;
    topControls();
    if (!current.link)
      await chrome.storage.session.set({
        quickSession: { tab: sessionTab.id, window: sessionTab.windowId }
      });
    if (!current.text && !current.design?.locked && !editing)
      await openMode('edit');
    if (sessionTab)
      await chrome.windows
        .update(sessionTab.windowId, { state: 'minimized' })
        .catch(() => {});
  } catch (e) {
    if (!pip) {
      await restoreOwner();
      warn(Error('Select the pin to keep this note on top.'));
    } else warn(e);
  } finally {
    starting = false;
  }
}
function leaveTop() {
  if (!pip) return;
  returning = true;
  pip.close();
}
onTop.onclick = () => (pip ? leaveTop() : stayOnTop());

async function switchQuick(id) {
  if (id === current.id) return;
  if (draft || ownerDoc().querySelector('dialog[open]')) {
    warn(Error('Finish the open panel before switching notes.'));
    return;
  }
  if (editing) await finish();
  if (editing || unsaved) return;
  const note = id && notes.find((n) => n.id === id && !n.link);
  if (id && !note) {
    warn(Error('That Quick Note is no longer available.'));
    return;
  }
  const previous = floating;
  select(note || undefined);
  floating = current.id;
  history.replaceState(null, '', '#float=' + floating);
  const keys = await chrome.storage.session.get('float:' + previous);
  if (keys['float:' + previous]?.tab === sessionTab.id)
    await chrome.storage.session.remove('float:' + previous);
  await chrome.storage.session.set({
    ['float:' + floating]: { tab: sessionTab.id, window: sessionTab.windowId }
  });
  mode(true);
  if (!note) await openMode('edit');
}
$('#switchQuick').onclick = (event) => {
  const choices = notes
    .filter((n) => !n.link)
    .sort((a, b) => b.updated - a.updated);
  noteTools.menu(
    event.currentTarget,
    [
      ['New Quick Note', () => void switchQuick()],
      ...choices.map((n) => [noteTools.name(n), () => void switchQuick(n.id)])
    ],
    'Quick Notes',
    noteTools.name(current)
  );
};
chrome.runtime.onMessage.addListener((message, sender, respond) => {
  if (
    message.type !== 'resumeQuick' ||
    !sessionTab ||
    message.tab !== sessionTab.id ||
    sender.url !== chrome.runtime.getURL('popup.html') ||
    !current ||
    current.link
  )
    return;
  // requestWindow must run directly in the activated message handler.
  const opening = stayOnTop();
  respond({ handled: true });
  opening
    .then(async () => {
      if (message.id !== current.id) {
        const snapshot = await send({ type: 'init', tabId, snapshot: true });
        boards = snapshot.boards || {};
        notes = snapshot.notes;
        await switchQuick(message.id);
      }
      pip?.focus();
    })
    .catch(warn);
});
toggle.onchange = async () => {
  const enabled = toggle.checked;
  const permission = { origins: [page.pattern] };
  try {
    if (enabled && !(await chrome.permissions.request(permission))) {
      throw Error(
        'Automatic display is off. You can still place notes manually.'
      );
    }
    if (!enabled) await chrome.permissions.remove(permission);
    await send({ type: 'restoreSite', enabled, tabId, key: page.key });
  } catch (e) {
    warn(e);
  }
  toggle.checked =
    (await chrome.permissions.getAll()).origins?.includes(page.pattern) ??
    false;
  list();
};
async function init() {
  tabId =
    inline?.tabId ||
    (await chrome.tabs.query({ active: true, currentWindow: true }))[0].id;
  const initial = await send({ type: 'init', tabId });
  const prefs = await chrome.storage.local.get([
    'stickyAccess',
    'stickySection'
  ]);
  applyAccess(prefs.stickyAccess);
  lastSection = prefs.stickySection || 'look';
  page = initial.page;
  defaults = initial.defaults;
  newOwner = initial.newOwner;
  $('#remember').checked = initial.remember;
  allSites = initial.allSites;
  toggle.disabled = initial.syncHost || allSites;
  $('#sync').dataset.connected = String(initial.connected);
  boards = initial.boards || {};
  notes = initial.notes;
  toggle.checked = initial.automatic;
  $('#capture').hidden = !page || !!floating;
  if (page) $('#auto strong').textContent = new URL(page.origin).host;
  else {
    $('#placement').hidden = true;
    $('#here').hidden = true;
  }
  const recent = notes.sort((a, b) => b.updated - a.updated);
  const local = recent.find((n) => n.here);
  onlyHere = false;
  $('main').inert = false;
  $('#new').disabled = false;
  if (floating) {
    const n = recent.find((n) => n.id === floating);
    if (!n) return dismiss();
    select(n);
    if (inline) {
      document.body.hidden = false;
      if (inline.action === 'share') {
        await resizeFor('settings');
        noteTools.shareNote(editor, current);
        document
          .querySelector('dialog.nt-sheet[open]')
          .addEventListener('close', dismiss, { once: true });
        return;
      }
      await openMode(inline.action);
      return;
    }
    sessionTab = await chrome.tabs.getCurrent();
    const key = 'intent:' + floating;
    const intent = (await chrome.storage.session.get(key))[key];
    await chrome.storage.session.remove(key);
    if (intent === 'quickSession') {
      needsCompactBounds = true;
      if (!pip && !starting)
        fallbackTimer = setTimeout(() => {
          if (!pip && !starting) void restoreOwner();
        }, 2800);
    } else if (intent !== undefined) openMode(intent);
  } else {
    const prefs = boards.prefs || {};
    select(
      prefs.start === 'blank'
        ? undefined
        : prefs.start === 'recent'
          ? recent[0]
          : local || recent.find((n) => !n.link)
    );
    drawer(!!prefs.expanded, false);
  }
}
init().catch((err) => (inline ? dismiss() : warn(err)));

function saveLabel(n) {
  return n.review
    ? 'Needs review'
    : n.pending
      ? 'Waiting to sync'
      : n.synced
        ? 'Synced'
        : 'Saved locally';
}
let refreshTimer;
chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== 'local' || !current) return;
  if (changes.boardMedia)
    window.dispatchEvent(
      new CustomEvent('board-media', { detail: changes.boardMedia.newValue.id })
    );
  if (changes.stickyAccess) applyAccess(changes.stickyAccess.newValue);
  if (changes.stickySection)
    lastSection = changes.stickySection.newValue || 'look';
  if (changes.desk && !changes.desk.newValue) {
    if (current.synced && floating) return dismiss();
    if (current.synced) select();
    deleted = null;
    $('#undo').hidden = true;
    $('#sync').dataset.connected = 'false';
  }
  clearTimeout(refreshTimer);
  refreshTimer = setTimeout(async () => {
    const turn = revision;
    const snapshot = await send({ type: 'init', tabId, snapshot: true }).catch(
      () => null
    );
    if (!snapshot || turn !== revision) return;
    const selected = notes.includes(current);
    boards = snapshot.boards || {};
    notes = snapshot.notes;
    defaults = snapshot.defaults;
    newOwner = snapshot.newOwner;
    $('#remember').checked = snapshot.remember;
    const active = notes.find((n) => n.id === current.id);
    if (active) {
      if (
        floating &&
        active.link &&
        (!current.link ||
          current.link.kind !== active.link.kind ||
          current.link.key !== active.link.key ||
          JSON.stringify(current.link.target) !==
            JSON.stringify(active.link.target))
      )
        return dismiss();
      current = active;
      if (unsaved || pendingText) current.text = editor.value;
      else if (editor.value !== active.text) {
        editor.value = active.text;
        if (floating && !editing) mode(true);
      }
      $('#saved').textContent = saveLabel(active);
      controls();
    } else if (selected) {
      if (floating) return dismiss();
      select();
    }
    list();
  }, 120);
});

async function capturePage(kind, id) {
  if (!page) return;
  if (
    kind === 'snapshot' &&
    !confirm(
      'Save a screenshot and source link locally? Private or parameterized links keep only the site address.'
    )
  )
    return;
  try {
    await send({ type: 'capture', kind, id, key: page.key, tabId });
    if (!(await chrome.tabs.getCurrent())) window.close();
  } catch (e) {
    warn(e);
  }
}
$('#capture').onclick = (e) =>
  noteTools.menu(
    e.currentTarget,
    [
      ['Visible page', () => capturePage('screen')],
      ['Select area', () => capturePage('area')],
      ['Full page', () => capturePage('full')],
      ['Website snapshot', () => capturePage('snapshot')],
      ['Selected text', () => capturePage('selection')]
    ],
    'Capture'
  );
chrome.runtime.onMessage.addListener((m) => {
  if (
    inline?.action === 'share' &&
    m.type === 'inlineOutside' &&
    m.token === inline.token
  ) {
    void dismiss();
    return;
  }
  if (
    inline &&
    m.type === 'inlineOutside' &&
    m.token === inline.token &&
    !draft?.dirty &&
    !document.querySelector('dialog[open],[data-picking]')
  ) {
    if (editing) paper.dispatchEvent(new CustomEvent('finish-writing'));
    if (draft && !draft.dirty) void finish();
    return;
  }
  if (
    m.type === 'focusEditor' &&
    !inline &&
    floating &&
    m.id === floating &&
    current
  )
    openMode(m.action?.write ? { ...m.action, attached: false } : m.action);
  if (m.type === 'mediaChanged' && m.id === current?.id) {
    fileKey = '';
    bindFiles();
  }
});

let editing = false,
  draft,
  previousBounds,
  expanded,
  stopWriting,
  pendingText,
  unsaved = false,
  lastSection = 'look',
  sizeTask = Promise.resolve();
const paper = $('#paper');
if (!floating) {
  // Collapsing on pointerdown can move a list row out from under the pointer before click.
  document.addEventListener(
    'click',
    (event) => {
      if (
        toolbarSettings ||
        !current?.text.trim() ||
        paper.contains(event.target) ||
        document.querySelector('dialog[open],[data-picking]') ||
        editor.classList.contains('ns-hide')
      )
        return;
      mode(true);
    },
    true
  );
}
$('#attachments').addEventListener('click', (e) => {
  if (editing || current.design?.locked) return;
  if (!floating) {
    if (!editor.classList.contains('ns-hide')) return;
    const caret = noteTools.writingPosition(e, current.text);
    if (caret === null) return;
    mode(false);
    noteTools.focusWriting(editor, caret);
    return;
  }
  const caret = noteTools.writingPosition(e, current.text);
  if (caret !== null) openMode({ write: true, caret });
});
$('#retry-edit').onclick = async () => {
  if (await patch({ text: editor.value, title: title.value.trim() })) {
    $('#message').hidden = true;
    await finish();
  }
};
// At fractional display scales Chromium rounds outer bounds outwards, even
// on position-only updates. Keep the original dimensions throughout a drag.
async function moveWindow(id, bounds, origin) {
  // Reuse the measured frame correction for subsequent pointer events.
  const request = { ...bounds, ...origin.frame };
  let moved = await chrome.windows.update(id, request);
  for (let attempt = 0; attempt < 4; attempt++) {
    const dw = moved.width - bounds.width;
    const dh = moved.height - bounds.height;
    if ((!dw && !dh) || Math.abs(dw) > 2 || Math.abs(dh) > 2) break;
    // Some fractional pixel positions skip the requested size entirely.
    // Try the adjacent pixel on the affected axis before the last correction.
    if (attempt === 2) {
      const screen = origin.view.screen;
      if (dw) request.left += request.left > screen.availLeft ? -1 : 1;
      if (dh) request.top += request.top > screen.availTop ? -1 : 1;
    }
    request.width -= dw;
    request.height -= dh;
    moved = await chrome.windows.update(id, request);
  }
  if (moved.width === bounds.width && moved.height === bounds.height)
    origin.frame = { width: request.width, height: request.height };
  return moved;
}
function adjustWindow(origin, bounds) {
  const { view } = origin;
  const id = view === window ? sessionTab?.windowId : pipWindowId;
  if (id == null) return;
  origin.latest = bounds;
  sizeTask = sizeTask
    .catch(() => {})
    .then(async () => {
      if ((pip || window) !== view || view.closed || origin.latest !== bounds)
        return;
      const moved =
        bounds.left == null
          ? await chrome.windows.update(id, bounds)
          : await moveWindow(id, bounds, origin);
      if (previousBounds && bounds.left != null)
        Object.assign(previousBounds, { left: moved.left, top: moved.top });
    })
    .catch(() => {
      if (!view.closed)
        warn(Error('Use the browser title bar or window edge.'));
    });
}
function enableGrip(handle, resize = false) {
  let origin;
  function update(o, dx, dy) {
    const s = o.view.screen;
    if (resize) {
      adjustWindow(o, {
        width: Math.min(s.availWidth, Math.max(248, Math.round(o.width + dx))),
        height: Math.min(
          s.availHeight,
          Math.max(180, Math.round(o.height + dy))
        )
      });
    } else {
      // Move by whole physical pixels so both edges retain their alignment.
      const snap = (pos, delta, min, max) => {
        const units = Math.max(
          Math.ceil((min - pos) / o.step),
          Math.min(Math.round(delta / o.step), Math.floor((max - pos) / o.step))
        );
        return pos + units * o.step;
      };
      adjustWindow(o, {
        width: o.width,
        height: o.height,
        left: snap(
          o.left,
          dx,
          s.availLeft,
          s.availLeft + s.availWidth - o.width
        ),
        top: snap(o.top, dy, s.availTop, s.availTop + s.availHeight - o.height)
      });
    }
  }
  function start(view) {
    const step =
      [1, 2, 3, 4, 5].find((n) =>
        Number.isInteger(n * view.devicePixelRatio)
      ) || 1;
    return {
      view,
      step,
      left: view.screenX,
      top: view.screenY,
      width: view.outerWidth,
      height: view.outerHeight
    };
  }
  handle.onpointerdown = (ev) => {
    if (ev.button !== 0 || !paper.classList.contains('movable')) return;
    ev.preventDefault();
    handle.setPointerCapture(ev.pointerId);
    origin = { ...start(pip || window), x: ev.screenX, y: ev.screenY };
  };
  handle.onlostpointercapture = () => {
    origin = null;
  };
  handle.onpointermove = (ev) => {
    if (!origin) return;
    const dx = ev.screenX - origin.x,
      dy = ev.screenY - origin.y;
    if (!origin.dragging && Math.hypot(dx, dy) < 3) return;
    origin.dragging = true;
    update(origin, dx, dy);
  };
  handle.onkeydown = (ev) => {
    const delta = {
      ArrowLeft: [-1, 0],
      ArrowRight: [1, 0],
      ArrowUp: [0, -1],
      ArrowDown: [0, 1]
    }[ev.key];
    if (!delta || !paper.classList.contains('movable')) return;
    ev.preventDefault();
    update(start(pip || window), delta[0] * 12, delta[1] * 12);
  };
}
enableGrip($('#moveWindow'));
enableGrip($('#scope'));
enableGrip($('#resizeWindow'), true);
function resizeFor(section) {
  if (inline)
    return send({ type: 'inlineView', view: section || 'close' }).catch(
      () => {}
    );
  if (!floating || (pip && pipWindowId == null)) return Promise.resolve();
  const view = pip || window;
  const screen = view.screen;
  sizeTask = sizeTask
    .catch(() => {})
    .then(async () => {
      if (view !== (pip || window) || view.closed) return;
      const win = pip
        ? await chrome.windows.get(pipWindowId)
        : await chrome.windows.getCurrent();
      if ((!pip && win.type !== 'popup') || win.state !== 'normal') return;
      const key = 'resizing:' + win.id;
      if (!previousBounds && !section) return;
      if (!previousBounds) {
        previousBounds = {
          width: win.width,
          height: win.height,
          left: win.left,
          top: win.top
        };
        if (!pip) await chrome.storage.session.set({ [key]: true });
      } else if (expanded) {
        // PiP may round or constrain its temporary editor size at high DPI.
        // Restore the size chosen in read mode and retain deliberate moves.
        const keys = pip ? ['left', 'top'] : ['width', 'height', 'left', 'top'];
        for (const k of keys)
          if (Math.abs(win[k] - expanded[k]) > 2) previousBounds[k] = win[k];
      }
      const b = previousBounds;
      const width = Math.min(
        screen.availWidth,
        section === 'settings'
          ? Math.max(b.width, pip ? 392 : 420)
          : section === 'write' && pip
            ? Math.max(340, b.width)
            : b.width
      );
      const height = Math.min(
        screen.availHeight,
        section === 'settings'
          ? Math.max(pip ? 458 : 500, b.height)
          : section === 'write'
            ? pip
              ? Math.max(b.height, 272)
              : b.height + 54
            : b.height
      );
      const left = Math.max(
        screen.availLeft,
        Math.min(b.left, screen.availLeft + screen.availWidth - width)
      );
      const top = Math.max(
        screen.availTop,
        Math.min(b.top, screen.availTop + screen.availHeight - height)
      );
      try {
        expanded = await chrome.windows.update(win.id, {
          width,
          height,
          left,
          top
        });
      } finally {
        if (!section) {
          previousBounds = expanded = null;
          if (!pip) await chrome.storage.session.remove(key);
        }
      }
    });
  return sizeTask.catch(() => {});
}
async function savedText() {
  if (title.value.trim() !== (current.title || ''))
    patch({ title: title.value.trim() });
  while (pendingText) await pendingText;
  if (unsaved) {
    $('#retry-edit').hidden = false;
    warn(Error('Your edit is still here. Save it before closing.'));
    return false;
  }
  return true;
}
$('#attachments').addEventListener('private-edit', () => openMode('edit'));
function mode(read) {
  $('#attachments').dispatchEvent(new CustomEvent('reading', { detail: read }));
}
const panel = $('#ns-config'),
  tabs = $('#ns-tabs'),
  actions = $('#ns-actions');
$('#noteSettings').onclick = async () => {
  if (floating) return openMode('settings');
  try {
    await ensureNote();
    toolbarSettings = true;
    document.documentElement.classList.add('toolbar-settings', 'floating');
    await openMode('settings');
  } catch (err) {
    warn(err);
  }
};
async function openMode(action) {
  if (!floating && !toolbarSettings) return;
  if (action === 'edit' || action?.write || action === 'settings') {
    const settings = action === 'settings';
    if (draft || (editing && !settings)) return;
    if (!settings && current.design?.locked) return;
    if (editing && !(await savedText())) return;
    const viewer = ownerDoc().querySelector('dialog.ns-expanded[open]');
    if (viewer) viewer.close();
    stopWriting?.();
    stopWriting = null;
    editing = true;
    if (tooltip) tooltip();
    paper.classList.remove('reader', 'writing');
    paper.toggleAttribute('data-inline', !settings);
    if (!settings) {
      paper.classList.add('writing');
      $('#noteSettings').before(title);
      controls();
      mode(false);
      if (inline) await resizeFor('write');
      const pos = Number.isInteger(action?.caret)
        ? action.caret
        : editor.value.length;
      noteTools.focusWriting(editor, pos);
      stopWriting = noteTools.watchWriting(paper, () => {
        if (!draft) void finish();
      });
      if (!inline) await resizeFor('write');
      return;
    }
    editor.before(title);
    draft = {
      tone: current.tone || 0,
      font: current.font || 'clean',
      size: current.size || 'regular',
      design: { paper: 'plain', ...current.design },
      pinned: !!current.pinned,
      restore: !!current.restore,
      visit: !!current.visit,
      access: structuredClone(access)
    };
    paper.classList.add('studio');
    tabs.hidden = actions.hidden = false;
    controls();
    mode(false);
    showPanel(
      ['look', 'where', 'when', 'access'].includes(lastSection)
        ? lastSection
        : 'look'
    );
    tabs.querySelector('[aria-pressed=true]')?.focus({ preventScroll: true });
    await resizeFor('settings');
  } else if (Number.isInteger(action) && editing) {
    if (draft?.dirty || !(await savedText())) {
      warn(Error('Save or cancel your changes before playing.'));
      return;
    }
    await finish();
    return openMode(action);
  } else if (Number.isInteger(action)) {
    for (let i = 0; i < 40; i++) {
      const link = ownerDoc().querySelectorAll('.nl-launch')[action];
      if (link) {
        link.click();
        return;
      }
      await new Promise((r) => setTimeout(r, 70));
    }
    warn(Error('Reopen this note to view the link.'));
  }
}
async function finish() {
  if (!editing) return;
  if (!draft) {
    if (!(await savedText()) || !editing || draft) return;
  }
  stopWriting?.();
  stopWriting = null;
  stopRecording?.();
  tooltip?.();
  $('#message').hidden = true;
  const restoreFocus = !!draft;
  editing = false;
  draft = null;
  tabs.hidden = panel.hidden = actions.hidden = true;
  panel.replaceChildren();
  paper.classList.remove('studio', 'writing');
  paper.removeAttribute('data-inline');
  paper.classList.add('reader');
  editor.before(title);
  controls();
  mode(true);
  if (restoreFocus && !inline)
    $('#noteSettings').focus({ preventScroll: true });
  if (toolbarSettings) {
    toolbarSettings = false;
    document.documentElement.classList.remove('toolbar-settings', 'floating');
    paper.classList.remove('reader');
    $('#noteSettings').hidden = false;
    controls();
    mode(true);
    return;
  }
  await resizeFor(null);
}
function element(parent, tag, text = '', cls = '') {
  const el = document.createElement(tag);
  el.textContent = text;
  if (cls) el.className = cls;
  parent.append(el);
  return el;
}
function showPanel(which) {
  tooltip?.();
  stopRecording?.();
  paper.dataset.tab = which;
  for (const b of tabs.children)
    b.setAttribute('aria-pressed', String(b.dataset.panel === which));
  panel.replaceChildren();
  panel.hidden = false;
  $('#ns-reset').hidden = which !== 'look';
  $('#ns-apply').textContent = 'Save';
  $('#ns-cancel').hidden = false;
  const d = draft.design;
  function row(label) {
    const line = element(panel, 'div', '', 'pref');
    const caption = element(line, 'span', label);
    if (helpText[label]) info(caption, label, helpText[label]);
    return line;
  }
  function changed() {
    draft.dirty = true;
    if (which !== 'access') draft.noteDirty = true;
    preview();
  }
  function field(label, key, type, source = d) {
    const input = element(row(label), 'input');
    input.type = type;
    input.setAttribute('aria-label', label);
    if (type === 'checkbox') input.checked = !!source[key];
    else input.value = source[key] || '';
    input.oninput = () => {
      source[key] = type === 'checkbox' ? input.checked : input.value;
      changed();
    };
    return input;
  }
  function options(label, source, key, values) {
    const group = element(row(label), 'div', '', 'choices');
    for (const [val, name] of values) {
      const b = element(group, 'button', name);
      b.setAttribute(
        'aria-pressed',
        String((source[key] || values[0][0]) === val)
      );
      b.onclick = () => {
        source[key] = val;
        for (const item of group.children)
          item.setAttribute('aria-pressed', String(item === b));
        changed();
      };
    }
  }
  let sample, swatches;
  function preview() {
    if (!sample) return;
    sample.textContent = (
      current.text
        .replace(/\[\[media:[a-f0-9-]+\]\]/gi, '')
        .replace(/https?:\/\/\S+/gi, '')
        .split('\n')
        .map((line) => line.replace(/^\s*(?:[-*]\s+)?\[[ xX]\]\s*/, '').trim())
        .filter(Boolean)
        .slice(0, 2)
        .join('\n') ||
      current.title ||
      'A note for later'
    ).slice(0, 90);
    paint(sample.parentNode, draft.tone);
    noteTools.styleEditor(sample, draft);
    noteTools.applyDesign(sample, d);
    sample.style.backgroundColor =
      'color-mix(in srgb,var(--paper) ' +
      (d.alpha || 1) * 100 +
      '%,transparent)';
    paint(swatches, draft.tone);
  }
  if (which === 'look') {
    if (draft.resetDefaults) {
      element(
        panel,
        'div',
        'Save to reset this note and new notes.',
        'reset-message'
      ).setAttribute('role', 'status');
    }
    const mini = element(panel, 'div', '', 'sample-note');
    const cap = element(mini, 'div', '', 'sample-head');
    cap.innerHTML = icon(current.link?.kind || 'quick');
    element(cap, 'span', current.title || current.suggestion || scope(current));
    sample = element(mini, 'div', '', 'sample');
    swatches = element(row('Color'), 'div', '', 'palette');
    palette(swatches, (t) => {
      draft.tone = t;
      changed();
    });
    options('Paper', d, 'paper', [
      ['rules', 'Ruled'],
      ['dots', 'Dots'],
      ['grid', 'Grid'],
      ['plain', 'Boring']
    ]);
    options('Font', draft, 'font', [
      ['clean', 'Sans'],
      ['serif', 'Serif'],
      ['mono', 'Mono'],
      ['hand', 'Hand']
    ]);
    options('Text size', draft, 'size', [
      ['small', 'Small'],
      ['regular', 'Regular'],
      ['large', 'Large']
    ]);
    options('Alignment', d, 'align', [
      ['left', 'Left'],
      ['center', 'Center'],
      ['right', 'Right']
    ]);
    const range = field('Opacity', 'alpha', 'range');
    range.min = 45;
    range.max = 100;
    range.value = Math.round((d.alpha || 1) * 100);
    const amount = element(range.parentNode, 'output', range.value + '%');
    range.oninput = () => {
      d.alpha = Number(range.value) / 100;
      amount.textContent = range.value + '%';
      changed();
    };
    const useDefault = field(
      'Use as default for new notes',
      'useDefault',
      'checkbox',
      draft
    );
    useDefault.oninput = () => {
      draft.dirty = true;
      draft.useDefault = useDefault.checked;
      draft.resetDefaults = false;
      panel.querySelector('.reset-message')?.remove();
      reset.disabled = false;
      reset.textContent = 'Reset defaults';
    };
    const reset = element(
      panel,
      'button',
      draft.resetDefaults ? 'Reset pending' : 'Reset defaults',
      'clear'
    );
    reset.disabled = !!draft.resetDefaults;
    reset.onclick = () => {
      draft.resetDefaults = true;
      draft.useDefault = false;
      resetAppearance();
    };
    preview();
  } else if (which === 'access') {
    accessibility(draft.access, () => {
      draft.accessDirty = true;
      draft.dirty = true;
    });
  } else if (which === 'where') {
    const kind = current.link?.kind || 'quick';
    element(
      panel,
      'h2',
      current.link ? new URL(current.link.origin).hostname : 'Note type'
    );
    for (const [k, label, hint] of [
      ['quick', 'Quick', 'Open anywhere'],
      ['page', 'Page', 'Only this page'],
      ['site', 'Site', 'Across this website'],
      [
        'element',
        'Element',
        kind === 'element' ? 'Pick again' : 'Choose an item on the page'
      ]
    ]) {
      const b = element(panel, 'button', '', 'option');
      b.innerHTML = icon(k);
      const line = element(b, 'span', label);
      element(line, 'small', hint);
      b.setAttribute('aria-pressed', String(k === kind));
      if (k === kind) b.insertAdjacentHTML('beforeend', icon('check'));
      b.onclick = async () => {
        if (draft.dirty) {
          warn(Error('Save or cancel your settings before moving this note.'));
          return;
        }
        await place(k);
      };
    }
    const siteStatus = element(panel, 'p', 'Checking site access…');
    send({ type: 'target' })
      .then(({ page: target, automatic }) => {
        siteStatus.textContent =
          new URL(target.origin).host +
          (automatic
            ? ' · Automatic display enabled'
            : ' · Access for this visit only');
      })
      .catch(() => {
        siteStatus.textContent =
          'Open Sticky Notes from the toolbar on the site you want to use.';
      });
    const help = element(panel, 'div', 'Site access', 'site-help');
    info(
      help,
      'Site access',
      'Automatic display lets notes reappear when you return. Grant access from the toolbar. Press Escape to stop picking an element.'
    );
  } else {
    field('Pin note', 'pinned', 'checkbox', draft);
    field('Lock text', 'locked', 'checkbox');
    if (!current.link) field('Open at startup', 'restore', 'checkbox', draft);
    else if (current.link.key)
      field('Show on next visit', 'visit', 'checkbox', draft);
    const tags = field('Tags', 'tags', 'text');
    tags.maxLength = 180;
    tags.placeholder = 'Separate with commas';
    element(panel, 'h2', 'Reminder');
    const when = field('Local time', 'remind', 'datetime-local');
    if (d.remind) {
      const t = new Date(d.remind);
      when.value = new Date(+t - t.getTimezoneOffset() * 60000)
        .toISOString()
        .slice(0, 16);
    }
    when.oninput = () => {
      d.remind = when.value ? new Date(when.value).getTime() : 0;
      changed();
    };
    options('Repeat', d, 'repeat', [
      ['once', 'Once'],
      ['daily', 'Daily'],
      ['weekly', 'Weekly']
    ]);
    field('Notification sound', 'sound', 'checkbox');
    const clear = element(panel, 'button', 'Clear reminder', 'clear');
    clear.onclick = () => {
      d.remind = 0;
      when.value = '';
      changed();
    };
  }
  panel.scrollTop = 0;
}
for (const b of tabs.children)
  b.onclick = () => {
    lastSection = b.dataset.panel;
    void chrome.storage.local.set({ stickySection: lastSection });
    showPanel(lastSection);
  };
$('#ns-reset').onclick = resetAppearance;
function resetAppearance() {
  Object.assign(draft, {
    font: 'clean',
    size: 'regular',
    tone: 0,
    dirty: true,
    noteDirty: true
  });
  Object.assign(draft.design, { alpha: 1, paper: 'rules', align: 'left' });
  showPanel('look');
}
$('#ns-cancel').onclick = finish;
async function saveDraft() {
  if (!draft?.dirty) return true;
  const { tone, font, size, pinned, design, restore, visit } = draft;
  try {
    if (draft.noteDirty && restore !== !!current.restore && !current.link)
      await send({ type: 'restoreWindow', id: current.id, enabled: restore });
    if (draft.noteDirty && visit !== !!current.visit && current.link?.key)
      await send({ type: 'visit', id: current.id, enabled: visit });
    if (draft.noteDirty && !(await patch({ tone, font, size, pinned, design })))
      return false;
    const prefs = {};
    if (draft.accessDirty) prefs.stickyAccess = draft.access;
    if (draft.useDefault) {
      const { alpha = 1, paper = 'plain', align = 'left' } = design;
      prefs.noteDefaults = {
        tone,
        font,
        size,
        design: { alpha, paper, align }
      };
    } else if (draft.resetDefaults) prefs.noteDefaults = {};
    if (Object.keys(prefs).length) await chrome.storage.local.set(prefs);
    if (prefs.noteDefaults) defaults = prefs.noteDefaults;
    draft.dirty = false;
    return true;
  } catch (e) {
    warn(e);
    return false;
  }
}
$('#ns-apply').onclick = async () => {
  const apply = $('#ns-apply');
  if (apply.disabled) return;
  apply.disabled = true;
  $('#ns-cancel').disabled = true;
  panel.inert = true;
  tabs.inert = true;
  const notice = draft?.useDefault
    ? 'Default appearance saved'
    : draft?.resetDefaults
      ? 'Note and defaults reset'
      : '';
  try {
    if (await saveDraft()) {
      await finish();
      if (notice) {
        const toast = element(paper, 'span', notice, 'notice');
        toast.setAttribute('role', 'status');
        setTimeout(() => toast.remove(), 1900);
      }
    }
  } finally {
    apply.disabled = false;
    $('#ns-cancel').disabled = false;
    panel.inert = tabs.inert = false;
  }
};
document.addEventListener('keydown', escapeEditor);
function escapeEditor(e) {
  if (
    e.key === 'Escape' &&
    !e.isComposing &&
    editing &&
    !$('#ns-apply').disabled &&
    !e.defaultPrevented &&
    !ownerDoc().querySelector('dialog[open]') &&
    !ownerDoc().fullscreenElement
  )
    void finish();
}

const helpText = {
  Opacity: 'Only the paper fades. Text and pictures stay clear.',
  'Use as default for new notes':
    'Reuse this appearance on this device. Existing notes, reminders and permissions stay unchanged.',
  'Pin note': 'Keep this note near the top of the list.',
  'Lock text':
    'Prevent typing and checklist changes until you unlock the note.',
  'Open at startup': 'Open this floating note when your browser starts.',
  'Show on next visit': 'Open this note the next time you visit its page.',
  'Local time': 'Reminders follow the clock on this device.',
  'Notification sound':
    'Your browser and system notification settings can mute sounds.'
};
let tooltip;
function info(parent, label, body) {
  const b = element(parent, 'button', '', 'info');
  b.innerHTML = icon('info');
  b.setAttribute('aria-label', 'About ' + label);
  const tip = element(parent, 'span', body, 'info-tip');
  tip.id = 'tip-' + crypto.randomUUID();
  tip.hidden = true;
  tip.setAttribute('role', 'tooltip');
  b.setAttribute('aria-describedby', tip.id);
  const close = () => {
    tip.hidden = true;
    if (tooltip === close) tooltip = null;
  };
  const show = () => {
    tooltip?.();
    tooltip = close;
    tip.hidden = false;
    const r = b.getBoundingClientRect();
    tip.style.left =
      Math.max(8, Math.min(innerWidth - tip.offsetWidth - 8, r.left - 14)) +
      'px';
    tip.style.top =
      (r.bottom + tip.offsetHeight + 10 < innerHeight
        ? r.bottom + 6
        : r.top - tip.offsetHeight - 6) + 'px';
  };
  b.onmouseenter = show;
  b.onfocus = show;
  b.onclick = show;
  b.onblur = close;
  b.onmouseleave = () => {
    if (!b.matches(':focus')) close();
  };
}
document.addEventListener('pointerdown', () => tooltip?.(), true);
panel.addEventListener('scroll', () => tooltip?.());
const { shortcuts, factoryKeys, combo } = stickyUI;
let access = {},
  stopRecording;
function applyAccess(saved) {
  access = { ...saved, keys: { ...factoryKeys(), ...saved?.keys } };
  for (const k of ['large', 'focus', 'motion']) {
    document.documentElement.classList.toggle('access-' + k, !!access[k]);
    pip?.document.documentElement.classList.toggle('access-' + k, !!access[k]);
  }
}
function accessibility(prefs, dirty) {
  for (const [key, label] of [
    ['large', 'Larger controls'],
    ['focus', 'High-contrast focus'],
    ['motion', 'Reduce motion']
  ]) {
    const row = element(panel, 'label', '', 'pref');
    element(row, 'span', label);
    const input = element(row, 'input');
    input.type = 'checkbox';
    input.checked = !!prefs[key];
    input.onchange = () => {
      prefs[key] = input.checked;
      dirty();
    };
  }
  const heading = element(panel, 'h2', 'Keyboard shortcuts');
  info(
    heading,
    'Keyboard shortcuts',
    'Use Alt + Shift or Ctrl + Alt with a letter or number. These work in Sticky Notes windows. Escape cancels recording. System shortcuts take priority.'
  );
  const status = element(panel, 'small', '', 'key-status');
  status.setAttribute('role', 'status');
  for (const [id, [label]] of Object.entries(shortcuts)) {
    const row = element(panel, 'div', '', 'pref shortcut');
    element(row, 'span', label);
    const key = element(row, 'button', '', 'key');
    const paint = () => {
      key.textContent = prefs.keys[id]?.replaceAll('+', ' + ') || 'Set keys';
      key.setAttribute(
        'aria-label',
        'Change ' + label + ' shortcut, ' + (prefs.keys[id] || 'unassigned')
      );
      key.setAttribute('aria-pressed', 'false');
    };
    paint();
    key.onclick = () => {
      stopRecording?.();
      key.setAttribute('aria-pressed', 'true');
      key.textContent = 'Press keys';
      status.textContent = 'Alt + Shift or Ctrl + Alt with a letter or number';
      const record = (e) => {
        if (e.key === 'Tab') {
          stopRecording();
          return;
        }
        e.preventDefault();
        e.stopImmediatePropagation();
        if (e.key === 'Escape') return stopRecording();
        if (['Alt', 'Control', 'Meta', 'Shift'].includes(e.key)) return;
        const shortcut = combo(e);
        if (!shortcut) {
          status.textContent =
            'Use Alt + Shift or Ctrl + Alt with a letter or number.';
          return;
        }
        const other = Object.keys(prefs.keys).find(
          (k) => k !== id && prefs.keys[k] === shortcut
        );
        if (other) {
          status.textContent =
            'Already used for ' + shortcuts[other][0].toLowerCase() + '.';
          return;
        }
        prefs.keys[id] = shortcut;
        dirty();
        stopRecording();
      };
      stopRecording = () => {
        ownerDoc().removeEventListener('keydown', record, true);
        status.textContent = '';
        paint();
        stopRecording = null;
      };
      ownerDoc().addEventListener('keydown', record, true);
    };
    key.onblur = () => stopRecording?.();
    const clear = element(row, 'button', '', 'clear-key');
    clear.innerHTML = icon('close');
    clear.setAttribute('aria-label', 'Clear ' + label + ' shortcut');
    clear.onclick = () => {
      prefs.keys[id] = '';
      paint();
      dirty();
    };
  }
  const reset = element(panel, 'button', 'Reset shortcuts', 'clear');
  reset.onclick = () => {
    prefs.keys = factoryKeys();
    dirty();
    const scroll = panel.scrollTop;
    showPanel('access');
    panel.scrollTop = scroll;
  };
}
document.addEventListener('keydown', handleShortcut, true);
async function handleShortcut(e) {
  if (tooltip && e.key === 'Escape') {
    tooltip();
    e.preventDefault();
    e.stopImmediatePropagation();
    return;
  }
  if (
    !current ||
    e.defaultPrevented ||
    e.isComposing ||
    e.repeat ||
    draft ||
    stopRecording ||
    ownerDoc().querySelector('dialog[open]')
  )
    return;
  const key = combo(e);
  if (!key) return;
  const id = Object.keys(access.keys).find((k) => access.keys[k] === key);
  if (!id) return;
  e.preventDefault();
  e.stopImmediatePropagation();
  if (id === 'settings') return $('#noteSettings').click();
  if (id === 'pin') return $('#pin').click();
  if (current.design?.locked) return;
  if (id === 'edit') {
    if (floating) return editing ? finish() : openMode('edit');
    return $('#attachments .ns-inline button')?.click();
  }
  if (floating && !editing) void openMode('edit');
  else if (!floating) mode(false);
  if (id === 'checklist')
    $('#attachments [aria-label="Add checklist item"]')?.click();
  if (id === 'attach') $('#attachments [aria-label="Attach"]')?.click();
}
