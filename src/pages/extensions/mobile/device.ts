import { reconcileNotes } from '../../../../worker/note-link.mjs';
import { createStore, update } from 'idb-keyval';
import { boards } from '../../../../worker/note-boards.mjs';
import { library, sweep } from '../../../../worker/note-library.mjs';
import { tasks, sweepTasks } from '../../../../worker/task-library.mjs';

// The device area is independent of every signed-in account. Only explicit local
// edits reach this database. Reuse the same validation and revisions as Desk.
export const deviceId = 'this-device';
let store: ReturnType<typeof createStore> | undefined;
export async function deviceRequest(
  endpoint: string,
  command: { action: string }
) {
  if (!['/api/notes', '/api/tasks'].includes(endpoint))
    throw Error('Unknown area');
  store ??= createStore('toolsome-desk-device-v1', 'items');
  let result: unknown;
  await update<Map<string, unknown>>(
    endpoint,
    (previous) => {
      const data = previous ?? new Map<string, unknown>();
      const kv = {
        get: (key: string) => data.get(key),
        put: (key: string, value: unknown) => data.set(key, value),
        delete: (key: string) => data.delete(key),
        list: ({ prefix }: { prefix: string }) =>
          Array.from(data).filter(([key]) => key.startsWith(prefix))
      };
      const now = Date.now();
      if (endpoint === '/api/tasks') {
        sweepTasks(kv, now);
        result = tasks(
          kv,
          {
            cursor: undefined,
            id: undefined,
            op: undefined,
            base: undefined,
            patch: undefined,
            ...command
          },
          now
        );
      } else {
        sweep(kv, now);
        result =
          command.action === 'linkNotes' && 'snapshot' in command
            ? reconcileNotes(kv, command.snapshot, now)
            : command.action.startsWith('board')
              ? boards(kv, command, now)
              : library(kv, command, now);
      }
      return data;
    },
    store
  );
  if (
    endpoint === '/api/notes' &&
    ['save', 'purge', 'boardSave', 'boardManage', 'boardImport'].includes(
      command.action
    )
  )
    window.dispatchEvent(new Event('desk-device-edit'));
  return result as { error?: number; reason?: string };
}
