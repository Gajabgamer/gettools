import React, { useEffect, useState } from 'react';
import {
  Box,
  Divider,
  Stack,
  Typography,
  useMediaQuery,
  useTheme
} from '@mui/material';
import { Link, Location } from 'react-router-dom';
import { USE_CASES } from '../../data/useCases';
import { INFO_PAGES } from '../../data/legalPages';
import { useJournal } from '../../data/useJournal';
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

  const { posts: BLOG_POSTS } = useJournal();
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

        <Box component="footer" sx={{ mt: 6, px: { xs: 2, md: 4 }, pb: 3 }}>
          <Divider sx={{ mb: 2.5 }} />
          <Stack
            direction="row"
            flexWrap="wrap"
            gap={2}
            alignItems="center"
            mb={2}
          >
            <Typography
              variant="caption"
              sx={{ fontWeight: 600, color: 'text.primary' }}
            >
              Guides
            </Typography>
            {USE_CASES.slice(0, 5).map((guide) => (
              <Link
                key={guide.slug}
                to={`/use-cases/${guide.slug}`}
                style={{
                  fontSize: '0.75rem',
                  color: theme.palette.text.secondary,
                  textDecoration: 'none'
                }}
              >
                {guide.title.replace(/ Online.*$/, '')}
              </Link>
            ))}
            <Link
              to="/guides"
              style={{
                fontSize: '0.75rem',
                fontWeight: 600,
                color: theme.palette.primary.main,
                textDecoration: 'none'
              }}
            >
              All {USE_CASES.length} guides
            </Link>
          </Stack>
          {BLOG_POSTS.length > 0 && (
            <Stack
              direction="row"
              flexWrap="wrap"
              gap={2}
              alignItems="center"
              mb={2}
            >
              <Typography
                variant="caption"
                sx={{ fontWeight: 600, color: 'text.primary' }}
              >
                Blog
              </Typography>
              {BLOG_POSTS.slice(0, 4).map((post) => (
                <Link
                  key={post.slug}
                  to={`/blog/${post.slug}`}
                  style={{
                    fontSize: '0.75rem',
                    color: theme.palette.text.secondary,
                    textDecoration: 'none'
                  }}
                >
                  {post.title}
                </Link>
              ))}
              <Link
                to="/blog"
                style={{
                  fontSize: '0.75rem',
                  fontWeight: 600,
                  color: theme.palette.primary.main,
                  textDecoration: 'none'
                }}
              >
                All blog posts ({BLOG_POSTS.length})
              </Link>
            </Stack>
          )}
          <Stack
            direction={{ xs: 'column', sm: 'row' }}
            justifyContent="space-between"
            alignItems={{ xs: 'flex-start', sm: 'center' }}
            spacing={1.25}
          >
            <Stack direction="row" flexWrap="wrap" gap={2} alignItems="center">
              <Typography variant="caption" color="text.secondary">
                © {new Date().getFullYear()} Toolsome · Toolso.me
              </Typography>
              <Link
                to="/online-clipboard"
                style={{
                  fontSize: '0.75rem',
                  color: theme.palette.text.secondary,
                  textDecoration: 'none'
                }}
              >
                Online Clipboard
              </Link>
              <Link
                to="/extensions"
                style={{
                  fontSize: '0.75rem',
                  color: theme.palette.text.secondary,
                  textDecoration: 'none'
                }}
              >
                Extensions
              </Link>
              {INFO_PAGES.map((item) => (
                <Link
                  key={item.slug}
                  to={item.route}
                  style={{
                    fontSize: '0.75rem',
                    color: theme.palette.text.secondary,
                    textDecoration: 'none'
                  }}
                >
                  {item.navLabel}
                </Link>
              ))}
            </Stack>
            <Typography variant="caption" color="text.secondary">
              MIT License · Powered by{' '}
              <a
                href="https://github.com/iib0011/omni-tools"
                target="_blank"
                rel="noopener noreferrer"
                style={{ textDecoration: 'underline' }}
              >
                OmniTools
              </a>
            </Typography>
          </Stack>
        </Box>
      </Box>

      <CommandSearch open={searchOpen} onClose={() => setSearchOpen(false)} />
    </Box>
  );
}
