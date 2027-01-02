import { useTheme } from '@mui/material';
import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
export function Studio({
  mode = 'voice',
  file,
  insert,
  onText
}: {
  mode?: string;
  file?: Blob;
  insert?: string;
  onText?: (value: string) => void;
}) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [height, setHeight] = useState(
    mode === 'indian-transliterator'
      ? 390
      : window.innerWidth > 840
        ? Math.min(821, Math.max(622, window.innerWidth * 0.43 + 115))
        : 580
  );
  // Voice awaits the model manifest before installing its message listener.
  // The iframe load event can fire before that listener is ready.
  const [ready, setReady] = useState(false);
  const dark = useTheme().palette.mode === 'dark';
  const [initialDark] = useState(dark);
  useLayoutEffect(() => {
    function receive(e: MessageEvent) {
      if (
        e.source !== frame.current?.contentWindow ||
        e.origin !== location.origin
      )
        return;
      if (e.data?.voice === 'height' && Number.isFinite(e.data.height))
        setHeight(Math.max(120, Math.min(3200, e.data.height)));
      if (e.data?.voice === 'ready') setReady(true);
      if (e.data?.voice === 'text' && typeof e.data.text === 'string')
        onText?.(e.data.text);
    }
    window.addEventListener('message', receive);
    return () => window.removeEventListener('message', receive);
  }, [onText]);
  useEffect(() => {
    if (!ready) return;
    const send = (data: object) =>
      frame.current?.contentWindow?.postMessage(data, location.origin);
    if (file) send({ voice: 'load', file });
    if (insert) send({ voice: 'insert', label: insert });
  }, [ready, file, insert]);
  useEffect(() => {
    if (ready)
      frame.current?.contentWindow?.postMessage(
        { voice: 'theme', dark },
        location.origin
      );
  }, [dark, ready]);
  return (
    <iframe
      ref={frame}
      title="Voice workspace"
      src={
        '/voice/studio.html?mode=' +
        encodeURIComponent(mode) +
        '&dark=' +
        Number(initialDark)
      }
      allow="microphone 'self'; clipboard-write 'self'"
      style={{ width: '100%', display: 'block', height, border: 0 }}
    />
  );
}
