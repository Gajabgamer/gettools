import React, { useEffect, useState, useRef } from 'react';
import { Helmet } from 'react-helmet';
import { get } from 'idb-keyval';
import { useTheme, Button } from '@mui/material';
import {
  ArrowForwardRounded,
  DrawOutlined,
  OpenWithRounded,
  RestartAltRounded,
  AddRounded,
  RemoveRounded
} from '@mui/icons-material';
import { Link } from 'react-router-dom';
import { DeskPreview, ProductIcon } from './Showcase';
import InstallDesk from '../extensions/mobile/InstallDesk';
import ExtensionOffer from '@components/ExtensionOffer';
import ShareButton from '@components/ShareButton';
import { spots, templates } from '../extensions/boardTemplates';
import products from './products.json';
import { SITE_URL } from 'config/siteConfig';

function Backup() {
  const [data, set] = useState<unknown>();
  useEffect(() => {
    void get('toolso.desk.1')
      .then(set)
      .catch(() => {});
  }, []);
  if (!data) return null;
  return (
    <Button
      onClick={() => {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(
          new Blob([JSON.stringify(data)], { type: 'application/json' })
        );
        a.download = 'Desk-backup.json';
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 5000);
      }}
    >
      Download previous Desk data
    </Button>
  );
}
const start = [
  [32, 48],
  [266, 158],
  [523, 57]
];
function Canvas() {
  const [xy, move] = useState(start),
    [lines, set] = useState<string[]>([]),
    [pen, draw] = useState(false),
    [zoom, scale] = useState(1),
    [pan, go] = useState([0, 0]);
  const drag = useRef<number | null>(null),
    last = useRef([0, 0]);
  function point(e: React.PointerEvent<SVGSVGElement>) {
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(
      e.currentTarget.getScreenCTM()!.inverse()
    );
    return [(p.x - pan[0]) / zoom, (p.y - pan[1]) / zoom];
  }
  function change(z: number) {
    z = Math.max(0.6, Math.min(z, 2));
    go([360 - ((360 - pan[0]) * z) / zoom, 165 - ((165 - pan[1]) * z) / zoom]);
    scale(z);
  }
  return (
    <div className="ws-canvas">
      <div className="ws-switch">
        {[
          OpenWithRounded,
          DrawOutlined,
          RemoveRounded,
          AddRounded,
          RestartAltRounded
        ].map((Icon, i) => {
          const name = ['Move', 'Draw', 'Zoom out', 'Zoom in', 'Reset preview'][
            i
          ];
          return (
            <button
              key={i}
              aria-pressed={i < 2 ? Number(pen) === i : undefined}
              title={name}
              aria-label={name}
              onClick={() => {
                if (i < 2) draw(i === 1);
                else if (i < 4) change(zoom + (i === 2 ? -0.2 : 0.2));
                else {
                  move(start);
                  go([0, 0]);
                  scale(1);
                  set([]);
                  draw(false);
                }
              }}
            >
              <Icon />
            </button>
          );
        })}
      </div>
      <svg
        viewBox="0 0 720 330"
        aria-label="Interactive sample whiteboard"
        style={{ cursor: pen ? 'crosshair' : 'grab' }}
        onPointerDown={(e) => {
          if (drag.current !== null) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          last.current = point(e);
          drag.current = pen
            ? -2
            : Number(
                (e.target as Element)
                  .closest('[data-note]')
                  ?.getAttribute('data-note') ?? -1
              );
          if (pen) set((v) => [...v.slice(-48), 'M' + last.current.join(' ')]);
        }}
        onPointerMove={(e) => {
          if (
            drag.current === null ||
            !e.currentTarget.hasPointerCapture(e.pointerId)
          )
            return;
          const p = point(e),
            [dx, dy] = p.map((v, i) => v - last.current[i]),
            n = drag.current;
          if (n === -2)
            set((v) => [
              ...v.slice(0, -1),
              v[v.length - 1] + 'L' + p.join(' ')
            ]);
          else if (n === -1) {
            go([pan[0] + dx * zoom, pan[1] + dy * zoom]);
            return;
          } else move(xy.map((a, i) => (n === i ? [a[0] + dx, a[1] + dy] : a)));
          last.current = p;
        }}
        onLostPointerCapture={() => (drag.current = null)}
      >
        <g transform={'translate(' + pan.join(' ') + ') scale(' + zoom + ')'}>
          <rect
            x="14"
            y="28"
            width="690"
            height="292"
            rx="12"
            fill="none"
            stroke="#a2abd0"
            strokeDasharray="5 5"
          />
          {xy.slice(1).map(([x, y], i) => (
            <path
              key={i}
              d={
                'M' +
                (xy[i][0] + 86) +
                ' ' +
                (xy[i][1] + 64) +
                ' Q' +
                (x - 46) +
                ' ' +
                (i ? 300 : 6) +
                ' ' +
                (x + 86) +
                ' ' +
                (y + 64)
              }
              stroke="#696be8"
              strokeWidth="3"
              fill="none"
            />
          ))}
          {xy.map(([x, y], i) => (
            <g
              key={i}
              data-note={i}
              transform={
                'translate(' +
                x +
                ' ' +
                y +
                ') rotate(' +
                [-4, 2, 5][i] +
                ' 80 60)'
              }
              fill="#30283e"
            >
              <rect
                width="164"
                height="126"
                rx="9"
                fill={['#ffe394', '#b1edd9', '#ffd2de'][i]}
              />
              <text x="16" y="36" fontSize="19" fontWeight="700">
                {['Explore', 'Map the trail', 'Pack'][i]}
              </text>
              <text x="16" y="72" fontSize="16">
                {['North Ridge', '3 km loop', 'Water + snacks'][i]}
              </text>
              <path d="M16 82H147M16 104H147" stroke="#0002" />
            </g>
          ))}
          <path
            d="M306 96Q365 5 427 90T491 66L483 86M491 66L504 85"
            stroke="#6263d9"
            strokeWidth="4"
            fill="none"
          />
          {lines.map((d, i) => (
            <path
              key={i}
              d={d}
              fill="none"
              stroke="#4853df"
              strokeWidth="4"
              strokeLinecap="round"
            />
          ))}
        </g>
      </svg>
    </div>
  );
}
export default function Workspace({ board = false }: { board?: boolean }) {
  const slug = board ? 'online-whiteboard' : 'desk',
    p = products[slug],
    path = '/' + slug,
    url = SITE_URL + path,
    image = SITE_URL + '/images/desk/' + slug + '.png';
  const dark = useTheme().palette.mode === 'dark';
  return (
    <div className="ws ws-page" data-night={dark}>
      <Helmet>
        <title>{p.title}</title>
        <meta name="description" content={p.description} />
        <link rel="canonical" href={url} />
        <meta property="og:title" content={p.title} />
        <meta property="og:description" content={p.description} />
        <meta property="og:image" content={image} />
        <meta property="og:url" content={url} />
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:image" content={image} />
        <script type="application/ld+json">
          {JSON.stringify({
            '@context': 'https://schema.org',
            '@graph': [
              {
                '@type': 'WebApplication',
                name: 'Toolso.me ' + p.name,
                description: p.description,
                url,
                image,
                operatingSystem: 'Any',
                applicationCategory: 'ProductivityApplication'
              }
            ]
          })}
        </script>
      </Helmet>
      <section className="ws-hero">
        <div>
          <span className="ws-name">
            <ProductIcon board={board} />
            {p.name}
          </span>
          <h1>{p.heading}</h1>
          <p>{p.description}</p>
          <div className="ws-actions">
            <Button
              variant="contained"
              href={board ? '/board' : '/desk/app#today'}
              endIcon={<ArrowForwardRounded />}
            >
              Open {p.name}
            </Button>
            {!board && <InstallDesk />}
            <ShareButton
              variant="icon"
              title={'Toolso.me ' + p.name}
              path={path}
              message={p.description}
            />
          </div>
          <div className="workspace-addons">
            {board ? (
              <ExtensionOffer slug="sticky-notes" />
            ) : (
              <>
                <ExtensionOffer slug="to-do" />
                <ExtensionOffer slug="timer" />
              </>
            )}
          </div>
          {!board && <Backup />}
        </div>
        <div className="ws-stage">{board ? <Canvas /> : <DeskPreview />}</div>
      </section>
      {board ? (
        <>
          <h2>Start with a template</h2>
          <div className="ws-presets">
            {templates.map(([slug, title, ...notes]) => (
              <a href={'/board#device&template=' + slug} key={slug}>
                <svg viewBox="-80 -45 1050 580">
                  {notes
                    .filter((_, i) => i % 2 === 0)
                    .map((t, j) => {
                      const [x, y] = spots(slug, j);
                      return (
                        <g key={j} transform={'translate(' + x + ' ' + y + ')'}>
                          <rect
                            rx="18"
                            width="252"
                            height="195"
                            fill={
                              [
                                '#ffe295',
                                '#9fe7cb',
                                '#abbfff',
                                '#ffbbcf',
                                '#c6acf3',
                                '#ffd2ac'
                              ][j]
                            }
                          />
                          <text
                            x="20"
                            y="54"
                            fontSize="31"
                            fill="#363344"
                            fontWeight="650"
                          >
                            {t}
                          </text>
                          <path
                            d="M20 94h200M20 126h156"
                            stroke="#2222"
                            strokeWidth="9"
                          />
                        </g>
                      );
                    })}
                </svg>
                <strong>{title}</strong>
                <span>
                  Use template <ArrowForwardRounded />
                </span>
              </a>
            ))}
          </div>
        </>
      ) : (
        <>
          <h2>Jump into your workspace</h2>
          <div className="ws-links">
            {['Notes', 'Tasks', 'Boards', 'Timer'].map((t) => (
              <a key={t} href={'/desk/app#' + t.toLowerCase()}>
                {t}
                <ArrowForwardRounded />
              </a>
            ))}
          </div>
        </>
      )}
      <h2>Common questions</h2>
      {p.faq.map(([q, a]) => (
        <details key={q}>
          <summary>{q}</summary>
          <p>{a}</p>
        </details>
      ))}
      <div className="ws-more">
        <Link to={board ? '/desk' : '/online-whiteboard'}>
          {board ? 'Explore Desk' : 'Explore Board'}
        </Link>
        <Link to="/extensions/desk">Desk extensions</Link>
        <Link to="/online-clipboard">Online Clipboard</Link>
      </div>
    </div>
  );
}
