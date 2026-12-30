import {
  TopProgressBar,
  ErrorBoundary,
  useNavigationFeedback
} from '../../../components/experience/Feedback';
import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Box, CssBaseline, ThemeProvider, useMediaQuery } from '@mui/material';
import { Actions, Icon } from '../todo/TaskBoard';
import { darkTheme, lightTheme } from '../../../config/muiConfig';
import DeskNotes, { DeskMenu } from '../DeskNotes';
import InstallDesk from './InstallDesk';
import './mobile.css';
import './desktop.css';
import { SettingsOutlined } from '@mui/icons-material';
import { standalone } from '../boardLocation';

// Old gallery bookmarks should open the Boards tab without another navigation.
if (/^\/boards\/?$/.test(location.pathname)) {
  const fragment = new URLSearchParams(location.hash.slice(1));
  const space = fragment.has('device')
    ? '&space=device'
    : fragment.has('sync')
      ? '&space=sync'
      : '';
  history.replaceState(
    history.state,
    '',
    '/extensions/desk?app=1' + space + '#boards'
  );
}

function DeskApp() {
  useNavigationFeedback('workspace');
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
      <TopProgressBar />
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
            <a className="dj-brand-link" href="#today" aria-label="Desk home">
              <img
                src="/images/desk/app-192.png"
                width="32"
                height="32"
                alt=""
              />
              <b>
                Tool<span>so.me</span>
              </b>
              <h1>Desk</h1>
            </a>
            <Actions
              persistent
              label="Desk options"
              trigger={
                <>
                  <SettingsOutlined />
                  <span>Settings</span>
                </>
              }
            >
              <a className="dj-phone-trash" href="#trash">
                <Icon name="note" />
                Trash
              </a>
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
            <ErrorBoundary>
              <DeskNotes app />
            </ErrorBoundary>
          </DeskMenu.Provider>
        </main>
      </Box>
    </ThemeProvider>
  );
}
createRoot(document.getElementById('root')!).render(
  <ErrorBoundary>
    <DeskApp />
  </ErrorBoundary>
);
