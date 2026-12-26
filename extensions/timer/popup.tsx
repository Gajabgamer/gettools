import React from 'react';
import { createRoot } from 'react-dom/client';
import Timer from '../../src/pages/extensions/timer/Timer';
import type { Port } from '../../src/pages/extensions/timer/client';
import './popup.css';
async function call(type: string, props = {}) {
  const result = await chrome.runtime.sendMessage({ type, ...props });
  if (result.error) throw Error(result.error);
  return result.value;
}
const port: Port = {
  read: (command, rev) => call('read', { command, rev }),
  save: (prefs) => call('prefs', { prefs }),
  enable: async () =>
    ((await chrome.permissions.contains({ permissions: ['notifications'] })) ||
      (await chrome.permissions.request({ permissions: ['notifications'] }))) &&
    (await chrome.notifications.getPermissionLevel()) === 'granted',
  test: (preview) => call(preview ? 'preview' : 'test'),
  connect: async (remove) => {
    if (
      !remove &&
      !(await chrome.permissions.request({ origins: ['https://toolso.me/*'] }))
    )
      throw Error('Allow Toolso.me access to sync.');
    await call(remove ? 'disconnect' : 'connect');
    if (remove && chrome.runtime.getManifest().optional_host_permissions)
      await chrome.permissions.remove({ origins: ['https://toolso.me/*'] });
  }
};
createRoot(document.getElementById('root')!).render(<Timer extension={port} />);
