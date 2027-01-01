import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowBackIosNewRounded,
  ArrowForwardIosRounded,
  ExtensionRounded,
  ArrowForwardRounded
} from '@mui/icons-material';
import { useMediaQuery, useTheme } from '@mui/material';
import { LIVE_EXTENSIONS } from '../../data/extensions';
import './featured.css';
import { usePromotion } from 'lib/extensionDiscovery';

import { toolbarIcon } from 'lib/toolbarIcon';
export { toolbarIcon };
// Keep editorial order independent of release order.
const lineup = [
  {
    slug: 'sticky-notes',
    name: 'Sticky Notes',
    title: 'Leave a note right on the page.',
    description: 'Pin a reminder to a button, an image or a whole website.',
    path: '/extensions/sticky-notes'
  },
  {
    slug: 'online-clipboard',
    name: 'Relay · Online Clipboard',
    title: 'From laptop to phone in seconds.',
    description: 'Send a file, link or snippet with a six-digit PIN.'
  },
  {
    slug: 'tables',
    name: 'Tables',
    title: 'Turn a web table into a spreadsheet.',
    description: 'Capture the rows you need, clean them up and export to Excel.'
  },
  {
    slug: 'to-do',
    name: 'To-Do',
    title: 'Focus on one step at a time.',
    description:
      'Split a task into subtasks and run a timer right from your toolbar.',
    path: '/extensions/to-do'
  },
  {
    slug: 'timer',
    name: 'Timer',
    title: 'Make time for a break.',
    description:
      'Start a Pomodoro, a countdown or a stopwatch. Pick a tone for the finish.',
    path: '/extensions/timer'
  }
];

const dock = LIVE_EXTENSIONS.filter((item) => item.group !== 'desk');
const hub = lineup
  .filter((item) => LIVE_EXTENSIONS.some((ext) => ext.slug === item.slug))
  .map((item) => ({
    ...item,
    href: item.path ?? '/extensions?ext=' + item.slug
  }))
  .concat({
    slug: 'catalog',
    name: 'Browser Extensions',
    title: 'More tools for your toolbar.',
    description:
      'Capture screenshots, organize tabs or clean up text. Pick an icon to explore a tool.',
    href: '#extension-catalog'
  });

const homeSlides = [
  {
    slug: 'online-clipboard',
    name: 'Relay · Online Clipboard',
    title: 'Snap it here. Pick it up anywhere.',
    description:
      'Crop a screenshot and send it straight to a paired phone.',
    href: '/extensions/online-clipboard'
  },
  {
    slug: 'sticky-notes',
    name: 'Sticky Notes',
    title: 'Leave a thought on any webpage.',
    description: 'Pin a reminder to a page and find it there when you return.',
    href: '/extensions/sticky-notes'
  },
  {
    slug: 'board',
    name: 'Board',
    title: 'Give your ideas room.',
    description:
      'Sketch a route, group sticky notes and connect the pieces on one canvas.',
    href: '/online-whiteboard'
  },
  {
    slug: 'to-do',
    name: 'To-Do & Timer',
    title: 'Plan your day. Find your focus.',
    description:
      'Break a task into steps and start a focus session from your toolbar.',
    href: '/extensions/desk'
  },
  {
    slug: 'catalog',
    name: 'Browser extensions',
    title: LIVE_EXTENSIONS.length + ' upgrades for your browser.',
    description:
      'Capture a page, resize a photo or tidy up copied text in a few clicks.',
    href: '/extensions'
  }
];
export function FeaturedCarousel({
  dialogOpen = false,
  home = false
}: {
  dialogOpen?: boolean;
  home?: boolean;
}) {
  const featured = home ? homeSlides : hub;
  const placement = home ? 'home' : 'hub';

  const dark = useTheme().palette.mode === 'dark';
  const reduced = useMediaQuery('(prefers-reduced-motion: reduce)');
  const root = useRef<HTMLElement>(null);
  const point = useRef<{ x: number; y: number } | null>(null);
  const swiped = useRef(false);
  const links = useRef<(HTMLAnchorElement | null)[]>([]);
  const [activity, setActivity] = useState({
    visible: false,
    hover: false,
    focus: false,
    touch: false,
    paused: false
  });
  const [{ index, previous, direction }, setSlide] = useState({
    index: 0,
    previous: -1,
    direction: 1
  });
  const [announcement, announce] = useState('');
  const count = featured.length;
  const current = featured[index].slug;
  const promo = usePromotion(current, placement, root, !dialogOpen);
  const stopped =
    reduced ||
    dialogOpen ||
    !activity.visible ||
    activity.hover ||
    activity.focus ||
    activity.touch ||
    activity.paused;
  const update = useCallback(
    (patch: Partial<typeof activity>) =>
      setActivity((prev) => ({ ...prev, ...patch })),
    []
  );

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    let onScreen = true;
    const sync = () => update({ visible: onScreen && !document.hidden });
    const observer = new IntersectionObserver(([entry]) => {
      onScreen = entry.isIntersecting;
      sync();
    });
    observer.observe(el);
    document.addEventListener('visibilitychange', sync);
    // Avoid an inertial horizontal fling consuming the next tap on touchscreens.
    const move = (e: TouchEvent) => {
      const start = point.current;
      if (!start || e.touches.length !== 1 || !e.cancelable) return;
      const dx = Math.abs(e.touches[0].clientX - start.x);
      const dy = Math.abs(e.touches[0].clientY - start.y);
      if (dx > 10 && dx > dy * 1.4) e.preventDefault();
    };
    el.addEventListener('touchmove', move, { passive: false });
    return () => {
      observer.disconnect();
      document.removeEventListener('visibilitychange', sync);
      el.removeEventListener('touchmove', move);
    };
  }, [update]);

  function advance(step: number, manual = true) {
    if (count < 2) return;
    const next = (index + step + count) % count;
    const moveFocus = manual && document.activeElement?.closest('.ext-stage');
    setSlide({ index: next, previous: index, direction: step });
    if (manual)
      announce(featured[next].name + ', ' + (next + 1) + ' of ' + count);
    if (moveFocus)
      requestAnimationFrame(
        () => links.current[next]?.focus({ preventScroll: true })
      );
  }

  function endTouch(e: React.TouchEvent) {
    const start = point.current;
    point.current = null;
    update({ touch: false });
    if (!start) return;
    const dx = e.changedTouches[0].clientX - start.x;
    const dy = e.changedTouches[0].clientY - start.y;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.4) {
      swiped.current = true;
      advance(dx < 0 ? 1 : -1);
    }
  }

  if (!count) return null;
  return (
    <section
      className="ext-feature"
      data-home={home}
      ref={root}
      data-dark={dark}
      data-paused={stopped}
      data-direction={direction}
      aria-roledescription="carousel"
      aria-label={
        home ? 'Featured tools and extensions' : 'Featured extensions'
      }
      onPointerEnter={(e) => {
        if (e.pointerType === 'mouse') update({ hover: true });
      }}
      onPointerLeave={(e) => {
        if (e.pointerType === 'mouse') update({ hover: false });
      }}
      onFocus={(e) => update({ focus: e.target.matches(':focus-visible') })}
      onBlur={() => update({ focus: false })}
      onKeyDown={(e) => {
        if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
          e.preventDefault();
          advance(e.key === 'ArrowLeft' ? -1 : 1);
        }
      }}
    >
      {count > 1 && !reduced && (
        <button
          type="button"
          className="ext-rotation"
          onClick={() => update({ paused: !activity.paused, focus: false })}
        >
          {activity.paused
            ? 'Resume automatic slides'
            : 'Pause automatic slides'}
        </button>
      )}
      <div
        className="ext-stage"
        onPointerDown={() => {
          swiped.current = false;
        }}
        onTouchStart={(e) => {
          point.current =
            e.touches.length === 1
              ? { x: e.touches[0].clientX, y: e.touches[0].clientY }
              : null;
          update({ touch: true });
        }}
        onTouchCancel={() => {
          point.current = null;
          update({ touch: false });
        }}
        onTouchEnd={endTouch}
        onClickCapture={(e) => {
          if (swiped.current && e.detail > 0) e.preventDefault();
          else if ((e.target as Element).closest('a')) promo(e);
        }}
      >
        {featured.map((item, i) => (
          <div
            key={item.slug}
            className="ext-slide"
            data-product={item.slug}
            data-phase={
              i === index
                ? previous === -1
                  ? 'initial'
                  : 'in'
                : i === previous
                  ? 'out'
                  : 'hidden'
            }
            aria-hidden={i !== index}
          >
            {item.slug === 'catalog' ? (
              <>
                <a
                  className="ext-story"
                  href={item.href}
                  data-product={item.slug}
                  ref={(el) => {
                    links.current[i] = el;
                  }}
                  tabIndex={i === index ? 0 : -1}
                  aria-hidden={i !== index}
                  draggable={false}
                >
                  <span className="ext-name">
                    <ExtensionRounded />
                    {item.name}
                  </span>
                  <h2>{item.title}</h2>
                  <p>{item.description}</p>
                  <strong>
                    Browse all {LIVE_EXTENSIONS.length} extensions{' '}
                    <ArrowForwardRounded />
                  </strong>
                </a>
                <div className="ext-dock">
                  {dock.map((ext) => (
                    <Link
                      key={ext.slug}
                      to={
                        home
                          ? '/extensions/' + ext.slug
                          : '/extensions?ext=' + ext.slug
                      }
                      state={{ placement }}
                      tabIndex={i === index ? 0 : -1}
                      draggable={false}
                      title={ext.name}
                      aria-label={'Explore ' + ext.name}
                    >
                      <img
                        alt=""
                        width="60"
                        height="60"
                        draggable={false}
                        src={toolbarIcon(ext.slug)}
                      />
                    </Link>
                  ))}
                </div>
              </>
            ) : (
              <>
                <Link
                  className="ext-story"
                  to={item.href}
                  state={{ placement }}
                  ref={(el) => {
                    links.current[i] = el;
                  }}
                  tabIndex={i === index ? 0 : -1}
                  aria-hidden={i !== index}
                  data-product={item.slug}
                  aria-label={'Explore ' + item.name}
                  draggable={false}
                >
                  <span className="ext-name">
                    <img
                      width="32"
                      height="32"
                      alt=""
                      src={
                        item.slug === 'board'
                          ? '/images/desk/app.svg'
                          : toolbarIcon(item.slug)
                      }
                    />
                    {item.name}
                  </span>
                  <h2>{item.title}</h2>
                  <p>{item.description}</p>
                  <strong>
                    {home && item.slug === 'online-clipboard'
                      ? 'Get the extension'
                      : 'Explore ' + item.name}{' '}
                    <ArrowForwardRounded />
                  </strong>
                </Link>
                <img
                  className="ext-scene"
                  data-popup={home && item.slug === 'online-clipboard'}
                  width="470"
                  height="300"
                  draggable={false}
                  alt=""
                  src={
                    item.slug === 'board'
                      ? '/images/desk/online-whiteboard.png'
                      : home && item.slug === 'online-clipboard'
                        ? '/images/extensions/featured/clipboard-popup.png'
                        : '/images/extensions/featured/' + item.slug + '.svg'
                  }
                />
              </>
            )}
          </div>
        ))}
      </div>
      {count > 1 && (
        <>
          <button
            className="ext-prev"
            type="button"
            aria-label={home ? 'Previous slide' : 'Previous extension'}
            onClick={() => advance(-1)}
          >
            <ArrowBackIosNewRounded />
          </button>
          <button
            className="ext-next"
            type="button"
            aria-label={home ? 'Next slide' : 'Next extension'}
            onClick={() => advance(1)}
          >
            <ArrowForwardIosRounded />
          </button>
          <div className="ext-timing" aria-hidden="true">
            {featured.map((item, i) => (
              <span key={item.slug}>
                {index === i && <i onAnimationEnd={() => advance(1, false)} />}
              </span>
            ))}
          </div>
          <span className="ext-live" role="status">
            {announcement}
          </span>
        </>
      )}
    </section>
  );
}
