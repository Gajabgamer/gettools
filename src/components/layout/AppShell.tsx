import React, { useEffect, useState } from 'react';
import { Box, useMediaQuery, useTheme } from '@mui/material';
import { Location } from 'react-router-dom';
import SiteFooter from './SiteFooter';
import { Mode } from '../App';
import Navbar from '../Navbar';
import Sidebar from './Sidebar';
import CommandSearch from './CommandSearch';

interface AppShellProps {
  location: Location;
  mode: Mode;
  onChangeMode: () => void;
  children: React.ReactNode;
}

export default function AppShell({
  location,
  mode,
  onChangeMode,
  children
}: AppShellProps) {
  const theme = useTheme();

  const isDesktop = useMediaQuery(theme.breakpoints.up('md'));

  const isBrowsePage =
    location.pathname === '/' ||
    location.pathname === '/guides' ||
    location.pathname.startsWith('/categories/');

  const [choice, setChoice] = useState<{ path: string; open: boolean }>();
  const desktopSidebarOpen =
    choice?.path === location.pathname ? choice.open : isBrowsePage;
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);

  // Auto-collapse sidebar on individual tool pages for focus and ad space;
  // restore it cleanly when returning to Home or a category overview.
  useEffect(() => {
    setChoice((prev) => (prev?.path === location.pathname ? prev : undefined));
    setMobileSidebarOpen(false);
  }, [location.pathname, isBrowsePage]);

  // Close mobile drawer when resizing up to desktop
  useEffect(() => {
    if (isDesktop && mobileSidebarOpen) {
      setMobileSidebarOpen(false);
    }
  }, [isDesktop, mobileSidebarOpen]);

  const handleToggleSidebar = () => {
    if (isDesktop) {
      setChoice({ path: location.pathname, open: !desktopSidebarOpen });
    } else {
      setMobileSidebarOpen((prev) => !prev);
    }
  };

  // Global Ctrl+K / Cmd+K shortcut for search
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const showBrandInHeader = !isDesktop || !desktopSidebarOpen;

  return (
    <Box
      sx={{
        display: 'flex',
        minHeight: '100vh',
        bgcolor: 'background.default',
        color: 'text.primary'
      }}
    >
      <Sidebar
        desktopOpen={desktopSidebarOpen}
        mobileOpen={mobileSidebarOpen}
        onCloseMobile={() => setMobileSidebarOpen(false)}
      />

      <Box
        sx={{
          flex: 1,
          minWidth: 0,
          display: 'flex',
          flexDirection: 'column',
          minHeight: '100vh'
        }}
      >
        <Navbar
          mode={mode}
          onChangeMode={onChangeMode}
          onToggleSidebar={handleToggleSidebar}
          onOpenSearch={() => setSearchOpen(true)}
          showBrand={showBrandInHeader}
        />

        <Box
          component="main"
          sx={{
            minHeight: 'calc(100dvh - 61px)',
            flex: 1,
            width: '100%',
            minWidth: 0
          }}
        >
          {children}
        </Box>

        <SiteFooter />
      </Box>

      <CommandSearch open={searchOpen} onClose={() => setSearchOpen(false)} />
    </Box>
  );
}
