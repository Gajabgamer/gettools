// One writer for shared state. Page scripts never receive extension storage access.
const relayApp = 'https://toolso.me/relay/app';
const validPair = (p) =>
  !!p &&
  [p.id, p.token].every(
    (v) => typeof v === 'string' && /^[a-f0-9]{64}$/.test(v)
  ) &&
  /^[A-Za-z0-9_-]{43}$/.test(p.key) &&
  typeof p.name === 'string' &&
  p.name.length > 0 &&
  p.name.length <= 32;
const safePair = ({ id, key, name, token }) => ({ id, key, name, token });
const compatible = (a, b) => a.token === b.token && a.key === b.key;

async function writeProfile({ op, value }) {
  const local = chrome.storage.local,
    session = chrome.storage.session;
  if (op === 'recent') {
    const { recentClips = [] } = await session.get('recentClips');
    const candidates = [...(value.add || []), ...recentClips].filter((x) => {
      if (
        typeof x?.code !== 'string' ||
        !/^\d{6}$/.test(x.code) ||
        x.expiresAt <= Date.now() ||
        x.code === value.remove
      )
        return false;
      const link = originURL + '/online-clipboard?code=' + x.code;
      return (
        x.shareLink === link ||
        (x.shareLink?.startsWith(link + '#key=') &&
          /^[\w-]{43}$/.test(x.shareLink.slice(link.length + 5)))
      );
    });
    const list = [
      ...new Map(candidates.map((x) => [x.code, x])).values()
    ].slice(0, 5);
    await session.set({ recentClips: list });
    await chrome.storage.local.set({ historyChanged: crypto.randomUUID() });
    return list;
  }
  if (op === 'history')
    return (await session.get('recentClips')).recentClips || [];
  if (op === 'notify') {
    const { refreshInbox = 0 } = await local.get('refreshInbox');
    await local.set({ refreshInbox: refreshInbox + 1 });
    return true;
  }
  const {
    devices = [],
    destination,
    name
  } = await local.get(['devices', 'destination', 'name']);
  if (op === 'import') {
    const joined = [...devices];
    let conflicts = 0;
    for (const device of value.devices) {
      if (!validPair(device)) {
        conflicts++;
        continue;
      }
      const existing = joined.find((d) => d.id === device.id);
      if (existing) {
        if (!compatible(existing, device)) conflicts++;
        continue;
      }
      joined.push(safePair(device));
    }
    const update = {};
    if (joined.length !== devices.length) update.devices = joined;
    if (
      destination === undefined &&
      joined.some((d) => d.id === value.destination)
    )
      update.destination = value.destination;
    if (!name && typeof value.name === 'string' && value.name.trim())
      update.name = value.name.trim().slice(0, 32);
    if (Object.keys(update).length) await local.set(update);
    return { conflicts };
  }
  if (op === 'add' && validPair(value)) {
    const existing = devices.find((d) => d.id === value.id);
    if (existing && !compatible(existing, value))
      throw Error('This browser is already the other side of this pairing.');
    if (!existing) await local.set({ devices: [safePair(value), ...devices] });
  } else if (
    op === 'rename' &&
    typeof value.name === 'string' &&
    value.name.trim()
  ) {
    await local.set({
      devices: devices.map((d) =>
        d.id === value.id ? { ...d, name: value.name.trim().slice(0, 32) } : d
      )
    });
  } else if (op === 'forget' && Array.isArray(value)) {
    // Keep an obsolete selection visibly invalid until the user chooses a recipient.
    await local.set({ devices: devices.filter((d) => !value.includes(d.id)) });
  } else throw Error('Unknown device update.');
  return true;
}

chrome.runtime.onMessage.addListener((message, sender, reply) => {
  if (sender.id !== chrome.runtime.id || message?.type !== 'relay-profile')
    return;
  const fromApp =
    sender.frameId === 0 &&
    sender.url?.split(/[?#]/)[0] === relayApp &&
    !sender.tab?.incognito;
  if (fromApp && message.op === 'invitation') {
    const key = 'pending:' + sender.tab.id;
    const pending = message.value;
    const operation =
      pending === undefined
        ? chrome.storage.session.get(key).then((x) => x[key] || null)
        : pending
          ? chrome.storage.session.set({ [key]: pending })
          : chrome.storage.session.remove(key);
    operation.then(
      (result) => reply({ result }),
      (err) => reply({ error: err.message })
    );
    return true;
  }
  if (!fromApp && !sender.url?.startsWith(chrome.runtime.getURL(''))) return;
  navigator.locks
    .request('relay-profile', () => writeProfile(message))
    .then(
      (result) => reply({ result }),
      (err) => reply({ error: err.message })
    );
  return true;
});

chrome.tabs.onRemoved.addListener((id) =>
  chrome.storage.session.remove('pending:' + id)
);
