const sections = [
  ['general', 'General', 'settings'],
  ['style', 'Appearance', 'edit'],
  ['sites', 'Site access', 'site'],
  ['boards', 'Boards', 'board'],
  ['sync', 'Sync & devices', 'cloud'],
  ['alerts', 'Notifications', 'bell'],
  ['access', 'Accessibility', 'keyboard'],
  ['pocket', 'Pocket', 'stack'],
  ['trash', 'Trash', 'trash'],
  ['backup', 'Backup & data', 'backup'],
  ['about', 'About', 'info']
];
const { icon, shortcuts, factoryKeys, combo } = stickyUI;
const style = document.createElement('style');
style.textContent = stickyUI.paperCSS;
document.head.append(style);
el('myBoard').innerHTML = icon('board') + 'My Board';
function goPanel(id) {
  location.hash = id;
}
for (const [id, label, glyph] of sections) {
  const b = document.createElement('button');
  b.dataset.section = id;
  b.innerHTML =
    icon(glyph) +
    label +
    (id === 'trash' ? '<small id="trashBadge"></small>' : '');
  b.onclick = () => goPanel(id);
  el('sections').append(b);
}
function panel() {
  const [id, label, glyph] =
    sections.find(([key]) => location.hash === '#' + key) || sections[0];
  el('heading').textContent = label;
  el('switchPanel').innerHTML = icon(glyph) + label + icon('down');
  el('switchPanel').onclick = () =>
    noteTools.menu(
      el('switchPanel'),
      sections.map(([id, label]) => [label, () => goPanel(id)]),
      'Settings',
      label
    );
  document
    .querySelectorAll('[data-section]')
    .forEach((b) =>
      b.setAttribute(
        'aria-current',
        b.dataset.section === id ? 'page' : 'false'
      )
    );
  document
    .querySelectorAll('[data-panel]')
    .forEach((s) => s.classList.toggle('inactive', s.dataset.panel !== id));
  message('');
  window.scrollTo(0, 0);
}
panel();
window.addEventListener('hashchange', panel);
el('version').textContent = 'Version ' + chrome.runtime.getManifest().version;
action('myBoard', () => send({ type: 'board' }));
action('openLocal', () => send({ type: 'board', local: true }));
el('syncPrefs').onclick = () => goPanel('sync');
const db = chrome.storage.local;
async function save(field, patch) {
  const data = await db.get(field);
  await db.set({ [field]: { ...data[field], ...patch } });
}
function choice(id, options, value, select) {
  const b = el(id);
  const label = (options.find(([key]) => key === value) || options[0])[1];
  b.textContent = label;
  b.insertAdjacentHTML('beforeend', icon('down'));
  b.onclick = () =>
    noteTools.menu(
      b,
      options.map(([key, name]) => [name, () => select(key)]),
      b.parentElement.firstChild.textContent,
      label
    );
}
function check(parent, label, on, change) {
  const row = document.createElement('label');
  row.textContent = label;
  row.className = 'setting';
  const c = document.createElement('input');
  c.type = 'checkbox';
  c.checked = on;
  c.onchange = () => change(c.checked);
  row.append(c);
  parent.append(row);
}
stickyUI.palette(document.querySelector('.palette'), (tone) =>
  save('noteDefaults', { tone })
);
action('resetLook', () =>
  db.set({
    noteDefaults: {
      tone: 0,
      font: 'clean',
      size: 'regular',
      design: { paper: 'rules' }
    }
  })
);
action('resetKeys', () => save('stickyAccess', { keys: factoryKeys() }));
action('testAlert', async () => {
  await chrome.notifications.create({
    type: 'basic',
    iconUrl: 'brand.png',
    title: 'Sticky Notes',
    message: 'Your test reminder is ready.',
    silent: !el('sound').checked
  });
  message('Test sent. Check your system notifications.');
});
el('deviceLink').onchange = async (e) => {
  if (e.target.checked) {
    const before = await db.get('boardInstallation');
    const id = before.boardInstallation || crypto.randomUUID();
    await db.set({ boardInstallation: id, deviceLink: id });
    message('Connected. Open your device board to exchange local notes.');
  } else {
    await db.remove('deviceLink');
    message('Disconnected. Existing copies are still available.');
  }
};
let renderedKeys, renderedStartup;
async function preferences() {
  const data = await db.get(null);
  const prefs = data.boardPrefs || {},
    defaults = data.noteDefaults || {},
    design = { paper: 'rules', ...defaults.design };
  const choose = (key, value) => save('boardPrefs', { [key]: value });
  const look = (patch) =>
    save('noteDefaults', { design: { ...design, ...patch } });
  choice(
    'start',
    [
      ['context', 'Current page first'],
      ['recent', 'Latest note'],
      ['blank', 'Blank note']
    ],
    prefs.start,
    (v) => choose('start', v)
  );
  choice(
    'newType',
    [
      ['quick', 'Quick note'],
      ['page', 'Page note'],
      ['element', 'Pick an element'],
      ['site', 'Site note']
    ],
    prefs.newType,
    (v) => choose('newType', v)
  );
  for (const key of ['expanded', 'reopen']) {
    el(key).checked = prefs[key] ?? key === 'reopen';
    el(key).onchange = (e) => choose(key, e.target.checked);
  }
  el('deviceLink').checked = !!data.deviceLink;
  el('localBoard').hidden = !data.deviceLink;
  el('remoteBoard').hidden = !data.desk;
  for (const [owner, id] of [
    ['device', 'deviceDefault'],
    [data.desk?.account, 'cloudDefault']
  ]) {
    if (!owner) continue;
    const options = data['boardIndex:' + owner]?.boards.map((b) => [
      b.id,
      b.name
    ]) || [['inbox', 'My board']];
    choice(id, options, prefs[owner], (v) => choose(owner, v));
  }
  el('startupList').hidden = !el('reopen').checked;
  const quick = Object.entries(data)
    .filter(
      ([k, n]) =>
        k === n?.id && !n.link && !n.deleted && typeof n.text === 'string'
    )
    .map(([id, n]) => [id, noteTools.name(n)]);
  const stamp = JSON.stringify([quick, data.restoreWindows]);
  if (stamp !== renderedStartup) {
    renderedStartup = stamp;
    const host = el('startupList');
    host.replaceChildren();
    if (!quick.length)
      host.append(
        Object.assign(document.createElement('p'), {
          textContent: 'Your saved Quick Notes will appear here.'
        })
      );
    for (const [id, title] of quick)
      check(host, title, data.restoreWindows?.includes(id), async (enabled) => {
        const { restoreWindows = [] } = await db.get('restoreWindows');
        await db.set({
          restoreWindows: enabled
            ? [...new Set([...restoreWindows, id])]
            : restoreWindows.filter((k) => k !== id)
        });
      });
  }
  stickyUI.paint(document.querySelector('.palette'), defaults.tone ?? 0);
  choice(
    'paperType',
    [
      ['rules', 'Ruled'],
      ['grid', 'Grid'],
      ['dots', 'Dots'],
      ['plain', 'Boring']
    ],
    design.paper,
    (paper) => look({ paper })
  );
  el('alpha').value = Math.round((design.alpha || 1) * 100);
  el('alpha').oninput = () => {
    el('alphaValue').textContent = el('alpha').value + '%';
    el('preview').style.opacity = el('alpha').value / 100;
  };
  el('alpha').oninput();
  el('alpha').onchange = () => look({ alpha: Number(el('alpha').value) / 100 });
  el('sound').checked = !!design.sound;
  el('sound').onchange = (e) => look({ sound: e.target.checked });
  const access = data.stickyAccess || {};
  if (renderedKeys !== JSON.stringify(access)) {
    renderedKeys = JSON.stringify(access);
    const keys = { ...factoryKeys(), ...access.keys };
    const field = el('accessControls');
    field.replaceChildren();
    for (const [key, label] of [
      ['large', 'Larger controls'],
      ['focus', 'High-contrast focus'],
      ['motion', 'Reduce motion']
    ]) {
      document.documentElement.classList.toggle('access-' + key, !!access[key]);
      check(field, label, !!access[key], (v) =>
        save('stickyAccess', { [key]: v })
      );
    }
    const host = el('keyControls');
    host.replaceChildren();
    for (const [key, [label]] of Object.entries(shortcuts)) {
      const row = document.createElement('div');
      row.className = 'setting';
      row.textContent = label;
      const b = document.createElement('button');
      b.textContent = keys[key] || 'Set shortcut';
      b.onclick = () => {
        b.textContent = 'Press keys';
        b.onkeydown = (e) => {
          e.preventDefault();
          if (e.key === 'Escape') return b.blur();
          if (['Control', 'Alt', 'Shift'].includes(e.key)) return;
          const value = combo(e);
          if (
            !value ||
            Object.entries(keys).some(([k, v]) => k !== key && value === v)
          )
            return message(
              'Use a different shortcut with Alt + Shift or Ctrl + Alt.'
            );
          message('');
          save('stickyAccess', { keys: { ...keys, [key]: value } });
        };
        b.onblur = () => {
          b.onkeydown = null;
          b.textContent = keys[key] || 'Set shortcut';
        };
      };
      row.append(b);
      host.append(row);
    }
  }
  el('usage').textContent =
    ((await db.getBytesInUse(null)) / 1048576).toFixed(2) +
    ' MB of extension storage used, excluding attachments.';
}
db.onChanged.addListener(preferences);
void preferences();
