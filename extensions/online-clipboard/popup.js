const $ = (id) => document.getElementById(id);
const icons = {
  send: 'M21 3 3 10l8 3 3 8 7-18ZM11 13 21 3',
  inbox: 'M3 13 6 4h12l3 9v7H3zM3 13h5l2 3h4l2-3h5',
  external: 'M14 4h6v6m0-6-10 10m0-9H5v14h14v-5',
  settings: 'M4 6h6m4 0h6M10 4v4M4 12h10m4 0h2m-6-2v4M4 18h3m4 0h9M7 16v4',
  camera: 'M3 7h4l2-3h6l2 3h4v13H3zM16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
  tab: 'M3 4h18v16H3zM3 9h18M6 6.5h1',
  attach:
    'm19 11-8 8a5 5 0 1 1-7-7l9-9a3.5 3.5 0 1 1 5 5l-9 9a2 2 0 0 1-3-3l8-8',
  paste: 'M9 5H5v16h14V5h-4M9 3h6v4H9zM9 12h6M9 16h4',
  plus: 'M5 12h14M12 5v14',
  qr: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h3v3h4m0 4h-3m-4-3v3',
  clock: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l3 2',
  lock: 'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3m-4 4v3',
  phone: 'M7 2h10v20H7zM11 19h2',
  bell: 'M4 17h16l-2-4V9a6 6 0 0 0-12 0v4zM10 20q2 2 4 0',
  link: 'm9 15 6-6m-4-2 2-2a5 5 0 0 1 7 7l-2 2M6 10l-2 2a5 5 0 0 0 7 7l2-2',
  edit: 'M4 16 17 3l4 4L8 20H4zM14 6l4 4',
  close: 'M6 6l12 12M18 6 6 18',
  crop: 'M6 3v15h15M3 6h15v15',
  square: 'M4 4h16v16H4zM5 12h14',
  arrow: 'M4 20 20 4M9 4h11v11',
  undo: 'M9 5 3 11l6 6M3 11h11q7 0 7 8'
};
function node(tag, text = '', cls = '') {
  const n = document.createElement(tag);
  n.className = cls;
  n.textContent = text;
  return n;
}
function icon(name) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  svg.innerHTML =
    '<path d="' +
    icons[name] +
    '" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>';
  return svg;
}
function notice(text = '', error = false) {
  $('message').hidden = !text;
  $('message').textContent = text;
  $('message').className = error ? 'error' : '';
}
function report(e) {
  notice(e.message || 'Unable to connect. Try again.', true);
}
async function busy(button, fn) {
  if (button.disabled) return;
  button.disabled = true;
  button.setAttribute('aria-busy', 'true');
  notice();
  try {
    await fn();
  } catch (e) {
    report(e);
  } finally {
    button.disabled = false;
    button.removeAttribute('aria-busy');
  }
}
function on(id, fn) {
  $(id).onclick = () => busy($(id), fn);
}
function button(label, fn, cls = 'tint', name) {
  const b = node('button', cls === 'icon' ? '' : label, cls);
  b.title = label;
  if (name) b.prepend(icon(name));
  b.onclick = () => busy(b, fn);
  return b;
}
function row(title, caption, ...controls) {
  const r = node('div', '', 'row'),
    desc = node('div', title);
  desc.append(node('small', caption));
  r.append(desc, ...controls);
  return r;
}
function empty(parent, title, caption) {
  const box = node('div', '', 'empty');
  box.append(
    icon('inbox'),
    node('h2', title),
    node('p', caption),
    button('Pair a device', startPair)
  );
  parent.append(box);
}
const ago = (ts) => {
  const n = Math.max(0, Math.floor((Date.now() - ts) / 60000));
  return n < 1
    ? 'Just now'
    : n < 60
      ? n + ' min ago'
      : new Date(ts).toLocaleString([], {
          month: 'short',
          day: 'numeric',
          hour: 'numeric',
          minute: '2-digit'
        });
};
const size = (f) =>
  f.size >= 1048576
    ? (f.size / 1048576).toFixed(1) + ' MB'
    : Math.ceil(f.size / 1024) + ' KB';
const imageFile = (f) => /^image\/(png|jpeg|webp|gif)$/i.test(f.type);
const preview = (file, cls) => {
  const img = node('img', '', cls);
  img.alt = file.name;
  img.src = URL.createObjectURL(file);
  img.onload = img.onerror = () => URL.revokeObjectURL(img.src);
  return img;
};
function download(f) {
  const a = node('a');
  a.href = URL.createObjectURL(f);
  a.download = f.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
async function copy(text) {
  await navigator.clipboard.writeText(text);
  notice('Copied.');
}
function input(value, placeholder) {
  const n = node('input');
  n.placeholder = placeholder;
  n.setAttribute('aria-label', placeholder);
  n.maxLength = 32;
  n.value = value;
  return n;
}
const qr = async (link) => {
  const img = node('img', '', 'qr');
  img.alt = 'Scan with your camera';
  img.src = await GTQRCode.toDataURL(link, {
    width: 480,
    margin: 3,
    color: { dark: '#121b34', light: '#fff' }
  });
  return img;
};
let view = 'compose',
  devices = [],
  destination = '',
  files = [],
  currentPair = null,
  receipt = null,
  deliveryID = randomID(),
  syncing = false;
const full =
  location.search.includes('draft=') || location.search.includes('full');
document.body.classList.toggle('extension', extension);
document.body.classList.toggle('popup', extension && !full);
$('brand').href = originURL + '/online-clipboard';
$('expand').hidden = full;
if (full) $('tab').hidden = $('snap').hidden = true;
document
  .querySelectorAll('[data-icon]')
  .forEach((n) => n.prepend(icon(n.dataset.icon)));
function show(name) {
  view = name;
  notice();
  $('options').hidden = true;
  $('destination').setAttribute('aria-expanded', 'false');
  for (const panel of document.querySelectorAll('main>section'))
    panel.hidden = panel.id !== name;
  $('sendTab').setAttribute('aria-pressed', String(name === 'compose'));
  $('inboxTab').setAttribute('aria-pressed', String(name === 'inbox'));
  if (name !== 'result') {
    $('result').replaceChildren();
    receipt = null;
  }
  if (name !== 'pairing') $('pairing').replaceChildren();
  if (name === 'inbox' || name === 'devices') renderLists();
  $('settings').setAttribute('aria-pressed', String(name === 'devices'));
  if (name === 'devices' && extension) linked().catch(report);
}
const selected = () => devices.find((d) => d.id === destination);
function updateDestination() {
  const device = selected();
  $('destination').replaceChildren(
    icon(destination ? 'phone' : 'qr'),
    destination ? device?.name || 'Choose a device' : 'One-time transfer'
  );
  $('send').replaceChildren(
    icon('send'),
    destination
      ? device
        ? 'Send to ' + device.name
        : 'Choose a destination'
      : 'Send'
  );
  $('encryptRow').hidden = !!destination;
  $('privacyLabel').textContent = [
    destination
      ? 'Encrypted'
      : $('encrypt').checked
        ? 'QR or link only'
        : 'Privacy options',
    $('once').checked ? 'Delete after reading' : ''
  ]
    .filter(Boolean)
    .join(' · ');
}
async function choose(id) {
  destination = id;
  deliveryID = randomID();
  await storage.set('destination', id);
  $('options').hidden = true;
  $('destination').setAttribute('aria-expanded', 'false');
  updateDestination();
}
$('destination').onclick = () => {
  const menu = $('options');
  menu.hidden = !menu.hidden;
  $('destination').setAttribute('aria-expanded', String(!menu.hidden));
  menu.replaceChildren(button('One-time transfer', () => choose(''), '', 'qr'));
  for (const d of devices)
    menu.append(button(d.name, () => choose(d.id), '', 'phone'));
  menu.append(button('Pair a device', startPair, 'link', 'plus'));
};
function closeMenu() {
  $('options').hidden = true;
  $('destination').setAttribute('aria-expanded', 'false');
}
document.addEventListener('click', (e) => {
  if (!e.target.closest('.pick')) closeMenu();
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') closeMenu();
});
$('encrypt').onchange = $('once').onchange = updateDestination;
$('sendTab').onclick = () => show('compose');
$('inboxTab').onclick = () => {
  show('inbox');
  refresh();
};
$('settings').onclick = () => {
  show('devices');
  refresh();
};
function renderFiles() {
  deliveryID = randomID();
  $('files').replaceChildren();
  files.forEach((f, i) => {
    const entry = row(f.name, size(f));
    if (imageFile(f)) {
      entry.prepend(preview(f, 'thumb'));
      entry.append(
        button(
          'Edit',
          () =>
            extension && !full
              ? openDraft({ edit: i })
              : editSnap(f, (updated) => {
                  files[i] = updated;
                  renderFiles();
                }),
          'icon',
          'edit'
        )
      );
      if (extension && (!full || sourceTab) && f.name === 'Snap.png')
        entry.append(button('Retake', () => capture(i), 'icon', 'camera'));
    }
    entry.append(
      button(
        'Remove ' + f.name,
        () => {
          files.splice(i, 1);
          renderFiles();
        },
        'icon',
        'close'
      )
    );
    $('files').append(entry);
  });
}
function addFiles(newFiles) {
  try {
    const next = [...files, ...newFiles];
    validate('', next);
    files = next;
    renderFiles();
    notice();
  } catch (e) {
    report(e);
  }
}

let sourceTab;
async function originalTab() {
  if (full) return sourceTab;
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  return { id: tab.id, url: tab.url };
}
async function openDraft(extra = {}) {
  return showDraft({
    sourceTab: await originalTab(),
    text: $('text').value,
    files,
    ttl: $('expiry').value,
    once: $('once').checked,
    encrypt: $('encrypt').checked,
    destination,
    ...extra
  });
}
async function capture(replace = -1) {
  if (files.length >= 3 && replace < 0)
    throw Error('Remove a file before adding a snap.');
  const source = await originalTab();
  if (!source?.url || !/^https?:/.test(source.url))
    throw Error('Use Snap from the toolbar on a web page.');
  if (!full) {
    const blob = await (await fetch(await Snap.capture(source))).blob();
    return openDraft({ sourceTab: source, snap: blob, replace });
  }
  const editor = await chrome.tabs.getCurrent();
  const original = await chrome.tabs.get(source.id);
  if (original.url !== source.url || original.windowId !== editor.windowId)
    throw Error('The original tab changed. Start a new capture.');
  let blob;
  try {
    await chrome.tabs.update(source.id, { active: true });
    await new Promise((resolve) => setTimeout(resolve, 270));
    blob = await (await fetch(await Snap.capture(source))).blob();
  } finally {
    const [active] = await chrome.tabs.query({
      currentWindow: true,
      active: true
    });
    if (active?.id === source.id)
      await chrome.tabs.update(editor.id, { active: true });
  }
  await editSnap(blob, (file) => {
    if (replace >= 0) files[replace] = file;
    else files.push(file);
    renderFiles();
  });
}
on('expand', () => openDraft());
on('snap', () => capture());
on('tab', async () => {
  const tab = await originalTab();
  if (!/^https?:/.test(tab?.url || ''))
    throw Error('Use Tab from the toolbar on a web page.');
  $('text').value = [$('text').value, tab.url].filter(Boolean).join('\n');
  deliveryID = randomID();
});
on('paste', async () => {
  if (navigator.clipboard.read) {
    const items = await navigator.clipboard.read();
    for (const item of items)
      if (item.types.includes('image/png'))
        return addFiles([
          new File([await item.getType('image/png')], 'Paste.png', {
            type: 'image/png'
          })
        ]);
  }
  $('text').value = await navigator.clipboard.readText();
  deliveryID = randomID();
});
// The web app and the full editor receive drafts only. Never send on dictation.
function voiceDraft(file) {
  if (extension) {
    chrome.tabs.create({url: webApp+'#dictate'});
    return;
  }
  const dialog=document.createElement('dialog');
  dialog.className='relay-voice';
  const frame=document.createElement('iframe');
  frame.src='/voice/studio.html?mode='+(file?'audio-to-text':'speech-to-text');
  frame.allow="microphone 'self'; clipboard-write 'self'";
  frame.title='Voice draft';
  const close=button('Close',()=>dialog.close(),'link');
  const receive=e=>{
    if(e.origin!==location.origin||e.source!==frame.contentWindow||!e.data)return;
    if(e.data.voice==='ready'){
      if(file)e.source.postMessage({voice:'load',file},location.origin);
      else e.source.postMessage({voice:'insert',label:'Use text',audio:true},location.origin);
    }
    if(e.data.voice==='height'&&Number.isFinite(e.data.height))frame.style.height=Math.min(3200,e.data.height)+'px';
    if(e.data.voice==='audio'&&e.data.blob instanceof Blob&&!file){
      addFiles([new File([e.data.blob],'Voice message.wav',{type:'audio/wav'})]);dialog.close();
    }
    if(e.data.voice==='text'&&typeof e.data.text==='string'&&!file){
      $('text').value=[$('text').value,e.data.text].filter(Boolean).join('\n');
      deliveryID=randomID();dialog.close();
    }
  };
  dialog.onclose=()=>{window.removeEventListener('message',receive);dialog.remove()};
  window.addEventListener('message',receive);
  dialog.append(close,frame);document.body.append(dialog);dialog.showModal();
}
const dictateButton=button('Voice',()=>voiceDraft(),'link');
dictateButton.title=extension?'Dictate in the Relay app':'Dictate a message';
$('paste').before(dictateButton);
$('attach').onclick = () => $('fileInput').click();
$('fileInput').onchange = (e) => {
  addFiles(e.target.files);
  e.target.value = '';
};
$('drop').ondragover = (e) => {
  e.preventDefault();
  $('drop').classList.add('hover');
};
$('drop').ondragleave = () => $('drop').classList.remove('hover');
$('drop').ondrop = (e) => {
  e.preventDefault();
  $('drop').classList.remove('hover');
  if (e.dataTransfer.files.length) addFiles(e.dataTransfer.files);
  else {
    $('text').value += e.dataTransfer.getData('text/plain');
    deliveryID = randomID();
  }
};
document.addEventListener('paste', (e) => {
  if (view === 'compose' && e.clipboardData.files.length) {
    e.preventDefault();
    addFiles(e.clipboardData.files);
  }
});
$('text').oninput = $('expiry').onchange = () => {
  deliveryID = randomID();
};
function another() {
  return button('Send another', () => show('compose'), 'primary', 'send');
}
on('send', async () => {
  const text = $('text').value,
    ttl = $('expiry').value,
    once = $('once').checked,
    device = selected();
  if (destination && !device)
    throw Error('Select a destination before sending.');
  $('compose').inert = true;
  try {
    if (device) {
      const result = await sendPrivate(
        device,
        deliveryID,
        text,
        files,
        ttl,
        once
      );
      show('result');
      receipt = result.until;
      $('result').replaceChildren(
        node('h2', 'Sent to ' + device.name),
        node(
          'p',
          'Encrypted · Available until ' +
            new Date(result.until).toLocaleTimeString()
        ),
        button(
          'Cancel transfer',
          async () => {
            await relay(device, 'cancel', { id: result.id });
            if (shared) profile('notify').catch(report);
            show('compose');
            notice('Transfer cancelled.');
          },
          'link danger'
        ),
        another()
      );
      if (shared) profile('notify').catch(report);
      refresh();
    } else {
      const item = await sendPublic(
        text,
        files,
        ttl,
        once,
        $('encrypt').checked
      );
      await remember(item);
      await sentCard(item);
    }
    $('text').value = '';
    files = [];
    renderFiles();
  } finally {
    $('compose').inert = false;
  }
});
async function removePublic(code) {
  await request('/api/clip/' + code, { method: 'DELETE' });
  if (shared) await profile('recent', { remove: code });
  else
    await storage.set(
      'recentClips',
      ((await storage.get('recentClips', true)) || []).filter(
        (x) => x.code !== code
      ),
      true
    );
  show('inbox');
  notice('Transfer deleted.');
}
async function sentCard(item) {
  show('result');
  receipt = item.expiresAt;
  const box = node('div', '', 'center');
  box.append(
    node(
      'h2',
      item.encrypted ? 'Scan or share the secure link' : 'Ready to retrieve'
    )
  );
  if (!item.encrypted)
    box.append(button(item.code, () => copy(item.code), 'pin'));
  box.append(
    await qr(item.shareLink),
    node('small', 'Expires ' + new Date(item.expiresAt).toLocaleTimeString()),
    button('Copy link', () => copy(item.shareLink), 'tint', 'link'),
    button('Delete now', () => removePublic(item.code), 'link danger'),
    another()
  );
  $('result').replaceChildren(box);
}
function received(text, items, until, code) {
  show('result');
  receipt = until;
  const box = $('result');
  box.replaceChildren(node('h2', 'Received'));
  if (text)
    box.append(
      node('pre', text, 'panel'),
      button('Copy text', () => copy(text)),
      button(
        'Save text',
        () => download(new File([text], 'Relay.txt', { type: 'text/plain' })),
        'link'
      )
    );
  for (const f of items) {
    if (imageFile(f)) box.append(preview(f, 'preview'));
    const r = row(
      f.name,
      size(f),
      button('Save', () => download(f))
    );
    if(!extension && f.type.startsWith('audio/'))r.append(button('Transcribe',()=>voiceDraft(f)));
    if (f.type === 'image/png' && window.ClipboardItem)
      r.append(
        button('Copy', async () => {
          await navigator.clipboard.write([
            new ClipboardItem({ 'image/png': f })
          ]);
          notice('Image copied.');
        })
      );
    box.append(r);
  }
  if (code)
    box.append(button('Delete now', () => removePublic(code), 'link danger'));
  if (!devices.length)
    box.append(button('Pair a device', startPair, 'link', 'plus'));
  box.append(button('Back to inbox', () => show('inbox'), 'primary'));
  refresh();
}
$('redeem').onsubmit = (e) => {
  e.preventDefault();
  busy(e.target.querySelector('button'), async () => {
    const raw = $('code').value.trim(),
      code = raw.match(/(?:^|[?&]code=)(\d{6})(?:$|[&#])/i)?.[1];
    if (!code) throw Error('Enter the six digits or the full link.');
    const keyString = raw.match(/#key=([\w-]+)/)?.[1];
    const key = keyString ? await ClipCrypto.importClipKey(keyString) : null;
    const path = '/api/clip/' + code;
    const data = await (await request(path)).json();
    if (data.encrypted && !key)
      throw Error('Paste the complete encrypted link, including its key.');
    const text =
      data.encrypted && data.text
        ? await ClipCrypto.decryptText(key, data.text)
        : data.text;
    const items = [];
    for (const f of data.files || []) {
      const bytes = new Uint8Array(
        await (await request(path + '/file/' + f.id)).arrayBuffer()
      );
      items.push(
        new File(
          [data.encrypted ? await ClipCrypto.decryptBytes(key, bytes) : bytes],
          f.name,
          { type: f.mimeType }
        )
      );
    }
    $('code').value = '';
    received(
      text,
      items,
      data.expiresAt,
      data.burnAfterRead || data.burned ? null : code
    );
  });
};
// Pairing uses a separate invitation. The symmetric transfer key stays in the fragment.
const defaultName = () =>
  matchMedia('(pointer: coarse)').matches
    ? 'My phone'
    : extension
      ? 'My computer'
      : 'My browser';
async function startPair(invite) {
  if (currentPair) return showPair(currentPair);
  show('pairing');
  const field = input(
    (await storage.get('name')) || defaultName(),
    'Device name'
  );
  const box = $('pairing');
  box.replaceChildren(
    node('h2', invite ? 'Connect to Relay' : 'Pair a device'),
    node('p', 'Choose a name for this device.'),
    field,
    button(
      invite ? 'Review connection' : 'Create pairing QR',
      async () => {
        const name = field.value.trim();
        if (!name) throw Error('Name this device first.');
        const token = randomID();
        let pending;
        if (invite) {
          pending = { id: invite.id, key: invite.key, token, name };
          await relay(pending, 'claim', { ticket: invite.ticket, name });
        } else {
          const { keyString: key } = await ClipCrypto.generateClipKey();
          const { id, ticket, until } = await relay({ token }, 'create', {
            name
          });
          pending = { id, key, token, name, ticket, until };
        }
        await storage.set('name', name);
        await storage.set('pending', pending, true);
        currentPair = pending;
        await showPair(pending);
      },
      'primary'
    ),
    button('Cancel', () => show('compose'), 'link')
  );
}
async function showPair(pair) {
  show('pairing');
  $('pairing').replaceChildren(node('h2', 'Checking invitation…'));
  pair.screen = '';
  await checkPair(pair);
}
async function checkPair(pair) {
  if (pair.checking) return;
  pair.checking = true;
  try {
    const status = await relay(pair, 'status');
    if (currentPair !== pair) return;
    if (status.active) {
      const device = {
        id: pair.id,
        key: pair.key,
        token: pair.token,
        name: status.peer
      };
      if (shared) await profile('add', device);
      else {
        const list = (await pairs()).filter((p) => p.id !== pair.id);
        await storage.set('devices', [device, ...list]);
      }
      await storage.set('pending', null, true);
      currentPair = null;
      devices = [device, ...devices.filter((d) => d.id !== device.id)];
      await choose(device.id);
      show('compose');
      notice('Connected to ' + device.name + '.');
      await refresh();
      if (!extension && (await storage.get('alerts')))
        registerAlerts(true).catch(report);
      return;
    }
    const screen = JSON.stringify([status.peer, status.approved]);
    if (view !== 'pairing' || pair.screen === screen) return;
    const box = $('pairing');
    const cancel = button(
      'Cancel pairing',
      async () => {
        await relay(pair, 'remove');
        currentPair = null;
        await storage.set('pending', null, true);
        show('compose');
      },
      'link danger'
    );
    if (!status.peer) {
      const link =
        webApp + '#pair=' + [pair.id, pair.ticket, pair.key].join('.');
      box.replaceChildren(
        node('h2', 'Scan with your other device'),
        node('p', 'Private invitation · Valid for 3 minutes'),
        await qr(link),
        button('Copy pairing link', () => copy(link), 'tint', 'link'),
        cancel
      );
    } else {
      const digest = new Uint8Array(
        await crypto.subtle.digest(
          'SHA-256',
          new TextEncoder().encode(pair.id + pair.key)
        )
      );
      const match = Array.from(digest.slice(0, 3), (n) =>
        n.toString(16).padStart(2, '0')
      )
        .join('')
        .toUpperCase();
      box.replaceChildren(
        node('h2', pair.name + ' + ' + status.peer),
        node('p', 'Confirm only if both screens show the same code.'),
        node('div', match, 'center pin'),
        status.approved
          ? node('p', 'Waiting for confirmation on ' + status.peer + '…')
          : button(
              'Confirm pairing',
              async () => {
                await relay(pair, 'approve');
                pair.screen = '';
                await checkPair(pair);
              },
              'primary'
            ),
        cancel
      );
    }
    pair.screen = screen;
  } catch (e) {
    if (e.status === 410 || e.status === 403) {
      currentPair = null;
      await storage.set('pending', null, true);
      show('devices');
    } else if (view === 'pairing') {
      pair.screen = '';
      $('pairing').replaceChildren(button('Try again', () => showPair(pair)));
    }
    report(e);
  } finally {
    pair.checking = false;
  }
}
on('pair', () => startPair());
on('newPair', () => startPair());
function deviceDialog(d, edit) {
  const dialog = node('dialog', '', 'deviceDialog');
  const form = node('form');
  form.method = 'dialog';
  const field = input(d.name, 'Device name');
  const heading = node(
    'h2',
    edit ? 'Rename device' : 'Disconnect ' + d.name + '?'
  );
  const action = node(
    'button',
    edit ? 'Save' : 'Disconnect',
    edit ? 'tint' : 'remove'
  );
  action.value = 'ok';
  const cancel = node('button', 'Cancel');
  cancel.type = 'button';
  cancel.onclick = () => dialog.close();
  const actions = node('div', '', 'inline');
  actions.append(cancel, action);
  form.append(
    heading,
    edit
      ? field
      : node(
          'p',
          'Pending transfers will be deleted on both devices. Saved copies stay on each device.'
        ),
    actions
  );
  dialog.append(form);
  document.body.append(dialog);
  return new Promise((resolve) => {
    dialog.onclose = () => {
      const result =
        dialog.returnValue === 'ok'
          ? edit
            ? field.value.trim()
            : true
          : false;
      dialog.remove();
      resolve(result);
    };
    dialog.showModal();
    if (edit) field.select();
  });
}
async function forget(d) {
  if (!(await deviceDialog(d, false))) return;
  try {
    await relay(d, 'remove');
  } catch (e) {
    if (e.status !== 410) throw e;
  }
  if (shared) await profile('forget', [d.id]);
  else
    await storage.set(
      'devices',
      (await pairs()).filter((p) => p.id !== d.id)
    );
  devices = devices.filter((p) => p.id !== d.id);
  updateDestination();
  renderLists();
}
async function rename(d) {
  const value = await deviceDialog(d, true);
  if (!value) return;
  d.name = value;
  if (shared) await profile('rename', { id: d.id, name: value });
  else
    await storage.set(
      'devices',
      (await pairs()).map((p) => (p.id === d.id ? { ...p, name: value } : p))
    );
  updateDestination();
  renderLists();
}
function renderLists() {
  const target = $('list'),
    incoming = $('incoming'),
    history = $('history');
  target.replaceChildren();
  incoming.replaceChildren();
  history.replaceChildren();
  const all = devices
    .flatMap((d) => (d.info?.messages || []).map((m) => ({ ...m, d })))
    .sort((a, b) => b.at - a.at);
  const unread = all.filter((m) => !m.sent && !m.opened && m.available).length;
  $('badge').hidden = !unread;
  $('badge').textContent = unread;
  if (extension)
    chrome.action.setBadgeText({ text: unread ? String(unread) : '' });
  if (!extension)
    $('alertHelp').textContent = devices.some((d) => d.info?.pushKey)
      ? 'On iPhone, enable alerts from the Home Screen app.'
      : devices.length
        ? 'Phone alerts are unavailable on this server. Open Inbox to check transfers.'
        : 'Pair a device to enable alerts.';
  $('alerts').disabled =
    !extension && !devices.some((d) => d.info?.pushKey) && !$('alerts').checked;
  if (!devices.length)
    target.append(
      node(
        'p',
        'Pair your phone or computer to skip codes on future transfers.'
      )
    );
  for (const d of devices) {
    const entry = row(
      d.name,
      d.offline
        ? 'Unable to check · Retry shortly'
        : d.info
          ? 'Last active · ' + ago(d.info.last)
          : 'Checking…',
      button('Rename ' + d.name, () => rename(d), 'icon', 'edit'),
      button('Remove ' + d.name, () => forget(d), 'icon', 'close')
    );
    entry.prepend(icon('phone'));
    target.append(entry);
  }
  for (const m of all) {
    if (m.until <= Date.now()) continue;
    const r = row(
      (m.sent ? 'To ' : 'From ') + m.d.name,
      (m.opened
        ? 'Opened'
        : m.sent
          ? 'Sent'
          : m.once
            ? 'View once'
            : 'Encrypted') +
        ' · ' +
        ago(m.at)
    );
    if (m.sent) {
      if (!m.opened)
        r.append(
          button(
            'Cancel',
            async () => {
              await relay(m.d, 'cancel', { id: m.id });
              if (shared) profile('notify').catch(report);
              await refresh();
            },
            'link danger'
          )
        );
      history.append(r);
    } else if (m.available) {
      r.append(
        button('Open', async () => {
          const data = await readPrivate(m.d, m.id);
          if (shared) profile('notify').catch(report);
          received(data.text, data.files, m.until);
        })
      );
      incoming.append(r);
    }
  }
  if (!incoming.childElementCount) {
    if (!devices.length)
      empty(
        incoming,
        'Your inbox',
        'Enter a code or pair a device to receive directly.'
      );
    else
      incoming.append(
        node(
          'p',
          devices.some((d) => d.offline)
            ? 'Connection interrupted. Retrying…'
            : 'All caught up. New transfers will appear here.',
          'panel'
        )
      );
  }
  const revision = ++historyRevision;
  storage.get('recentClips', true).then((list) => {
    if (revision !== historyRevision) return;
    for (const item of list || [])
      if (item.expiresAt > Date.now())
        history.append(
          row(
            item.label || 'One-time transfer',
            item.encrypted ? 'Encrypted' : item.code,
            button('View', () => sentCard(item)),
            button('Delete', () => removePublic(item.code), 'icon', 'close')
          )
        );
    if (!history.childElementCount)
      history.append(node('p', 'No active sends.'));
  });
}
let historyRevision = 0,
  lastPoll = 0,
  refreshQueued = false;
async function refresh() {
  if (syncing) {
    refreshQueued = true;
    return;
  }
  syncing = true;
  lastPoll = Date.now();
  try {
    const saved = await pairs();
    const fetched = await Promise.all(
      saved.map(async (p) => {
        try {
          return { ...p, info: await relay(p, 'status') };
        } catch (e) {
          if (e.status === 410 || e.status === 403) return null;
          return {
            ...p,
            offline: true,
            info: devices.find((d) => d.id === p.id)?.info
          };
        }
      })
    );
    const stale = saved.filter((p, i) => !fetched[i]);
    if (stale.length) {
      if (shared)
        await profile(
          'forget',
          stale.map((p) => p.id)
        );
      else
        await storage.set(
          'devices',
          (await pairs()).filter((p) => !stale.some((x) => x.id === p.id))
        );
      notice(
        'A paired device was disconnected. Choose a destination before sending.',
        true
      );
    }
    const next = fetched.filter(Boolean);
    if (JSON.stringify(next) !== JSON.stringify(devices) || !historyRevision) {
      devices = next;
      updateDestination();
      renderLists();
    }
  } finally {
    syncing = false;
    if (refreshQueued) {
      refreshQueued = false;
      queueMicrotask(() => refresh().catch(report));
    }
  }
}
async function registerAlerts(enable) {
  if (extension) {
    if (
      enable &&
      !(await chrome.permissions.request({ permissions: ['notifications'] }))
    )
      throw Error('Notification permission was declined.');
  } else {
    if (
      !('serviceWorker' in navigator) ||
      !('PushManager' in window) ||
      !('Notification' in window)
    )
      throw Error(
        'On iPhone, add Relay to your Home Screen and open it there.'
      );
    const key = devices.find((d) => d.info?.pushKey)?.info.pushKey;
    if (enable && !key)
      throw Error(
        'Pair a device first. Phone push also requires a configured push service.'
      );
    if (enable && (await Notification.requestPermission()) !== 'granted')
      throw Error('Allow notifications in your browser settings.');
    const registration = await navigator.serviceWorker.ready;
    let sub = await registration.pushManager.getSubscription();
    if (enable && !sub)
      sub = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: key
      });
    if (!enable && sub) await sub.unsubscribe();
    await Promise.all(
      devices.map((d) => relay(d, 'push', { sub: enable ? sub : null }))
    );
  }
  await storage.set('alerts', enable);
}
$('alerts').onchange = async (e) => {
  const box = e.target;
  box.disabled = true;
  try {
    await registerAlerts(box.checked);
    notice(box.checked ? 'Alerts enabled.' : 'Alerts off.');
  } catch (err) {
    box.checked = !box.checked;
    report(err);
  } finally {
    box.disabled = false;
  }
};
let installPrompt;
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  installPrompt = e;
});
on('home', async () => {
  if (installPrompt) {
    await installPrompt.prompt();
    installPrompt = null;
  } else
    notice(
      'Open your browser menu or Share, then choose Add to Home Screen. Pair from the installed app if it uses separate storage.'
    );
});
on('shortcut', () =>
  chrome.tabs.create({ url: 'chrome://extensions/shortcuts' })
);
on('connect', async () => {
  const secret = randomID();
  await storage.set('connector', { secret, until: Date.now() + 180000 }, true);
  await copy(chrome.runtime.id + '.' + secret);
  notice(
    'Connection code copied. Paste it only into the intended extension within 3 minutes.'
  );
});
async function linked() {
  const clients = (await storage.get('clients')) || {};
  $('linked').replaceChildren();
  for (const [id, c] of Object.entries(clients))
    $('linked').append(
      row(
        c.name,
        id,
        button(
          'Remove',
          async () => {
            delete clients[id];
            await storage.set('clients', clients);
            await linked();
          },
          'link danger'
        )
      )
    );
}
// Pair credentials live only in the extension for new pairs in a connected app.
// Import previous web pairs by ID without writing extension secrets to the origin.
async function connectProfile() {
  if (!shared) return;
  $('profileStatus').hidden = false;
  $('openRelay').href = webApp;
  $('profileText').append(
    connectedApp ? 'Synced with the Relay extension' : 'Same browser profile'
  );
  if (connectedApp) {
    const read = (key, session = false) => {
      try {
        return JSON.parse(
          (session ? sessionStorage : localStorage).getItem('relay:' + key) ||
            'null'
        );
      } catch {
        return null;
      }
    };
    const old = read('devices');
    if (Array.isArray(old) && old.length) {
      const result = await profile('import', {
        devices: old,
        destination: read('destination'),
        name: read('name')
      });
      if (result.conflicts)
        notice(
          'Some saved devices could not be merged. Pair them again.',
          true
        );
      else {
        // The extension owns these entries from now on. Do not resurrect removed devices.
        localStorage.removeItem('relay:devices');
        localStorage.removeItem('relay:destination');
      }
    }
    const recent = read('recentClips', true);
    if (Array.isArray(recent) && recent.length) {
      await profile('recent', { add: recent });
      sessionStorage.removeItem('relay:recentClips');
    }
  }
  chrome.storage.onChanged.addListener((changes, area) => {
    if (
      area === 'local' &&
      (changes.devices || changes.destination || changes.refreshInbox)
    ) {
      if (
        changes.destination &&
        !files.length &&
        !$('text').value &&
        !$('compose').inert
      ) {
        destination = changes.destination.newValue ?? '';
        updateDestination();
      }
      if (changes.devices) closeMenu();
      refresh().catch(report);
    }
    if (area === 'local' && changes.historyChanged) renderLists();
  });
}
async function boot() {
  const params = new URLSearchParams(location.search);
  const fragment = new URLSearchParams(location.hash.slice(1));
  if (!extension) {
    if (fragment.has('pair') || fragment.has('setup'))
      history.replaceState({}, '', location.pathname);
    if ('serviceWorker' in navigator)
      navigator.serviceWorker.register('./sw.js').catch(() => {});
  } else await linked();
  await connectProfile();
  if(!extension&&fragment.has('dictate')){history.replaceState({},'',location.pathname);voiceDraft()}
  devices = await pairs();
  destination = (await storage.get('destination')) || '';
  $('alerts').checked = !!(await storage.get('alerts'));
  updateDestination();
  currentPair = await storage.get('pending', true);
  if (fragment.has('pair')) {
    const [id, ticket, key] = fragment.get('pair').split('.');
    if (
      ![id, ticket].every((v) => /^[a-f0-9]{64}$/.test(v)) ||
      !/^[\w-]{43}$/.test(key)
    )
      throw Error('Invalid invitation.');
    if (devices.some((d) => d.id === id) || currentPair?.id === id)
      throw Error('Open this invitation on a different device.');
    if (currentPair && currentPair.id !== id)
      throw Error('Cancel the current invitation before opening another.');
    await startPair({ id, ticket, key });
  } else if (fragment.has('setup')) await startPair();
  else if (params.has('draft')) {
    const entry = await draft(params.get('draft'));
    if (!entry)
      throw Error('This draft has expired. Capture again from the toolbar.');
    sourceTab = entry.sourceTab;
    $('snap').hidden = $('tab').hidden = !sourceTab;
    $('text').value = entry.text || '';
    files = entry.files || [];
    $('expiry').value = entry.ttl || '15m';
    $('once').checked = !!entry.once;
    $('encrypt').checked = !!entry.encrypt;
    destination = entry.destination ?? destination;
    renderFiles();
    updateDestination();
    if (entry.source)
      notice('Draft from ' + entry.source + '. Review before sending.');
    if (entry.snap || Number.isInteger(entry.edit)) {
      await editSnap(entry.snap || files[entry.edit], (file) => {
        const index = entry.edit ?? entry.replace;
        if (index >= 0) files[index] = file;
        else files.push(file);
        renderFiles();
      });
    }
  } else if (currentPair) await showPair(currentPair);
  else if (fragment.has('inbox') || params.has('inbox')) show('inbox');
  else if (extension) {
    const { lastSentClip, lastError } = await chrome.storage.session.get([
      'lastSentClip',
      'lastError'
    ]);
    await chrome.storage.session.remove(['lastSentClip', 'lastError']);
    if (lastError) notice(lastError, true);
    else if (lastSentClip?.expiresAt > Date.now()) await sentCard(lastSentClip);
  }
  await refresh();
}
setInterval(() => {
  if (receipt && Date.now() >= receipt) {
    show('inbox');
    notice('Transfer expired.');
  }
  if (document.hidden) return;
  if (currentPair && view === 'pairing') checkPair(currentPair);
  else if (
    devices.length &&
    (view === 'inbox' || Date.now() - lastPoll > 14000)
  )
    refresh().catch(report);
}, 3000);
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) refresh().catch(report);
});
boot().catch(report);
