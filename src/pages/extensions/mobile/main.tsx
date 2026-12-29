import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Box, CssBaseline, ThemeProvider, useMediaQuery } from '@mui/material';
import { Actions, Icon } from '../todo/TaskBoard';
import { darkTheme, lightTheme } from '../../../config/muiConfig';
import DeskNotes, { DeskMenu } from '../DeskNotes';
import InstallDesk from './InstallDesk';
import './mobile.css';
import { standalone } from '../boardLocation';

function DeskApp() {
  const [tools, setTools] = useState<HTMLDivElement | null>(null);
  const systemDark = useMediaQuery('(prefers-color-scheme: dark)');
  const [mode, setMode] = useState(() => {
    try {
      return localStorage.getItem('desk-theme');
    } catch {
      return null;
    }
  });
  const dark = mode ? mode === 'dark' : systemDark;
  const theme = dark ? darkTheme : lightTheme;
  const [ready, mark] = useState(false);
  useEffect(() => {
    if ('serviceWorker' in navigator)
      void navigator.serviceWorker.ready.then(() => mark(true));
  }, []);
  useEffect(() => {
    document.documentElement.style.colorScheme = dark ? 'dark' : 'light';
    document
      .querySelectorAll('meta[name="theme-color"]')
      .forEach((el) =>
        el.setAttribute('content', theme.palette.background.default)
      );
  }, [dark, theme]);
  const themeLabel = dark ? 'Use light mode' : 'Use dark mode';
  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <Box
        className={standalone ? 'desk-app board-app' : 'desk-app'}
        data-todo-dark={dark}
        sx={{
          '--hub-primary': theme.palette.primary.main,
          '--hub-surface': theme.palette.background.paper,
          '--hub-muted': theme.palette.text.secondary,
          '--hub-border': theme.palette.divider
        }}
      >
        {!standalone && (
          <header className="desk-brand">
            <img src="/images/desk/app-192.png" width="30" height="30" alt="" />
            <b>
              Tool<span>so.me</span>
            </b>
            <h1>Desk</h1>
            <Actions persistent label="Desk options">
              <div ref={setTools} />
              <InstallDesk compact />
              <button
                aria-label={themeLabel}
                onClick={() => {
                  const next = dark ? 'light' : 'dark';
                  setMode(next);
                  try {
                    localStorage.setItem('desk-theme', next);
                  } catch {
                    /* session only */
                  }
                }}
              >
                <Icon name={dark ? 'sun' : 'moon'} />
                {themeLabel}
              </button>
              <a href="/extensions/desk" target="_blank" rel="noreferrer">
                <Icon name="external" />
                Desk on the web
              </a>
              <small>
                {ready ? 'Ready for offline use' : 'Offline access not ready'}
              </small>
            </Actions>
          </header>
        )}
        <main>
          <DeskMenu.Provider value={tools}>
            <DeskNotes app />
          </DeskMenu.Provider>
        </main>
      </Box>
    </ThemeProvider>
  );
}
createRoot(document.getElementById('root')!).render(<DeskApp />);
