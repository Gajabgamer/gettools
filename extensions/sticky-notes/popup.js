const { icon, send, paint, palette, paperCSS } = stickyUI;
const $ = (selector) => document.querySelector(selector);
const editor = $('#editor');
const query = $('#query');
const toggle = $('#auto input');
$('#sync').onclick = () =>
  chrome.tabs.create({ url: chrome.runtime.getURL('sync.html') });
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
      [n.text, scope(n)].some((s) => s.toLowerCase().includes(term))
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
    row.querySelector('span').textContent = n.text.trim() || 'Untitled note';
    row.querySelector('small').textContent = onlyHere ? n.link.kind : scope(n);
    row.onclick = () => select(n);
    box.append(row);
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
function select(note) {
  current = note || {
    id: crypto.randomUUID(),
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
function patch(fields) {
  const before = current.text;
  const create = !notes.includes(current);
  Object.assign(current, fields);
  if (create && !current.text) {
    controls();
    return;
  }
  if (create) notes.push(current);
  if ('text' in fields) current.updated = Date.now();
  if (fields.link === null) current.here = false;
  write({
    type: 'patch',
    before,
    id: current.id,
    patch: fields,
    create,
    tone: current.tone
  });
  controls();
  list();
}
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
        kind: button.dataset.kind,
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
  toggle.disabled = initial.syncHost;
  if (initial.connected) $('#sync').textContent = 'Sync settings';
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
    $('#sync').textContent = 'Sync';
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
