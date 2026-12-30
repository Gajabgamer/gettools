import { withActivity } from '../../../components/experience/activity';
import React, { useEffect, useState } from 'react';
import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Stack,
  Typography
} from '@mui/material';
import {
  InstallMobileRounded,
  IosShareRounded,
  AddBoxOutlined
} from '@mui/icons-material';

type Prompt = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: string }>;
};
const host = window as Window & {
  deskPrompt?: Prompt;
  deskInstalled?: boolean;
};
const ios =
  /iPhone|iPad|iPod/i.test(navigator.userAgent) ||
  (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const installed = () =>
  !!host.deskInstalled ||
  matchMedia('(display-mode: standalone)').matches ||
  !!(navigator as Navigator & { standalone?: boolean }).standalone;

export default function InstallDesk({
  compact = false
}: {
  compact?: boolean;
}) {
  const [hidden, setHidden] = useState(installed),
    [open, show] = useState(false),
    [available, setAvailable] = useState(!!host.deskPrompt);
  useEffect(() => {
    const change = () => {
      setHidden(installed());
      setAvailable(!!host.deskPrompt);
    };
    change();
    window.addEventListener('desk-install-state', change);
    return () => window.removeEventListener('desk-install-state', change);
  }, []);
  if (hidden) return null;
  async function install() {
    const prompt = host.deskPrompt;
    if (!prompt) {
      show(true);
      return;
    }
    delete host.deskPrompt;
    setAvailable(false);
    try {
      await prompt.prompt();
      const choice = await prompt.userChoice;
      if (choice.outcome === 'accepted') setHidden(true);
    } catch {
      show(true);
    }
  }
  return (
    <>
      <Button
        variant={compact ? 'text' : 'outlined'}
        size="small"
        startIcon={<InstallMobileRounded />}
        onClick={withActivity(() => install())}
        sx={{
          textTransform: 'none',
          whiteSpace: 'nowrap',
          borderRadius: '11px',
          minHeight: 40,
          fontWeight: 600
        }}
      >
        Install Desk
      </Button>
      <Dialog
        open={open}
        maxWidth="xs"
        onClose={() => show(false)}
        aria-labelledby="install-heading"
      >
        <DialogTitle id="install-heading">
          <Stack direction="row" alignItems="center" gap={1.5}>
            <img alt="" src="/images/desk/app-192.png" width={42} height={42} />
            Install Desk
          </Stack>
        </DialogTitle>
        <DialogContent>
          <Typography>
            Open your tasks, focus timer and notes from your home screen.
          </Typography>
          {ios ? (
            <Stack gap={1.25} my={2}>
              <Typography>
                1. Open this page in Safari and tap{' '}
                <IosShareRounded
                  fontSize="small"
                  sx={{ verticalAlign: 'middle' }}
                />{' '}
                Share.
              </Typography>
              <Typography>
                2. Choose{' '}
                <AddBoxOutlined
                  fontSize="small"
                  sx={{ verticalAlign: 'middle' }}
                />{' '}
                <strong>Add to Home Screen</strong>.
              </Typography>
              <Typography>
                3. Keep Open as Web App enabled if shown, then tap{' '}
                <strong>Add</strong>.
              </Typography>
            </Stack>
          ) : (
            <Typography my={2}>
              Open your browser menu and choose <strong>Install app</strong> or{' '}
              <strong>Add to Home screen</strong>. If neither is available, try
              opening Desk in Chrome or Edge.
            </Typography>
          )}
          <Typography variant="body2" color="text.secondary">
            Use your Desk passkey for sync. You can also save tasks and notes on
            this device without signing in.
          </Typography>
        </DialogContent>
        <DialogActions sx={{ flexWrap: 'wrap', px: 2, pb: 2 }}>
          <Button onClick={() => show(false)}>Close</Button>
          {available ? (
            <Button variant="contained" onClick={withActivity(() => install())}>
              Install
            </Button>
          ) : (
            !compact && (
              <Button href="/extensions/desk?app=1#tasks" variant="contained">
                Open app
              </Button>
            )
          )}
        </DialogActions>
      </Dialog>
    </>
  );
}
