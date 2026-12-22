const el = (id) => document.getElementById(id);

const WORDS = [
  'amber',
  'anchor',
  'atlas',
  'birch',
  'breeze',
  'canyon',
  'cedar',
  'cloud',
  'comet',
  'coral',
  'delta',
  'ember',
  'falcon',
  'fjord',
  'forest',
  'frost',
  'glacier',
  'granite',
  'harbor',
  'horizon',
  'island',
  'jasper',
  'lantern',
  'maple',
  'meadow',
  'meteor',
  'nova',
  'obsidian',
  'orbit',
  'pebble',
  'pine',
  'pixel',
  'quartz',
  'ridge',
  'river',
  'saffron',
  'shadow',
  'signal',
  'silver',
  'solar',
  'spark',
  'spruce',
  'summit',
  'timber',
  'valley',
  'vector',
  'velvet',
  'willow'
];
const FIRST = [
  'Aarav',
  'Maya',
  'Liam',
  'Priya',
  'Noah',
  'Elena',
  'Rohan',
  'Zara',
  'Leo',
  'Nisha'
];
const LAST = [
  'Patel',
  'Sharma',
  'Rivera',
  'Kim',
  'Chen',
  'Singh',
  'Brooks',
  'Das',
  'Nair',
  'Cole'
];
const ROLES = ['admin', 'editor', 'viewer', 'developer', 'analyst'];

function randInt(max) {
  const arr = new Uint32Array(1);
  crypto.getRandomValues(arr);
  return arr[0] % max;
}

function flash(btn, txt) {
  const orig = btn.textContent;
  btn.textContent = txt;
  setTimeout(() => {
    btn.textContent = orig;
  }, 1200);
}

['pass', 'uuid', 'data'].forEach((id) => {
  el(`tab-${id}`).addEventListener('click', () => {
    ['pass', 'uuid', 'data'].forEach((k) => {
      el(`tab-${k}`).classList.toggle('active', k === id);
      el(`panel-${k}`).classList.toggle('hidden', k !== id);
    });
  });
});

function genPassword() {
  const len = Math.max(8, Math.min(64, Number(el('pass-len').value) || 18));
  let chars = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ';
  if (el('pass-num').checked) chars += '0123456789';
  if (el('pass-sym').checked) chars += '!@#$%^&*-_=+?';
  let out = '';
  for (let i = 0; i < len; i += 1) out += chars[randInt(chars.length)];
  el('pass-out').textContent = out;
}

function genPhrase() {
  const picked = Array.from({ length: 4 }, () => WORDS[randInt(WORDS.length)]);
  el('pass-out').textContent = `${picked.join('-')}-${randInt(90) + 10}`;
}

el('btn-gen-pass').addEventListener('click', genPassword);
el('btn-gen-phrase').addEventListener('click', genPhrase);
el('btn-copy-pass').addEventListener('click', async () => {
  await navigator.clipboard.writeText(el('pass-out').textContent);
  flash(el('btn-copy-pass'), 'Copied!');
});

function genUuids() {
  const count = Math.max(1, Math.min(50, Number(el('uuid-count').value) || 5));
  const upper = el('uuid-upper').checked;
  const list = Array.from({ length: count }, () => {
    const id = crypto.randomUUID();
    return upper ? id.toUpperCase() : id;
  });
  el('uuid-out').textContent = list.join('\n');
}

el('btn-gen-uuid').addEventListener('click', genUuids);
el('btn-copy-uuid').addEventListener('click', async () => {
  await navigator.clipboard.writeText(el('uuid-out').textContent);
  flash(el('btn-copy-uuid'), 'Copied!');
});

function mockUsers(n = 4) {
  return Array.from({ length: n }, (_, i) => {
    const first = FIRST[randInt(FIRST.length)];
    const last = LAST[randInt(LAST.length)];
    return {
      id: i + 1,
      name: `${first} ${last}`,
      email: `${first.toLowerCase()}.${last.toLowerCase()}${randInt(
        99
      )}@example.com`,
      role: ROLES[randInt(ROLES.length)],
      active: randInt(4) !== 0
    };
  });
}

el('btn-mock-json').addEventListener('click', () => {
  el('data-out').textContent = JSON.stringify(mockUsers(4), null, 2);
});
el('btn-mock-csv').addEventListener('click', () => {
  const users = mockUsers(5);
  el('data-out').textContent = [
    'id,name,email,role,active',
    ...users.map((u) => `${u.id},"${u.name}",${u.email},${u.role},${u.active}`)
  ].join('\n');
});
el('btn-lorem').addEventListener('click', () => {
  el('data-out').textContent =
    'Lorem ipsum dolor sit amet, consectetur adipiscing elit. Sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat.';
});
el('btn-copy-data').addEventListener('click', async () => {
  await navigator.clipboard.writeText(el('data-out').textContent);
  flash(el('btn-copy-data'), 'Copied!');
});

genPassword();
genUuids();
el('data-out').textContent = JSON.stringify(mockUsers(4), null, 2);
