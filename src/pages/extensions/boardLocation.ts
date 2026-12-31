export const standalone = /^\/board(?:\/|$)/.test(location.pathname);
const fragment = new URLSearchParams(location.hash.slice(1));
export const deviceRoute = standalone && fragment.has('device');
export const requestedBoard = standalone ? location.pathname.split('/')[2] : '';
export const invitation =
  requestedBoard === 'share' ? fragment.get('invite') : null;
export const publicView =
  requestedBoard === 'share' ? fragment.get('view') : null;
export const startNote = standalone
  ? fragment.get('note') || location.hash.match(/^#note-([a-f0-9-]{36})$/)?.[1]
  : null;
export const startCamera = standalone ? fragment.get('at') : null;
export const boardUrl = (id: string, local: boolean) =>
  '/board/' + id + (local ? '#device' : '');
export const overviewUrl = (local: boolean) =>
  !standalone &&
  (location.pathname === '/desk/app' ||
    new URLSearchParams(location.search).get('app') === '1')
    ? '#boards'
    : '/desk/app?space=' + (local ? 'device' : 'sync') + '#boards';
export function cameraLink({
  x,
  y,
  w,
  h,
  z
}: {
  x: number;
  y: number;
  w: number;
  h: number;
  z: number;
}) {
  return [(x + w / 2) / z, (y + h / 2) / z, z]
    .map((n) => +n.toFixed(5))
    .join(',');
}
export function cameraAt(at: string | null, view: { w: number; h: number }) {
  const [x, y, z] = at?.split(',').map(Number) || [];
  if (Math.abs(x) <= 1e10 && Math.abs(y) <= 1e10 && z >= 0.00001 && z <= 4)
    return { x: x * z - view.w / 2, y: y * z - view.h / 2, z };
}

export function rememberDesk(local: boolean, tab: string) {
  // Keep the section the user entered Boards from for the canvas Desk link.
  if (standalone || tab === 'boards') return;
  sessionStorage.setItem(
    'desk.return.' + local,
    JSON.stringify({
      tab,
      app:
        location.pathname === '/desk/app' ||
        new URLSearchParams(location.search).has('app')
    })
  );
}
export function deskUrl(local: boolean) {
  const { app = true, tab = 'today' } = JSON.parse(
    sessionStorage.getItem('desk.return.' + local) || '{}'
  );
  return (
    (app || local ? '/desk/app?' : '/extensions/desk?') +
    'space=' +
    (local ? 'device' : 'sync') +
    '#' +
    (['today', 'notes', 'timer', 'tasks', 'trash'].includes(tab)
      ? tab
      : 'today')
  );
}
export function recentTimes(account: string): Record<string, number> {
  try {
    return JSON.parse(localStorage.getItem('desk.recent.' + account) || '{}');
  } catch {
    return {};
  }
}
