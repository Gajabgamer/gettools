import React, { useEffect, useState, useRef } from 'react';
import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle
} from '@mui/material';
import { mountSurface, mediaKind, Medium } from './noteCanvas';
import { localMedia } from './noteFiles';
import { web } from './noteLinks';
import type { Rect } from './NoteWorkspace';
export const mediaOwner = (account: string) => 'canvas-' + account;
export async function mediaSize(file: File) {
  if (mediaKind(file.type) === 'image') {
    const img = await createImageBitmap(file);
    const ratio = Math.min(1, 480 / img.width, 360 / img.height);
    const size = {
      w: Math.max(64, img.width * ratio),
      h: Math.max(36, img.height * ratio)
    };
    img.close();
    return size;
  }
  return { w: 340, h: file.type.startsWith('audio') ? 104 : 270 };
}
export function BoardMedia({
  account,
  id,
  r
}: {
  account: string;
  id: string;
  r: Rect;
}) {
  const root = useRef<HTMLDivElement>(null),
    [url, set] = useState('');
  const [missing, fail] = useState(false);
  useEffect(() => {
    let live = true,
      dispose = () => {};
    const link = web(r.label || '');
    function show(list: Medium[]) {
      if (!live) return;
      const f = list[0];
      if (f?.blob && mediaKind(f.type) === 'image') {
        const src = URL.createObjectURL(f.blob);
        set(src);
        dispose = () => URL.revokeObjectURL(src);
      } else if (link || f?.blob) {
        const surface = mountSurface(
          root.current!,
          null,
          'board:' + account + ':' + id,
          true
        );
        surface.set(list, link?.href || '', {});
        dispose = () => surface.dispose();
      } else fail(true);
    }
    if (link) show([]);
    else
      void localMedia(mediaOwner(account), id)
        .then(show)
        .catch(() => fail(true));
    return () => {
      live = false;
      dispose();
    };
  }, [account, id, r.label]);
  const [l, t, right, b] = r.crop || [0, 0, 0, 0];
  return (
    <div className="dj-asset" ref={root}>
      {url ? (
        <img
          draggable={false}
          alt={r.label}
          src={url}
          style={{
            width: 100 / (1 - l - right) + '%',
            height: 100 / (1 - t - b) + '%',
            left: (-100 * l) / (1 - l - right) + '%',
            top: (-100 * t) / (1 - t - b) + '%'
          }}
        />
      ) : missing ? (
        <div>
          <b>{r.label}</b>
          <p>File on another device</p>
        </div>
      ) : null}
    </div>
  );
}
export function ImageTools({
  src,
  initial,
  close,
  apply
}: {
  src: string;
  initial?: number[];
  close: () => void;
  apply: (crop: number[]) => void;
}) {
  const [crop, set] = useState(initial || [0, 0, 0, 0]);
  return (
    <Dialog open onClose={close} maxWidth="sm" fullWidth>
      <DialogTitle>Crop image</DialogTitle>
      <DialogContent>
        <div className="dj-crop">
          <img
            src={src}
            alt="Crop preview"
            style={{
              clipPath:
                'inset(' +
                [crop[1], crop[2], crop[3], crop[0]]
                  .map((v) => v * 100 + '%')
                  .join(' ') +
                ')'
            }}
          />
        </div>
        {['Left', 'Top', 'Right', 'Bottom'].map((s, i) => (
          <label className="dj-slider" key={s}>
            {s}
            <input
              type="range"
              value={Math.round(crop[i] * 100)}
              min={0}
              max={Math.floor(97 - crop[(i + 2) % 4] * 100)}
              onChange={(e) =>
                set(
                  crop.map((v, j) =>
                    j === i ? Number(e.target.value) / 100 : v
                  )
                )
              }
            />
          </label>
        ))}
      </DialogContent>
      <DialogActions>
        <Button onClick={() => set([0, 0, 0, 0])}>Reset</Button>
        <Button onClick={close}>Cancel</Button>
        <Button variant="contained" onClick={() => apply(crop)}>
          Apply
        </Button>
      </DialogActions>
    </Dialog>
  );
}
