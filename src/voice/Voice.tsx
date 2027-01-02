import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Box, Skeleton, useTheme } from '@mui/material';
import { takeVoiceFile } from '../components/input/UploadPanel';
import { ErrorFallback } from '../components/experience/Feedback';

type Controller = {
  load(file: File): void;
  dispose(): void;
};
type VoiceModule = {
  mountVoice(root: HTMLElement, mode: string): Controller;
};

// Only the recorder controls are shared with offline mode. ToolLayout owns
// navigation, the page heading, metadata and the complete guide on the site.
export default function Voice() {
  const { pathname, state } = useLocation();
  const mode = pathname.split('/').filter(Boolean).at(-1) || 'voice';
  const root = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'failed'>(
    'loading'
  );
  const [attempt, setAttempt] = useState(0);
  const theme = useTheme();
  const transfer = state?.transfer;
  useEffect(() => {
    const element = root.current!;
    let cancelled = false;
    let controller: Controller | undefined;
    const script = '/voice/studio.js' + (attempt ? '?retry=' + attempt : '');
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = '/voice/studio.css';
    const styles = new Promise<void>((resolve, reject) => {
      link.onload = () => resolve();
      link.onerror = reject;
      document.head.append(link);
    });
    Promise.all([
      import(/* @vite-ignore */ script) as Promise<VoiceModule>,
      styles
    ])
      .then(([module]) => {
        if (cancelled) return;
        controller = module.mountVoice(element, mode);
        const file = takeVoiceFile(pathname, transfer);
        if (file) controller.load(file);
        setStatus('ready');
      })
      .catch((error) => {
        if (cancelled) return;
        console.error('Voice controls unavailable', error);
        setStatus('failed');
      });
    return () => {
      cancelled = true;
      controller?.dispose();
      element.replaceChildren();
      link.remove();
    };
  }, [pathname, mode, transfer, attempt]);
  return (
    <>
      {status === 'loading' && (
        <Box
          aria-busy="true"
          aria-label="Loading controls"
          sx={{
            display: 'grid',
            gridTemplateColumns:
              mode === 'voice' ? { xs: '1fr', md: '18% 1fr 22%' } : '1fr',
            gap: 1
          }}
        >
          {(mode === 'voice' ? [0, 1, 2] : [1]).map((i) => (
            <Skeleton
              key={i}
              variant="rounded"
              sx={{
                display: i === 1 ? 'block' : { xs: 'none', md: 'block' },
                height:
                  mode === 'voice'
                    ? {
                        xs: 600,
                        md: 'clamp(612px, min(calc(43vw + 105px), calc(100svh - 129px)), 811px)'
                      }
                    : 375,
                borderRadius: '16px'
              }}
            />
          ))}
        </Box>
      )}
      {status === 'failed' && (
        <ErrorFallback
          retry={() => {
            setStatus('loading');
            setAttempt((n) => n + 1);
          }}
        />
      )}
      <div
        ref={root}
        hidden={status !== 'ready'}
        className={[
          'voice-ui',
          'website',
          theme.palette.mode,
          mode === 'voice' ? 'workspace' : 'standalone-tool',
          mode === 'indian-transliterator' ? 'converter' : ''
        ].join(' ')}
        data-mode={mode}
      />
    </>
  );
}
