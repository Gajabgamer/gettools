import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTheme } from '@mui/material';
import {
  ArrowForwardRounded,
  DashboardOutlined,
  RadioButtonUncheckedRounded,
  CheckCircleOutlineRounded,
  StickyNote2Outlined,
  TimerOutlined,
  CalendarTodayOutlined
} from '@mui/icons-material';
import './showcase.css';
export function ProductIcon({ board }: { board: boolean }) {
  return (
    <svg
      width="19"
      height="19"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      {board ? (
        <>
          <rect x="3" y="4" width="18" height="16" rx="3" />
          <path d="M6 15c4-13 3 7 8-4q2-4 4-1" />
        </>
      ) : (
        <>
          <rect x="3" y="3" width="7" height="11" rx="2" />
          <rect x="14" y="3" width="7" height="6" rx="2" />
          <rect x="3" y="18" width="7" height="3" rx="1" />
          <rect x="14" y="13" width="7" height="8" rx="2" />
        </>
      )}
    </svg>
  );
}
const products = [
  ['online-clipboard', 'Online Clipboard', 'Transfer between devices'],
  ['online-whiteboard', 'Board', 'Think visually'],
  ['desk', 'Desk', 'Organize your day']
];
export function Mini({ n }: { n: number }) {
  return (
    <svg aria-hidden="true" className="ws-mini" viewBox="0 0 180 94">
      <g
        fill="#fff"
        strokeWidth="2"
        stroke={['#528df0', '#6265c8', '#6963d9'][n]}
        strokeLinejoin="round"
        strokeLinecap="round"
      >
        {n === 0 ? (
          <>
            <rect x="33" y="13" rx="6" width="100" height="63" />
            <path d="M26 72H140V79H26Z" />
            <rect x="118" y="24" width="37" height="60" rx="7" />
            <path d="M132 78h9" />
            <path d="M58 45h42m-9-8 9 8-9 8" strokeWidth="4" />
            <path d="m130 51 5 6 10-12" stroke="#15ab89" strokeWidth="3" />
          </>
        ) : n === 1 ? (
          <>
            <path
              fill="none"
              d="M40 54C82 90 82 5 133 38M45 36C83 0 92 79 126 67"
              strokeDasharray="4 4"
            />
            <g stroke="none">
              <rect
                transform="rotate(-10 51 44)"
                x="24"
                y="19"
                rx="5"
                width="52"
                height="50"
                fill="#ffcf59"
              />
              <rect
                transform="rotate(9 136 42)"
                x="112"
                y="17"
                width="41"
                height="41"
                rx="6"
                fill="#78dbb4"
              />
              <rect
                transform="rotate(3 92 63)"
                x="73"
                y="42"
                width="47"
                height="42"
                rx="6"
                fill="#f9a0b5"
              />
            </g>
            <path
              d="M37 40l24-4m-23 13 15-3m27 22q10-23 28-10"
              stroke="#67424c"
            />
          </>
        ) : (
          <>
            <rect x="27" y="10" width="124" height="74" rx="9" />
            <path d="M56 10v74M37 25h8m-8 9h8m-8 9h8M70 25h28" />
            <rect
              x="68"
              y="36"
              width="42"
              height="35"
              fill="#dcdafa"
              stroke="none"
              rx="4"
            />
            <path d="m81 53 6 6 11-13" strokeWidth="3" />
            <circle cx="134" cy="54" r="20" fill="#ffebb8" stroke="#f3a03b" />
            <path d="M134 42v12l7 5" stroke="#d87e26" />
          </>
        )}
      </g>
    </svg>
  );
}
export const tabs = ['Today', 'Notes', 'Tasks', 'Boards', 'Timer'];
export function DeskPreview() {
  const [tab, set] = useState(0),
    [done, check] = useState([true, false, false]);
  return (
    <div className="ws-desk">
      <nav aria-label="Preview Desk">
        {tabs.map((v, i) => {
          const Icon = [
            CalendarTodayOutlined,
            StickyNote2Outlined,
            CheckCircleOutlineRounded,
            DashboardOutlined,
            TimerOutlined
          ][i];
          return (
            <button key={v} aria-pressed={tab === i} onClick={() => set(i)}>
              <Icon />
              {v}
            </button>
          );
        })}
      </nav>
      <div>
        <strong>
          {
            [
              'My day',
              'Recent notes',
              'This week',
              'My boards',
              'Focus session'
            ][tab]
          }
        </strong>
        {tab === 4 ? (
          <div className="ws-clock">25:00</div>
        ) : tab === 1 || tab === 3 ? (
          <div className="ws-papers">
            {(tab === 1
              ? ['Field notes', 'Ideas for Friday']
              : ['Trip planner', 'Design sprint']
            ).map((v, i) => (
              <div key={v}>
                {tab === 3 ? <Mini n={1} /> : <StickyNote2Outlined />}
                {v}
              </div>
            ))}
          </div>
        ) : (
          <>
            {[
              'Review field notes',
              'Sketch the new route',
              'Send the itinerary'
            ].map((v, i) => (
              <button
                key={v}
                aria-pressed={done[i]}
                onClick={() => check(done.map((d, j) => (j === i ? !d : d)))}
              >
                {done[i] ? <CheckCircleOutlineRounded /> : <RadioButtonUncheckedRounded />}
                {v}
              </button>
            ))}
            {tab === 0 && (
              <button onClick={() => set(4)}>
                <TimerOutlined />
                Focus for 25 min
              </button>
            )}
          </>
        )}
        <a href={'/desk/app#' + tabs[tab].toLowerCase()}>
          Open {tabs[tab]}
          <ArrowForwardRounded />
        </a>
      </div>
    </div>
  );
}
export function WorkspaceFeatures() {
  const [desk, show] = useState(false),
    dark = useTheme().palette.mode === 'dark';
  return (
    <div className="ws" data-night={dark}>
      <div className="ws-features">
        {products.map(([path, title, caption], i) => (
          <article key={path}>
            <Link to={'/' + path}>
              <Mini n={i} />
              <strong>
                {title}
                <ArrowForwardRounded />
              </strong>
              <span>{caption}</span>
            </Link>
          </article>
        ))}
      </div>
      <section className="ws-strip">
        <div>
          <div className="ws-switch">
            {[false, true].map((v) => (
              <button
                key={String(v)}
                aria-pressed={desk === v}
                onClick={() => show(v)}
              >
                <ProductIcon board={!v} />
                {v ? 'Desk' : 'Board'}
              </button>
            ))}
          </div>
          <h2>
            {desk ? 'A place to start your day' : 'From a rough idea to a plan'}
          </h2>
          <p>
            {desk
              ? 'Pick your next task, find a note or start a focus session.'
              : 'Draw a connection, move a sticky note or start with a template.'}
          </p>
          <Link to={desk ? '/desk' : '/online-whiteboard'}>
            Explore {desk ? 'Desk' : 'Board'} <ArrowForwardRounded />
          </Link>
        </div>
        {desk ? (
          <DeskPreview />
        ) : (
          <div className="ws-sample">
            <span>Collect ideas</span>
            <span>Plan the trip</span>
            <span>Share route</span>
            <svg viewBox="0 0 420 180" preserveAspectRatio="none">
              <path
                d="M99 46Q195 0 213 108T339 73M321 83L339 73L343 92"
                fill="none"
                stroke="#656ade"
                strokeWidth="3"
              />
            </svg>
          </div>
        )}
      </section>
      <div className="ws-more">
        <Link to="/extensions">Browser extensions</Link>
        <Link to="/tables">Tables</Link>
        <Link to="/blog">Blog</Link>
      </div>
    </div>
  );
}
