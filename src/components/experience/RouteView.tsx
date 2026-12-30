import {
  Suspense,
  useState,
  useEffect,
  useDeferredValue,
  useLayoutEffect,
  useRef,
  ReactNode
} from 'react';
import { useLocation, useNavigationType, Location } from 'react-router-dom';
import {
  ErrorBoundary,
  Pending,
  useNavigationFeedback,
  useProgress
} from './Feedback';
import { routeKind } from './Frames';

// Let React prepare the next screen in the background. A slow import gets
// the real destination shell after the grace period, with no artificial wait.
export function useRouteView() {
  const current = useLocation();
  const prepared = useDeferredValue(current);
  const [expired, setExpired] = useState<Location>();
  const waiting = prepared.pathname !== current.pathname && expired !== current;
  useProgress(waiting);
  useEffect(() => {
    if (!waiting) return;
    const id = setTimeout(() => setExpired(current), 175);
    return () => clearTimeout(id);
  }, [waiting, current]);
  const visible = waiting ? prepared : current;
  const navigation = useNavigationType();
  const previous = useRef(visible.pathname);
  // Reset when the destination commits, leaving Back and in-page links alone.
  useLayoutEffect(() => {
    if (
      previous.current !== visible.pathname &&
      !visible.hash &&
      navigation !== 'POP'
    )
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    previous.current = visible.pathname;
  }, [visible.pathname, visible.hash, navigation]);
  useNavigationFeedback(visible.key);
  return visible;
}
export function RouteView({
  path,
  children
}: {
  path: string;
  children: ReactNode;
}) {
  return (
    <ErrorBoundary resetKey={path}>
      <Suspense fallback={<Pending kind={routeKind(path)} />}>
        <div key={path} className="gt-settle">
          {children}
        </div>
      </Suspense>
    </ErrorBoundary>
  );
}
