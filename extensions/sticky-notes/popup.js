const { icon, send, paint, palette, paperCSS } = stickyUI;
const $ = (selector) => document.querySelector(selector);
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
}
function scope(note) {
  return note.link ? new URL(note.link.origin).host : 'Quick note';
}
function controls() {
  const kind = current.link?.kind ?? 'quick';
  const labels = { page: 'Page', site: 'Site', element: 'Element' };
  $('#scope').innerHTML = icon(kind) + '<span></span>';
  $('#scope span').textContent =
    (current.link ? labels[kind] + ' · ' : '') + scope(current);
  $('#pin').disabled = $('#del').disabled = !notes.includes(current);
  $('#pin').setAttribute('aria-pressed', current.pinned);
  $('#pin').title = current.pinned ? 'Unpin note' : 'Pin note';
  $('#detach').hidden = !current.link;
  $('#show').hidden = !current.here;
  if (document.activeElement !== title) title.value = current.title || '';
  title.placeholder = noteTools.autoName(current);
  noteTools.styleEditor(editor, current);
  $('#rememberRow').hidden =
    !page || page.policy === 'blocked' || !!current.here;
  paint($('#paper'), current.tone);
}
function list() {
  const here = notes.filter((n) => n.here);
  $('#here span').textContent = here.length;
  $('#all span').textContent = notes.length;
  $('#here').setAttribute('aria-pressed', onlyHere);
  $('#all').setAttribute('aria-pressed', !onlyHere);
  $('#auto').hidden = !page || toggle.disabled;
  const term = query.value.trim().toLowerCase();
  const items = (onlyHere ? here : notes)
    .filter((n) =>
      [n.text, noteTools.name(n), n.suggestion || '', scope(n)].some((s) =>
        s.toLowerCase().includes(term)
      )
    )
    .sort(
      (a, b) => Number(b.pinned) - Number(a.pinned) || b.updated - a.updated
    );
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
    row.title = n.link ? 'Open attached note' : 'Edit note';
    row.querySelector('small').textContent =
      onlyHere || (n.link && noteTools.name(n) === scope(n))
        ? n.link.kind
        : scope(n);
    const line = document.createElement('div');
    line.className = 'note-line';
    row.onclick = () => (n.link ? revisit(n) : select(n));
    line.append(row);
    if (n.link) {
      const edit = document.createElement('button');
      edit.className = 'edit';
      edit.title = 'Edit without opening website';
      edit.setAttribute('aria-label', 'Edit ' + noteTools.name(n));
      edit.innerHTML = icon('edit');
      edit.onclick = () => select(n);
      line.append(edit);
    }
    box.append(line);
  }
  if (!items.length) {
    const hint = document.createElement('p');
    hint.textContent = term
      ? 'No matching notes.'
      : onlyHere
        ? 'Stick a note here to find it on this page.'
        : 'Your notes will appear here as you type.';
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
        ['Edit here', () => editor.focus()]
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
    ...defaults,
    text: '',
    tone: 0,
    pinned: false,
    link: null
  };
  editor.value = current.text;
  $('#saved').textContent = saveLabel(current);
  controls();
  list();
  editor.focus();
  editor.setSelectionRange(editor.value.length, editor.value.length);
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
  write({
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
  controls();
  list();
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
    editor.focus();
  }
  if (e.key === 'Enter') {
    e.preventDefault();
    editor.focus();
  }
};
$('#style').onclick = (e) =>
  noteTools.chooseStyle(e.currentTarget, current, defaults, (style, save) => {
    if (save) {
      defaults = style;
      chrome.storage.local.set({ noteDefaults: style });
    }
    patch(style, save);
  });
$('#more').onclick = (e) => {
  const items = [['Share note', () => noteTools.shareNote(editor, current)]];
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
    else if (current.here && page.policy !== 'blocked')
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
  noteTools.menu(e.currentTarget, items);
};
editor.oninput = () => patch({ text: editor.value });
palette($('.palette'), (tone) => patch({ tone }));
$('#pin').onclick = () => patch({ pinned: !current.pinned });
$('#detach').onclick = () => patch({ link: null });
$('#new').onclick = () => select();
$('#del').onclick = () => {
  if (current.synced && !confirm('Move this note to trash on all devices?'))
    return;
  deleted = current;
  write({ type: 'remove', id: current.id });
  notes = notes.filter((n) => n !== current);
  $('#undo').hidden = false;
  select();
};
$('#undo button').onclick = () => {
  write({ type: 'undo', id: deleted.id, note: deleted });
  notes.push(deleted);
  $('#undo').hidden = true;
  select(deleted);
};
function filter(here, search = false) {
  onlyHere = here;
  query.hidden = !search;
  query.value = '';
  if (search) query.focus();
  list();
}
$('#here').onclick = () => filter(true);
$('#all').onclick = () => filter(false);
$('#find').onclick = () => filter(false, query.hidden);
query.oninput = list;
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !query.hidden) {
    e.preventDefault();
    filter(false);
    editor.focus();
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
for (const button of document.querySelectorAll('[data-kind]')) {
  button.onclick = async () => {
    try {
      await send({
        type: 'place',
        font: current.font,
        size: current.size,
        kind: button.dataset.kind,
        exact:
          button.dataset.kind !== 'site' &&
          $('#remember').checked &&
          page.policy === 'exact' &&
          confirm(
            'Keep this full address, including its query or fragment, on this device? Cancel to attach without saving the link.'
          ),
        id: current.id,
        create: !notes.includes(current),
        tone: current.tone,
        tabId,
        key: page.key
      });
      window.close();
    } catch (e) {
      warn(e);
    }
  };
}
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
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  tabId = tab.id;
  const initial = await send({ type: 'init', tabId });
  page = initial.page;
  defaults = initial.defaults;
  $('#remember').checked = initial.remember;
  allSites = initial.allSites;
  toggle.disabled = initial.syncHost || allSites;
  $('#sync').dataset.connected = String(initial.connected);
  notes = initial.notes;
  toggle.checked = initial.automatic;
  if (page) $('#auto strong').textContent = new URL(page.origin).host;
  else {
    $('#placement').hidden = true;
    $('#here').hidden = true;
  }
  const recent = notes.sort((a, b) => b.updated - a.updated);
  const local = recent.find((n) => n.here);
  onlyHere = !!local;
  $('main').inert = false;
  $('#new').disabled = false;
  select(local || recent.find((n) => !n.link));
}
init().catch(warn);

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
  if (changes.desk && !changes.desk.newValue) {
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
    notes = snapshot.notes;
    defaults = snapshot.defaults;
    $('#remember').checked = snapshot.remember;
    const active = notes.find((n) => n.id === current.id);
    if (active) {
      current = active;
      if (editor.value !== active.text) editor.value = active.text;
      $('#saved').textContent = saveLabel(active);
      controls();
    } else if (selected) select();
    list();
  }, 120);
});
