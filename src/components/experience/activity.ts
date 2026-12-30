// Only user-initiated work participates. Polling, autosave and analytics stay silent.
const listeners = new Set<() => void>();
let pending = 0;
export function observeActivity(fn: () => void) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}
export const isWorking = () => pending > 0;
export function beginActivity() {
  let done = false;
  pending++;
  listeners.forEach((fn) => fn());
  return () => {
    if (done) return;
    done = true;
    pending--;
    listeners.forEach((fn) => fn());
  };
}

const locks = new WeakSet<HTMLElement>();
export function indicate(node: HTMLElement) {
  const finish = beginActivity();
  const prior = node.getAttribute('aria-busy');
  const disabled = node.getAttribute('aria-disabled');
  locks.add(node);
  node.setAttribute('aria-busy', 'true');
  node.setAttribute('aria-disabled', 'true');
  const timer = window.setTimeout(
    () => node.setAttribute('data-gt-busy', ''),
    150
  );
  return () => {
    clearTimeout(timer);
    locks.delete(node);
    node.removeAttribute('data-gt-busy');
    if (prior === null) node.removeAttribute('aria-busy');
    else node.setAttribute('aria-busy', prior);
    if (disabled === null) node.removeAttribute('aria-disabled');
    else node.setAttribute('aria-disabled', disabled);
    finish();
  };
}

// Capture the element before React clears currentTarget. Keep the label in flow.
export function runAction<
  E extends { currentTarget: EventTarget; preventDefault: () => void }
>(event: E, action: () => unknown) {
  const node = event.currentTarget;
  if (!(node instanceof HTMLElement)) {
    action();
    return;
  }
  if (locks.has(node)) {
    event.preventDefault();
    return;
  }
  const result = action();
  if (!result || typeof (result as PromiseLike<unknown>).then !== 'function')
    return;
  const end = indicate(node);
  void Promise.resolve(result).then(end, (reason) => {
    end();
    console.error('Action failed', reason);
    window.dispatchEvent(new Event('gt-action-error'));
  });
}

type ActionEvent = { currentTarget: EventTarget; preventDefault: () => void };
export function withActivity(action: (event: ActionEvent) => unknown) {
  return (event: ActionEvent) => runAction(event, () => action(event));
}
