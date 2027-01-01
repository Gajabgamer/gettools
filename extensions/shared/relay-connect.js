function connectRelay(anchor, content) {
  const original = document.getElementById(anchor);
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = 'Send with Relay';
  button.id = anchor === 'btn-share-shelf' ? 'pack-relay' : 'send-relay';
  if (original.closest('.action-row') || anchor === 'btn-share-shelf') {
    button.className = 'btn-outline full';
    original.parentElement.after(button);
  } else {
    button.className = original.className;
    original.after(button);
  }
  if (anchor !== 'btn-send') button.style.marginTop = '6px';
  const sync = () => {
    button.disabled = original.disabled;
  };
  new MutationObserver(sync).observe(original, {
    attributes: true,
    attributeFilter: ['disabled']
  });
  sync();
  button.onclick = async () => {
    button.disabled = true;
    try {
      const item = await content();
      if (!item) throw Error('Choose content first.');
      let { relayAccess } = await chrome.storage.local.get('relayAccess');
      if (!relayAccess) {
        const code = await new Promise((resolve) => {
          const dialog = document.createElement('dialog');
          Object.assign(dialog.style, {
            borderRadius: '14px',
            border: '1px solid #8390b844',
            background: 'var(--surface,#191d27)',
            color: 'var(--text,#fff)',
            maxWidth: 'min(320px,90vw)',
            padding: '16px',
            boxSizing: 'border-box'
          });
          const form = document.createElement('form');
          form.method = 'dialog';
          form.style.cssText = 'display:grid;gap:10px;font-size:13px';
          const label = document.createElement('label');
          label.textContent =
            'In Relay, open Device settings and copy a code from Connect other extensions.';
          const field = document.createElement('input');
          field.autocomplete = 'off';
          field.type = 'password';
          field.placeholder = 'Connection code';
          field.style.cssText =
            'padding:10px;border:1px solid #8590ab;border-radius:8px;font:inherit;min-width:0';
          const accept = document.createElement('button');
          accept.className = 'btn-primary primary';
          accept.value = 'ok';
          accept.textContent = 'Connect to Relay';
          const cancel = document.createElement('button');
          cancel.className = 'btn-text';
          cancel.textContent = 'Cancel';
          cancel.type = 'button';
          cancel.onclick = () => dialog.close();
          form.append(label, field, accept, cancel);
          dialog.append(form);
          document.body.append(dialog);
          dialog.onclose = () => {
            resolve(dialog.returnValue === 'ok' ? field.value : '');
            dialog.remove();
          };
          dialog.showModal();
          field.focus();
        });
        if (!code) return;
        const [id, secret] = code.trim().split('.');
        if (!/^[a-p]{32}$/.test(id) || !/^[a-f0-9]{64}$/.test(secret))
          throw Error('Invalid connection code.');
        const response = await chrome.runtime.sendMessage(id, {
          action: 'link',
          secret,
          name: chrome.runtime.getManifest().name
        });
        if (!response?.grant) throw Error('Create a fresh code in Relay.');
        relayAccess = { id, grant: response.grant };
        await chrome.storage.local.set({ relayAccess });
      }
      const payload = { action: 'draft', grant: relayAccess.grant };
      if (typeof item === 'string') payload.text = item;
      else {
        if (item.size > 5242880)
          throw Error('Relay accepts up to 5 MB per file.');
        payload.data = await new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result);
          reader.onerror = () => reject(reader.error);
          reader.readAsDataURL(item);
        });
      }
      const reply = await chrome.runtime.sendMessage(relayAccess.id, payload);
      if (!reply?.ok) {
        await chrome.storage.local.remove('relayAccess');
        throw Error('Reconnect to Relay and try again.');
      }
    } catch (error) {
      if (/receiving end/i.test(error.message))
        await chrome.storage.local.remove('relayAccess');
      const errorLine = document.createElement('p');
      errorLine.style.cssText =
        'font:13px system-ui;color:var(--danger,#fb9ea4);line-height:1.4';
      errorLine.role = 'alert';
      errorLine.textContent = error.message;
      button.after(errorLine);
      setTimeout(() => errorLine.remove(), 6500);
    } finally {
      sync();
    }
  };
}
