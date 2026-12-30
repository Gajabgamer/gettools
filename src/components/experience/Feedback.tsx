import React, {
  Component,
  ReactNode,
  useState,
  useSyncExternalStore,
  useEffect,
  useLayoutEffect
} from 'react';
import {
  beginActivity,
  indicate,
  isWorking,
  observeActivity
} from './activity';
import { Frame, ToolFrame } from './Frames';
import './experience.css';

export function TopProgressBar() {
  const pending = useSyncExternalStore(observeActivity, isWorking, isWorking);
  const [failure, fail] = useState(false);
  useEffect(() => {
    const failed = () => fail(true);
    window.addEventListener('gt-action-error', failed);
    return () => window.removeEventListener('gt-action-error', failed);
  }, []);
  return (
    <>
      {pending && (
        <div className="gt-progress" role="progressbar" aria-label="Loading" />
      )}
      {failure && (
        <div className="gt-action-error" role="alert">
          Action failed. Please try again.{' '}
          <button onClick={() => fail(false)}>Dismiss</button>
        </div>
      )}
    </>
  );
}

export function useProgress(active: boolean) {
  useLayoutEffect(() => {
    if (active) return beginActivity();
  }, [active]);
}
export function useNavigationFeedback(key: string) {
  useEffect(() => {
    let done: (() => void) | undefined;
    let timer: number;
    const clear = () => {
      window.clearTimeout(timer);
      done?.();
      done = undefined;
    };
    const click = (e: MouseEvent) => {
      if (
        (e.target as Element)?.closest?.(
          'a[aria-busy=true][aria-disabled=true]'
        )
      ) {
        e.preventDefault();
        e.stopPropagation();
        return;
      }
      if (e.ctrlKey || e.altKey || e.metaKey || e.shiftKey || e.button !== 0)
        return;
      const link = (e.target as Element)?.closest?.<HTMLAnchorElement>(
        'a[href]'
      );
      if (
        !link ||
        (link.target && link.target !== '_self') ||
        link.hasAttribute('download') ||
        link.origin !== location.origin ||
        link.href === location.href
      )
        return;
      if (
        link.pathname === location.pathname &&
        link.search === location.search &&
        !link.closest('.desk-app')
      )
        return;
      clear();
      done = indicate(link);
      timer = window.setTimeout(clear, 12000);
    };
    document.addEventListener('click', click, true);
    window.addEventListener('pagehide', clear);
    window.addEventListener('hashchange', clear);
    return () => {
      clear();
      document.removeEventListener('click', click, true);
      window.removeEventListener('pagehide', clear);
      window.removeEventListener('hashchange', clear);
    };
  }, [key]);
}

export function Pending({
  kind = 'form',
  label = 'Loading'
}: {
  kind?: string;
  label?: string;
}) {
  useProgress(true);
  return (
    <div className="gt-pending" role="status" aria-busy="true">
      <span className="gt-sr">{label}</span>
      <div aria-hidden="true">
        {kind === 'fields' || kind === 'drop' ? (
          <ToolFrame upload={kind === 'drop'} />
        ) : (
          <Frame kind={kind} />
        )}
      </div>
    </div>
  );
}
export function EmptyState({
  title,
  detail,
  action,
  onClick
}: {
  title: string;
  detail?: string;
  action?: string;
  onClick?: () => void;
}) {
  return (
    <section className="gt-feedback">
      <svg
        width="36"
        height="36"
        viewBox="0 0 32 32"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        aria-hidden="true"
      >
        <circle cx="13" cy="13" r="9" />
        <path d="m20 20 7 7M10 13h6" />
      </svg>
      <strong>{title}</strong>
      {detail && <p>{detail}</p>}
      {action && (
        <button type="button" className="gt-primary" onClick={onClick}>
          {action}
        </button>
      )}
    </section>
  );
}
export function ErrorFallback({
  retry,
  title = 'This section couldn’t load',
  detail = 'Check your connection and try again.'
}: {
  retry: () => void;
  title?: string;
  detail?: string;
}) {
  return (
    <section className="gt-feedback" role="alert">
      <svg
        width="40"
        height="40"
        viewBox="0 0 32 32"
        stroke="currentColor"
        fill="none"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M27 12A12 12 0 1 0 27 21M27 5v7h-7M16 11v6m0 4v.1" />
      </svg>
      <strong>{title}</strong>
      <p>{detail}</p>
      <button type="button" className="gt-primary" onClick={retry}>
        Try Again
      </button>
      <a href="/">Back to Home</a>
    </section>
  );
}

export class ErrorBoundary extends Component<
  { children: ReactNode; resetKey?: string },
  { error: Error | null; key?: string }
> {
  state: { error: Error | null; key?: string } = {
    error: null,
    key: this.props.resetKey
  };
  static getDerivedStateFromError(reason: unknown) {
    return {
      error: reason instanceof Error ? reason : new Error('View failed')
    };
  }
  static getDerivedStateFromProps(
    props: { resetKey?: string },
    state: { key?: string }
  ) {
    return props.resetKey === state.key
      ? null
      : { error: null, key: props.resetKey };
  }
  render() {
    const error = this.state.error;
    if (!error) return this.props.children;
    // React.lazy caches a rejected import for this document.
    const chunk =
      /dynamically imported|module script|loading chunk|importing a module|css preload/i.test(
        error.message
      );
    return (
      <ErrorFallback
        retry={() =>
          chunk ? location.reload() : this.setState({ error: null })
        }
        detail={
          chunk
            ? 'The download was interrupted. Try again to reload this page.'
            : 'Something went wrong while displaying this section.'
        }
      />
    );
  }
}
