const { send } = stickyUI;
const el = (id) => document.getElementById(id);
const site = 'https://toolso.me';
const syncHost = new URL(site).protocol + '//' + new URL(site).hostname + '/*';
let current,
  shown,
  initialized,
  scrolled = false;
function message(text) {
  el('error').textContent = text;
  el('error').hidden = !text;
}
function action(id, fn) {
  el(id).onclick = async () => {
    el(id).disabled = true;
    message('');
    try {
      await fn();
    } catch (e) {
      message(e.message);
    } finally {
      el(id).disabled = false;
    }
  };
}
const checked = () =>
  Array.from(el('items').querySelectorAll('input:checked'), (i) => i.value);
function update() {
  const count = checked().length;
  el('apply').textContent = count
    ? 'Sync selected (' + count + ')'
    : 'Save preferences';
  el('all').textContent =
    count === current.local.length ? 'Deselect all' : 'Select all';
}
async function render() {
  const data = await send({ type: 'summary' });
  current = data;
  el('welcome').hidden = !!data.account;
  el('connected').hidden = el('choose').hidden = !data.account;
  if (!scrolled && location.hash === '#sync') {
    scrolled = true;
    el(data.account ? 'connected' : 'welcome').scrollIntoView({
      block: 'start'
    });
  }
  if (!data.account) {
    initialized = null;
    shown = null;
    el('items').replaceChildren();
    return;
  }
  if (initialized !== data.account) {
    initialized = data.account;
    message('');
    el('automatic').checked = data.automatic;
    el('plain').checked = data.textOnly;
  }
  el('account').textContent = 'Desk ' + data.account.slice(0, 6);
  el('progress').textContent = [
    data.status || 'Connecting…',
    data.count + ' synced notes',
    data.pending ? data.pending + ' pending' : '',
    data.last ? 'Last checked ' + new Date(data.last).toLocaleTimeString() : ''
  ]
    .filter(Boolean)
    .join(' · ');
  const items = JSON.stringify(data.local);
  if (items === shown) return;
  shown = items;
  el('count').textContent = 'Local notes (' + data.local.length + ')';
  el('all').hidden = !data.local.length;
  const selection = checked();
  el('items').replaceChildren();
  for (const n of data.local) {
    const label = document.createElement('label');
    const box = document.createElement('input');
    box.type = 'checkbox';
    box.value = n.id;
    box.checked = selection.includes(n.id);
    box.onchange = update;
    const text = document.createElement('span');
    text.textContent =
      (n.review ? 'Needs review · local copy · ' : '') +
      (n.link ? new URL(n.link.origin).host + ' · ' : '') +
      (n.title ? n.title + ' · ' : '') +
      (n.text.trim() || noteTools.name(n));
    label.append(box, text);
    el('items').append(label);
  }
  update();
}
action('connect', async () => {
  if (
    !(await chrome.permissions.request({
      origins: [syncHost]
    }))
  )
    throw Error('Site access is needed to connect to Desk.');
  await send({ type: 'login' });
  message(
    'Approve the connection in Desk, then return here to choose your notes.'
  );
});
action('manage', () => send({ type: 'board' }));
action('refresh', () => send({ type: 'sync', account: current.account }));
action('cancel', () => window.close());
action('logout', async () => {
  if (
    !confirm(
      'Remove this account’s synced notes from this browser? Local notes and the copies in Desk will stay.'
    )
  )
    return;
  await send({ type: 'logout', account: current.account });
});
action('all', () => {
  const select = checked().length !== current.local.length;
  el('items')
    .querySelectorAll('input')
    .forEach((box) => (box.checked = select));
  update();
});
action('apply', async () => {
  await send({
    type: 'select',
    account: current.account,
    ids: checked(),
    automatic: el('automatic').checked,
    textOnly: el('plain').checked
  });
  await render();
  message('Preferences saved.');
});
action('export', async () => {
  const notes = Object.values(await chrome.storage.local.get(null))
    .filter((n) => n?.id && typeof n.text === 'string')
    .map(({ cloud, suggestion, ...n }) => n);
  const a = document.createElement('a');
  a.download = 'Toolsome-device-notes.json';
  a.href = URL.createObjectURL(
    new Blob([JSON.stringify({ version: 1, notes }, null, 2)], {
      type: 'application/json'
    })
  );
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
});
function refresh() {
  render().catch((e) => message(e.message));
}
chrome.storage.onChanged.addListener(refresh);
window.addEventListener('focus', refresh);
refresh();

const wildcard = ['https://*/*', 'http://*/*'];
let broad = [],
  defaults = {};
async function refreshAccess() {
  const { origins = [] } = await chrome.permissions.getAll();
  const data = await chrome.storage.local.get(null);
  defaults = data.noteDefaults || {};
  const sample = el('preview');
  Object.entries(noteTools.notePaint(defaults.tone)).forEach(([key, value]) =>
    sample.style.setProperty(key, value)
  );
  noteTools.styleEditor(sample, defaults);
  noteTools.applyDesign(sample, defaults.design || { paper: 'rules' });
  sample.style.backgroundColor = 'var(--paper)';
  el('remember').checked = !!data.remember;
  el('forget').hidden = !Object.keys(data).some((key) =>
    key.startsWith('return:')
  );
  broad = wildcard.filter((p) => origins.includes(p));
  const sites = origins.filter(
    (o) => o !== syncHost && /^https?:\/\/[^*]+\/\*$/.test(o)
  );
  el('grant').textContent = broad.length
    ? 'Stop all-sites access'
    : 'Allow all sites';
  el('mode').textContent = broad.length
    ? 'Automatic on approved sites with saved notes. Stopping keeps individual approvals.'
    : sites.length
      ? 'Selected sites · Use the toolbar to add a site.'
      : 'On click · Turn on “Show on revisits” in the toolbar to allow a site.';
  el('allowed').replaceChildren();
  for (const origin of sites) {
    const row = document.createElement('div');
    row.className = 'line';
    const label = document.createElement('span');
    label.textContent = new URL(origin).origin;
    const remove = document.createElement('button');
    remove.textContent = 'Remove';
    remove.disabled = !!broad.length;
    remove.onclick = () => changeAccess([origin], false);
    row.append(label, remove);
    el('allowed').append(row);
  }
}
async function changeAccess(origins, enable) {
  try {
    el('siteError').hidden = true;
    if (enable) {
      if (!(await chrome.permissions.request({ origins })))
        throw Error('Access was not granted.');
    } else await chrome.permissions.remove({ origins });
    await send({ type: 'access' });
  } catch (e) {
    el('siteError').hidden = false;
    el('siteError').textContent = e.message;
  }
  await refreshAccess();
}
el('grant').onclick = () =>
  changeAccess(broad.length ? broad : wildcard, !broad.length);
el('remember').onchange = () =>
  chrome.storage.local.set({ remember: el('remember').checked });
el('forget').onclick = async () => {
  if (
    confirm('Forget all saved page links? Your notes and markers will stay.')
  ) {
    const data = await chrome.storage.local.get(null);
    await chrome.storage.local.remove(
      Object.keys(data).filter((key) => key.startsWith('return:'))
    );
  }
};
el('appearance').onclick = (e) =>
  noteTools.chooseStyle(
    e.currentTarget,
    { tone: 0, ...defaults, text: el('preview').textContent },
    {},
    (style) =>
      chrome.storage.local.set({ noteDefaults: { ...defaults, ...style } }),
    true
  );
chrome.permissions.onAdded.addListener(refreshAccess);
chrome.permissions.onRemoved.addListener(refreshAccess);
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'local') refreshAccess();
});
window.addEventListener('focus', refreshAccess);
refreshAccess();

const vault = el('deviceFiles');
noteFiles.mount(vault, { owner: 'device', id: 'pocket', drop: vault });
let pocketOwner, dispose, lastBin;
async function refreshTrash() {
  const data = await chrome.storage.local.get(null);
  const box = el('trashItems');
  const owner = data.desk?.account;
  const rows = await Promise.all(
    Object.entries(data).flatMap(([key, value]) => {
      const local = key.startsWith('trash:');
      const n = local ? value.record : value;
      if (
        !local &&
        (!n?.cloud || !n.deleted || key !== n.id || n.cloud.owner !== owner)
      )
        return [];
      const keyOwner = local ? 'device' : owner;
      const index = data['boardIndex:' + keyOwner];
      return [
        (async () => ({
          id: n.id,
          title: noteTools.name(n),
          text: n.text,
          tone: n.tone,
          synced: !local,
          board:
            index?.boards.find(
              (b) => b.id === (index.membership[n.id] || 'inbox')
            )?.name || 'My board',
          scope: n.link ? new URL(n.link.origin).host : '',
          until: local ? value.until : n.updated + 30 * 86400000,
          files: (await noteFiles.localMedia(keyOwner, n.id)).length
        }))()
      ];
    })
  );
  const stamp = JSON.stringify([rows, owner]);
  if (lastBin !== stamp) {
    lastBin = stamp;
    noteTools.trashList(
      box,
      rows,
      async (items, permanent) => {
        try {
          for (const n of items)
            await send(
              n.synced
                ? { type: 'trashCloud', id: n.id, account: owner, permanent }
                : {
                    type: permanent ? 'destroyLocal' : 'restoreLocal',
                    id: n.id
                  }
            );
          message(
            items.some((n) => n.synced)
              ? 'Changes queued for sync.'
              : permanent
                ? 'Deleted permanently.'
                : 'Restored to the original board.'
          );
        } catch (e) {
          message(e.message);
        }
      },
      true
    );
  }
  const badge = el('trashBadge');
  if (badge) badge.textContent = rows.length || '';
  if (owner !== pocketOwner) {
    dispose?.();
    pocketOwner = owner;
    const host = el('accountFiles');
    host.replaceChildren();
    if (owner) {
      const h = document.createElement('h3');
      h.textContent = 'Desk · ' + owner.slice(0, 6);
      host.append(h);
      dispose = noteFiles.mount(host, { owner, id: 'pocket', drop: host });
    }
  }
}
action('backup', async () => {
  if (
    !confirm(
      'Download notes, Trash, Pocket and all local attachments for this device and the connected account?'
    )
  )
    return;
  const data = await chrome.storage.local.get(null);
  const notes = Object.entries(data).flatMap(([key, value]) => {
    const trash = key.startsWith('trash:');
    const n = trash ? value.record : value;
    if (!n?.id || typeof n.text !== 'string') return [];
    const { cloud, suggestion, ...safe } = n;
    return [{ ...safe, deleted: trash || !!n.deleted }];
  });
  await noteFiles.backup(['device', data.desk?.account].filter(Boolean), notes);
});
chrome.storage.local.onChanged.addListener(refreshTrash);
refreshTrash();
