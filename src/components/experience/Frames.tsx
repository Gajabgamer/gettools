import React from 'react';

// Also rendered at build time, before the router and theme provider exist.
export function Skeleton({
  width = '100%',
  height = 14,
  radius = 6
}: {
  width?: string | number;
  height?: number | string;
  radius?: number;
}) {
  return (
    <span
      aria-hidden="true"
      className="gt-block animate-pulse"
      style={{ width, height, borderRadius: radius }}
    />
  );
}
const repeat = (n: number, render: (i: number) => React.ReactNode) =>
  Array.from({ length: n }, (_, i) => (
    <React.Fragment key={i}>{render(i)}</React.Fragment>
  ));
export function Lines({ count = 4 }: { count?: number }) {
  return (
    <div className="gt-lines">
      {repeat(count, (i) => (
        <Skeleton width={['92%', '75%', '88%', '58%'][i % 4]} />
      ))}
    </div>
  );
}
export function Cards({ count = 6 }: { count?: number }) {
  return (
    <div className="gt-cards">
      {repeat(count, () => (
        <div className="gt-panel">
          <Skeleton width={40} height={40} radius={10} />
          <Lines count={2} />
        </div>
      ))}
    </div>
  );
}
export function ToolFrame({ upload = false }: { upload?: boolean }) {
  return upload ? (
    <div className="gt-drop" data-upload-panel="">
      <Skeleton width={58} height={58} radius={14} />
      <Skeleton width={174} height={48} radius={8} />
      <Skeleton width="45%" />
    </div>
  ) : (
    <div className="gt-editors">
      {repeat(2, () => (
        <div>
          <Skeleton width="35%" height={18} />
          <div className="gt-panel">
            <Lines count={5} />
          </div>
          <Skeleton width={104} height={32} />
        </div>
      ))}
    </div>
  );
}
export function routeKind(path: string) {
  if (path === '/') return 'home';
  if (path === '/guides' || path.startsWith('/categories/')) return 'browse';
  if (path === '/extensions') return 'extensions';
  if (path === '/extensions/desk') return 'desk';
  if (path === '/desk' || path === '/online-whiteboard') return 'product';
  if (path.startsWith('/extensions/')) return 'product';
  if (path === '/blog') return 'journal';
  if (path === '/tables') return 'tables';
  if (path === '/online-clipboard') return 'clipboard';
  if (path.startsWith('/use-cases/')) {
    if (/(clipboard|phone-to-pc|screenshots-between|vm-rdp)/.test(path))
      return 'clipboard';
    return /json|duplicate-lines|compare-two|unix-timestamp|qr-code/.test(path)
      ? 'tool'
      : 'upload';
  }
  if (path.startsWith('/blog/') || !path.slice(1).includes('/'))
    return 'article';
  return /^\/(pdf|image-generic|png|gif|audio|video|converters)\//.test(path) &&
    !path.endsWith('qr-code')
    ? 'upload'
    : 'tool';
}
export function Frame({ kind }: { kind: string }) {
  const heading = (
    <div className="gt-lines">
      <Skeleton height={32} width="min(70%,340px)" radius={9} />
      <Skeleton width="min(90%,510px)" height={17} />
    </div>
  );
  if (kind === 'board')
    return (
      <div className="gt-canvas">
        <Skeleton width="min(42%,310px)" height={48} radius={14} />
        <Skeleton width={44} height="46vh" radius={14} />
        <Skeleton width={170} height={44} radius={14} />
      </div>
    );
  if (kind === 'list')
    return (
      <div className="gt-pending-list">
        {repeat(4, () => (
          <div>
            <Skeleton width={20} height={20} />
            <Skeleton width="55%" />
          </div>
        ))}
      </div>
    );
  if (kind === 'result') return <Lines count={5} />;
  if (kind === 'cards') return <Cards count={3} />;
  if (kind === 'form')
    return (
      <div className="gt-lines">
        {heading}
        <Skeleton height={48} radius={10} />
        <Lines count={3} />
      </div>
    );
  return (
    <div className={'gt-layout gt-' + kind}>
      {kind === 'tool' || kind === 'upload' ? (
        <>
          <Skeleton width="32%" />
          <div className="gt-tool-header">
            <Skeleton width={40} height={40} radius={12} />
            {heading}
            <Skeleton width="36%" height={26} />
          </div>
          <ToolFrame upload={kind === 'upload'} />
        </>
      ) : kind === 'home' || kind === 'browse' ? (
        <>
          <div className="gt-catalog-title">
            {heading}
            <Skeleton width="35%" />
          </div>
          {kind === 'home' && (
            <section className="gt-featured">
              <Skeleton height={18} width={116} />
              <Cards count={4} />
            </section>
          )}
          <section>
            <Skeleton height={18} width={128} />
            <Cards count={9} />
          </section>
        </>
      ) : kind === 'article' ? (
        <>
          <Skeleton width={145} />
          {heading}
          <Lines count={3} />
          <Skeleton height={224} radius={14} />
          <Lines count={6} />
        </>
      ) : kind === 'extensions' || kind === 'product' ? (
        <>
          {heading}
          <div className="gt-hero">
            <Lines count={3} />
            <Skeleton height="100%" radius={16} />
          </div>
          <Cards count={3} />
        </>
      ) : kind === 'tables' ? (
        <>
          {heading}
          <Skeleton height={54} />
          <div className="gt-panel">
            <Frame kind="list" />
            <Frame kind="list" />
          </div>
        </>
      ) : kind === 'clipboard' ? (
        <>
          <Skeleton width={175} />
          <div className="gt-tool-header">
            <Skeleton width={40} height={40} radius={10} />
            {heading}
            <Skeleton width="39%" />
          </div>
          <Skeleton height={48} radius={12} />
          <div className="gt-panel">
            <Skeleton height={36} width={172} />
            <Skeleton height={162} radius={9} />
            <Lines count={2} />
            <Skeleton height={44} radius={9} />
          </div>
        </>
      ) : kind === 'journal' ? (
        <>
          {heading}
          <Skeleton height={260} radius={16} />
          <Cards />
        </>
      ) : (
        <>
          {heading}
          <Skeleton height={48} radius={12} />
          <Cards count={3} />
          <Frame kind="list" />
        </>
      )}
    </div>
  );
}
export function PublicStart({ path }: { path: string }) {
  const kind = routeKind(path);
  return (
    <div
      className={
        'gt-boot ' +
        (kind === 'browse' || kind === 'home' ? 'gt-with-rail' : '')
      }
      aria-hidden="true"
    >
      {(kind === 'browse' || kind === 'home') && (
        <aside>
          <Brand />
          <Frame kind="list" />
          <Lines count={6} />
        </aside>
      )}
      <div className="gt-stage">
        <div className="gt-head">
          <Brand />
          <Skeleton width="28%" height={34} radius={10} />
        </div>
        <Frame kind={kind} />
      </div>
    </div>
  );
}
export function Brand() {
  return (
    <span className="gt-brand">
      <img width="30" height="30" src="/favicon.png" alt="" />
      Tool<span>so.me</span>
    </span>
  );
}
export function MissingContent() {
  return (
    <section className="gt-missing">
      <svg
        aria-hidden="true"
        viewBox="0 0 240 112"
        width="240"
        height="112"
        fill="none"
      >
        <path
          d="M45 9 14 65h56M54 40v59M201 9l-31 56h56M210 40v59"
          stroke="currentColor"
          strokeWidth="15"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <g transform="rotate(-12 119 56)">
          <rect
            x="86"
            y="14"
            width="66"
            height="84"
            rx="23"
            fill="currentColor"
            opacity=".1"
          />
          <circle
            cx="116"
            cy="50"
            r="19"
            stroke="currentColor"
            strokeWidth="7"
          />
          <path
            d="m130 65 10 12"
            stroke="currentColor"
            strokeWidth="7"
            strokeLinecap="round"
          />
        </g>
      </svg>
      <h1>Page not found</h1>
      <p>The link may have changed. Find a tool or head back home.</p>
      <a className="gt-primary" href="/">
        Back to Home
      </a>
      <nav aria-label="Popular destinations">
        <a href="/online-clipboard">Online Clipboard</a>
        <a href="/extensions">Extensions</a>
        <a href="/guides">Guides</a>
      </nav>
    </section>
  );
}
