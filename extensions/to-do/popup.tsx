import React, { useState, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import TaskBoard, {
  Icon,
  Actions
} from '../../src/pages/extensions/todo/TaskBoard';
import { exportTasks, Task } from '../../src/pages/extensions/todo/model';
import './style.css';

const settings = location.hash === '#sync';
const site = 'https://toolso.me';
const local = chrome.storage.local;
type Snapshot = {
  tasks: Task[];
  local: string[];
  account?: string;
  automatic: boolean;
  pending: number;
  last?: number;
  status?: string;
  warning?: string;
};
async function send(type: string, payload: object = {}) {
  const result = await chrome.runtime.sendMessage({ type, ...payload });
  if (result.error) throw Error(result.error);
  return result.value;
}
function App() {
  const [state, update] = useState<Snapshot>(),
    [draft, setDraft] = useState(''),
    [alert, warn] = useState(''),
    [notify, enable] = useState(false);
  const [dark, theme] = useState(false);
  useEffect(() => {
    const media = matchMedia('(prefers-color-scheme: dark)');
    const mode = () => theme(media.matches);
    mode();
    media.addEventListener('change', mode);
    async function read(first = false) {
      const { draft, notify } = await local.get(['draft', 'notify']);
      if (first) setDraft(draft || '');
      enable(!!notify);
      const snapshot = await send('read');
      update(snapshot);
      if (first && snapshot.account) await send('refresh');
    }
    const changed = (changes) => {
      if (changes.board || changes.notify) void read();
    };
    local.onChanged.addListener(changed);
    void read(true).catch((e) => warn(e.message));
    return () => {
      local.onChanged.removeListener(changed);
      media.removeEventListener('change', mode);
    };
  }, []);
  async function control(fn: () => Promise<void>) {
    warn('');
    try {
      await fn();
    } catch (e) {
      warn(e.message);
    }
  }
  const openSettings = () =>
    chrome.tabs.create({ url: chrome.runtime.getURL('popup.html#sync') });
  const account = state?.account;
  const status = account
    ? state.pending
      ? state.pending + ' pending'
      : state.status || 'Connecting…'
    : 'Local only';
  return (
    <main className={settings ? 'settings' : 'popup'} data-todo-dark={dark}>
      <header className="desk-brand">
        <img src="icons/icon-48.png" width="26" height="26" alt="" />
        <b>
          Tool<span>so.me</span>
        </b>
        <h1>{settings ? 'To-Do settings' : 'To-Do'}</h1>
        <a
          href={site + '/extensions/desk#tasks'}
          target="_blank"
          rel="noreferrer"
          title="Open Desk"
          aria-label="Open Desk"
        >
          <Icon name="external" />
        </a>
        {!settings && (
          <Actions label="To-Do options">
            <button onClick={openSettings}>
              <Icon name="cloud" />
              Sync &amp; settings
            </button>
            <button
              disabled={!state?.tasks.length}
              onClick={() => state && exportTasks(state.tasks)}
            >
              <Icon name="receive" />
              Export tasks
            </button>
            <button
              onClick={() =>
                chrome.tabs.create({ url: site + '/extensions/to-do#share' })
              }
            >
              <Icon name="share" />
              Share To-Do extension
            </button>
          </Actions>
        )}
      </header>
      {(alert || state?.warning) && (
        <p role="alert">
          {alert || state.warning}{' '}
          <button
            onClick={() => (alert ? warn('') : send('dismiss', { account }))}
          >
            Dismiss
          </button>
        </p>
      )}
      {state &&
        (settings ? (
          <>
            <Sharing
              key={account || 'local'}
              state={state}
              status={status}
              control={control}
            />
            <section className="panel">
              <h2>On this device</h2>
              <label>
                <input
                  type="checkbox"
                  checked={notify}
                  onChange={(e) => {
                    const on = e.target.checked;
                    void control(async () => {
                      if (
                        on &&
                        !(await chrome.permissions.request({
                          permissions: ['notifications']
                        }))
                      )
                        throw Error(
                          'Allow notifications to receive timer alerts.'
                        );
                      await local.set({ notify: on });
                      if (!on)
                        await chrome.permissions.remove({
                          permissions: ['notifications']
                        });
                    });
                  }}
                />
                Notify me when a countdown or break ends
              </label>
              <p>
                Download a copy of your current tasks, including subtasks,
                timers and trash.
              </p>
              <button
                className="link"
                disabled={!state.tasks.length}
                onClick={() => exportTasks(state.tasks)}
              >
                Export tasks as JSON
              </button>
            </section>
          </>
        ) : (
          <TaskBoard
            key={account || 'local'}
            tasks={state.tasks}
            draft={draft}
            saveDraft={(draft) => {
              setDraft(draft);
              void local.set({ draft });
            }}
            autoFocus
            localIds={account ? new Set(state.local) : undefined}
            change={(command) => send('change', { command, account })}
          />
        ))}
      <footer className="desk-status">
        <button
          onClick={
            settings ? () => location.assign('popup.html') : openSettings
          }
        >
          <Icon name="laptop" />
          {settings ? 'Back to tasks' : status}
          <Icon name="down" />
        </button>
        {(!settings || account) && (
          <button
            onClick={
              account ? () => control(() => send('refresh')) : openSettings
            }
          >
            <Icon name="cloud" />
            {account ? 'Sync now' : 'Sync'}
          </button>
        )}
      </footer>
    </main>
  );
}
function Sharing({ state, status, control }) {
  const [selection, select] = useState<string[]>([]),
    [auto, setAuto] = useState(state.automatic),
    [saved, confirmSave] = useState(false);
  const { account } = state;
  const candidates = state.tasks.filter(
    (t) => !t.deleted && state.local.includes(t.id)
  );
  if (!account)
    return (
      <section className="panel">
        <h2>Take your tasks with you</h2>
        <p>
          Use your Desk passkey to see tasks on your other devices. Choose what
          to upload after signing in. Sticky Notes stays separate.
        </p>
        <button
          className="primary"
          onClick={() =>
            control(async () => {
              if (
                !(await chrome.permissions.request({
                  origins: ['https://toolso.me/*']
                }))
              )
                throw Error('Allow access to Toolso.me to connect Desk.');
              await send('login');
            })
          }
        >
          Sign in with Desk
        </button>
      </section>
    );
  return (
    <section className="panel">
      <h2>
        Desk {account.slice(0, 6)} · {status}
      </h2>
      <p>
        Choose local tasks to sync, including their steps, dates and timers. You
        can manage synced tasks from Desk on your phone.
      </p>
      {!!candidates.length && (
        <>
          <button
            className="link"
            onClick={() => {
              select(selection.length ? [] : candidates.map((t) => t.id));
              confirmSave(false);
            }}
          >
            {selection.length ? 'Clear selection' : 'Select all'}
          </button>
          <div className="options">
            {candidates.map((t) => (
              <label key={t.id}>
                <input
                  type="checkbox"
                  checked={selection.includes(t.id)}
                  onChange={(e) => {
                    select(
                      e.target.checked
                        ? [...selection, t.id]
                        : selection.filter((id) => id !== t.id)
                    );
                    confirmSave(false);
                  }}
                />
                {t.title}
              </label>
            ))}
          </div>
        </>
      )}
      <label>
        <input
          type="checkbox"
          checked={auto}
          onChange={(e) => {
            setAuto(e.target.checked);
            confirmSave(false);
          }}
        />
        Automatically sync new tasks on this device
      </label>
      <button
        className="primary"
        onClick={() =>
          control(async () => {
            await send('select', { ids: selection, automatic: auto, account });
            select([]);
            confirmSave(true);
          })
        }
      >
        Save sync choices
      </button>
      {saved && <span role="status"> Choices saved</span>}
      <p>
        Disconnecting removes synced tasks from this browser. Your local tasks
        and your Desk library stay intact.
      </p>
      <button
        className="link"
        onClick={() => {
          if (confirm('Disconnect this To-Do extension from Desk?'))
            void control(() => send('logout', { account }));
        }}
      >
        Disconnect
      </button>
    </section>
  );
}
createRoot(document.getElementById('root')!).render(<App />);
