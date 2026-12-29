import React from 'react';
import { noteTones } from './noteTools';
export const paths = {
  rectangle: 'M1 1H99V99H1Z',
  rounded: 'M13 1H87Q99 1 99 16V84Q99 99 87 99H13Q1 99 1 84V16Q1 1 13 1Z',
  ellipse: 'M50 1A49 49 0 1 1 49.99 1Z',
  diamond: 'M50 1L99 50 50 99 1 50Z',
  triangle: 'M50 1L99 99H1Z',
  star: 'M50 1L63 34 98 37 71 60 80 98 50 77 20 98 29 60 2 37 37 34Z',
  hexagon: 'M25 1H75L99 50 75 99H25L1 50Z',
  arrow: 'M1 30H60V2L99 50 60 98V70H1Z',
  bubble:
    'M12 1H88Q99 1 99 13V65Q99 78 88 78H41L18 99 21 78H12Q1 78 1 65V13Q1 1 12 1Z',
  cylinder:
    'M1 16C1 -4 99 -4 99 16V84C99 104 1 104 1 84Z M1 16C1 36 99 36 99 16',
  frame: 'M1 1H99V99H1Z'
};
export type Drawing = keyof typeof paths;
export type Graphic = {
  kind?: string;
  tone?: number;
  stroke?: number;
  weight?: number;
  hollow?: boolean;
};
export function paints(r: Graphic) {
  const c = noteTones[r.tone ?? 1] || noteTones[0],
    edge = noteTones[r.stroke ?? r.tone ?? 1] || c;
  return {
    paper: c.paper,
    ink: c.ink,
    stroke: edge.band,
    width: r.weight ?? 2
  };
}
export function Geometry({ r, icon = false }: { r: Graphic; icon?: boolean }) {
  if (!r.kind || !Object.hasOwn(paths, r.kind)) return null;
  const p = paints(r);
  return (
    <svg
      className={icon ? 'bg-icon' : 'bg-vector'}
      viewBox="0 0 100 100"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <path
        d={paths[r.kind as Drawing]}
        fill={icon || r.hollow ? 'none' : p.paper}
        fillOpacity={r.kind === 'frame' ? 0.36 : 1}
        stroke={icon ? 'currentColor' : p.stroke}
        strokeDasharray={r.kind === 'frame' ? '7 5' : undefined}
        strokeWidth={icon ? 1.7 : p.width}
        vectorEffect="non-scaling-stroke"
        strokeLinejoin="round"
      />
    </svg>
  );
}
