import { BrowserRouter, useRoutes, Location } from 'react-router-dom';
import routesConfig from '../config/routesConfig';
import { useState, useEffect } from 'react';
import { TopProgressBar, ErrorBoundary } from './experience/Feedback';
import { RouteView, useRouteView } from './experience/RouteView';
import { CssBaseline, Theme, ThemeProvider } from '@mui/material';
import { CustomSnackBarProvider } from '../contexts/CustomSnackBarContext';
import { SnackbarProvider } from 'notistack';
import { tools } from '../tools';
import './index.css';
import { darkTheme, lightTheme } from '../config/muiConfig';
import ScrollToTopButton from './ScrollToTopButton';
import { I18nextProvider } from 'react-i18next';
import i18n from '../i18n';
import { UserTypeFilterProvider } from 'providers/UserTypeFilterProvider';
import AppShell from './layout/AppShell';

export type Mode = 'dark' | 'light' | 'system';

const AppRoutes = ({ view }: { view: Location }) => {
  const updatedRoutesConfig = [...routesConfig];
  tools.forEach((tool) => {
    updatedRoutesConfig.push({ path: tool.path, element: tool.component() });
  });
  return useRoutes(updatedRoutesConfig, view);
};

function Site({
  mode,
  onChangeMode
}: {
  mode: Mode;
  onChangeMode: () => void;
}) {
  const view = useRouteView();
  if (view.pathname === '/desk')
    return (
      <RouteView path={view.pathname}>
        <AppRoutes view={view} />
      </RouteView>
    );
  return (
    <AppShell mode={mode} onChangeMode={onChangeMode} location={view}>
      <RouteView path={view.pathname}>
        <AppRoutes view={view} />
      </RouteView>
    </AppShell>
  );
}
function App() {
  const [mode, setMode] = useState<Mode>(
    () => (localStorage.getItem('theme') || 'system') as Mode
  );
  const [theme, setTheme] = useState<Theme>(() => getTheme(mode));

  useEffect(() => {
    const nextTheme = getTheme(mode);
    setTheme(nextTheme);
    document.documentElement.style.colorScheme = nextTheme.palette.mode;
  }, [mode]);

  // Only react to OS theme changes when mode === 'system'
  useEffect(() => {
    if (mode !== 'system') return;
    const systemDarkModeQuery = window.matchMedia(
      '(prefers-color-scheme: dark)'
    );
    const handleThemeChange = (e: MediaQueryListEvent) => {
      const nextTheme = e.matches ? darkTheme : lightTheme;
      setTheme(nextTheme);
      document.documentElement.style.colorScheme = nextTheme.palette.mode;
    };
    systemDarkModeQuery.addEventListener('change', handleThemeChange);
    return () => {
      systemDarkModeQuery.removeEventListener('change', handleThemeChange);
    };
  }, [mode]);

  const handleCycleMode = () => {
    setMode((prev) => {
      const next = nextMode(prev);
      localStorage.setItem('theme', next);
      return next;
    });
  };

  return (
    <I18nextProvider i18n={i18n}>
      <ThemeProvider theme={theme}>
        <CssBaseline />
        <SnackbarProvider
          maxSnack={5}
          anchorOrigin={{
            vertical: 'bottom',
            horizontal: 'right'
          }}
        >
          <CustomSnackBarProvider>
            <UserTypeFilterProvider>
              <BrowserRouter>
                <TopProgressBar />
                <ErrorBoundary>
                  <Site mode={mode} onChangeMode={handleCycleMode} />
                </ErrorBoundary>
              </BrowserRouter>
            </UserTypeFilterProvider>
          </CustomSnackBarProvider>
        </SnackbarProvider>
        <ScrollToTopButton />
      </ThemeProvider>
    </I18nextProvider>
  );
}

function getTheme(mode: Mode): Theme {
  switch (mode) {
    case 'dark':
      return darkTheme;
    case 'light':
      return lightTheme;
    default:
      return window.matchMedia('(prefers-color-scheme: dark)').matches
        ? darkTheme
        : lightTheme;
  }
}

function nextMode(mode: Mode): Mode {
  return mode === 'light' ? 'dark' : mode === 'dark' ? 'system' : 'light';
}

export default App;
