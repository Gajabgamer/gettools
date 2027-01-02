import React, { useEffect, useMemo, useState } from 'react';
import {
  Box,
  Collapse,
  Divider,
  Drawer,
  List,
  ListItemButton,
  ListItemText,
  Stack,
  Typography,
  useTheme
} from '@mui/material';
import { Icon } from '@iconify/react';
import { Link, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { getToolsByCategory, tools } from '@tools/index';
import { validNamespaces } from '../../i18n';
import {
  BOOKMARKS_UPDATED_EVENT,
  getBookmarkedToolPaths
} from '@utils/bookmark';
import { BrandWordmark } from './BrandMark';
import { getCategoryAccent } from 'config/uiConfig';
import { USE_CASES } from '../../data/useCases';
import { useJournal } from '../../data/useJournal';
import { ProductIcon } from '../../pages/desk/Showcase';
import { FEATURED_TOOLS, EXTENSION_RESULTS } from 'config/featuredTools';
import { LIVE_EXTENSIONS } from '../../data/extensions';

export const SIDEBAR_WIDTH = 252;

interface SidebarProps {
  desktopOpen: boolean;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export default function Sidebar({
  desktopOpen,
  mobileOpen,
  onCloseMobile
}: SidebarProps) {
  const { t } = useTranslation(validNamespaces);
  const theme = useTheme();
  const location = useLocation();
  const { posts: BLOG_POSTS } = useJournal();
  const currentPath = location.pathname.replace(/^\/+/, '');

  const isExtensions = /^\/extensions(?:\/|$)/.test(location.pathname);

  const [bookmarks, setBookmarks] = useState<string[]>(() =>
    getBookmarkedToolPaths()
  );

  useEffect(() => {
    const syncBookmarks = () => setBookmarks(getBookmarkedToolPaths());
    window.addEventListener(BOOKMARKS_UPDATED_EVENT, syncBookmarks);
    window.addEventListener('storage', syncBookmarks);
    return () => {
      window.removeEventListener(BOOKMARKS_UPDATED_EVENT, syncBookmarks);
      window.removeEventListener('storage', syncBookmarks);
    };
  }, []);

  const categories = useMemo(() => getToolsByCategory([], t), [t]);

  const activeCategoryType = useMemo(() => {
    if (location.pathname.startsWith('/categories/')) {
      return location.pathname.replace('/categories/', '');
    }
    const currentTool = tools.find((item) => item.path === currentPath);
    return currentTool?.type ?? '';
  }, [location.pathname, currentPath]);

  const [expanded, setExpanded] = useState<Record<string, boolean>>(() => {
    const initial: Record<string, boolean> = {};
    if (activeCategoryType) initial[activeCategoryType] = true;
    return initial;
  });

  useEffect(() => {
    if (activeCategoryType) {
      setExpanded((prev) => ({ ...prev, [activeCategoryType]: true }));
    }
  }, [activeCategoryType]);

  const favoriteTools = useMemo(() => {
    const byPath = new Map<string, { path: string; name: string }>();
    for (const item of [...FEATURED_TOOLS, ...EXTENSION_RESULTS]) {
      byPath.set(item.path, { path: item.path, name: item.name });
    }
    for (const item of tools) {
      byPath.set(item.path, { path: item.path, name: t(item.name) });
    }
    return bookmarks
      .map((path) => byPath.get(path))
      .filter((item): item is NonNullable<typeof item> => Boolean(item));
  }, [bookmarks, t]);

  const toggleCategory = (type: string) => {
    setExpanded((prev) => ({ ...prev, [type]: !prev[type] }));
  };

  const sidebarContent = (
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        bgcolor: 'background.paper',
        borderRight: `1px solid ${theme.palette.divider}`
      }}
    >
      {/* Brand header */}
      <Box
        sx={{
          minHeight: 60,
          px: 2.25,
          display: 'flex',
          alignItems: 'center',
          borderBottom: `1px solid ${theme.palette.divider}`,
          flexShrink: 0
        }}
      >
        <Link
          to="/"
          onClick={onCloseMobile}
          style={{
            textDecoration: 'none',
            display: 'flex',
            alignItems: 'center'
          }}
        >
          <BrandWordmark markSize={34} />
        </Link>
      </Box>

      {/* Scrollable navigation */}
      <Box sx={{ flex: 1, overflowY: 'auto', px: 1.25, py: 1.5 }}>
        {/* All tools home link */}
        <List disablePadding sx={{ mb: 1 }}>
          <ListItemButton
            component={Link}
            to="/"
            onClick={onCloseMobile}
            selected={location.pathname === '/'}
            sx={{
              borderRadius: 1.5,
              py: 0.75,
              px: 1.25,
              color:
                location.pathname === '/' ? 'primary.main' : 'text.primary',
              '&.Mui-selected': {
                bgcolor: 'primary.light',
                color: 'primary.main',
                '&:hover': { bgcolor: 'primary.light' }
              }
            }}
          >
            <Icon
              icon="mdi:view-grid-outline"
              fontSize={18}
              style={{ marginRight: 10 }}
            />
            <ListItemText
              primary="All Tools"
              primaryTypographyProps={{
                fontSize: '0.875rem',
                fontWeight: location.pathname === '/' ? 600 : 500
              }}
            />
            <Typography
              variant="caption"
              sx={{
                color: 'text.secondary',
                fontSize: '0.72rem',
                fontFamily: "'JetBrains Mono', monospace"
              }}
            >
              {tools.length}
            </Typography>
          </ListItemButton>

          <ListItemButton
            component={Link}
            to="/extensions"
            onClick={onCloseMobile}
            selected={isExtensions}
            sx={{
              borderRadius: 1.5,
              py: 0.7,
              px: 1.25,
              mt: 0.25,
              color: isExtensions ? 'primary.main' : 'text.primary',
              '&.Mui-selected': {
                bgcolor: 'primary.light',
                color: 'primary.main',
                '&:hover': { bgcolor: 'primary.light' }
              }
            }}
          >
            <Icon
              icon="lucide:puzzle"
              fontSize={18}
              style={{ marginRight: 10 }}
            />
            <ListItemText
              primary="Extensions"
              primaryTypographyProps={{
                fontSize: '0.875rem',
                fontWeight: isExtensions ? 600 : 500
              }}
            />
            <Typography
              variant="caption"
              sx={{
                color: 'text.secondary',
                fontSize: '0.72rem',
                fontFamily: "'JetBrains Mono', monospace"
              }}
            >
              {LIVE_EXTENSIONS.length}
            </Typography>
          </ListItemButton>

          <Typography
            component="h2"
            sx={{
              fontSize: 11,
              letterSpacing: 1.2,
              color: 'text.secondary',
              fontWeight: 700,
              m: '15px 10px 4px'
            }}
          >
            WORKSPACE
          </Typography>
          {FEATURED_TOOLS.filter((t) => t.category === 'workspace').map((t) => (
            <ListItemButton
              key={t.path}
              component={Link}
              to={'/' + t.path}
              onClick={onCloseMobile}
              selected={location.pathname === '/' + t.path}
              sx={{ borderRadius: 1.5, py: 0.7, px: 1.25, gap: 1.25 }}
            >
              <ProductIcon board={t.name === 'Board'} />
              <ListItemText
                primary={t.name}
                primaryTypographyProps={{ fontSize: 14, fontWeight: 550 }}
              />
              <Typography
                sx={{ fontSize: 10, fontWeight: 700, color: 'primary.main' }}
              >
                NEW
              </Typography>
            </ListItemButton>
          ))}
          <ListItemButton
            component="a"
            href="/voice"
            onClick={onCloseMobile}
            selected={currentPath === 'voice'}
            sx={{ borderRadius: 1.5, py: 0.7, px: 1.25, gap: 1.25 }}
          >
            <svg
              width="19"
              height="19"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              aria-hidden="true"
            >
              <path d="M2 10v4m4-8v12m4-15v18m4-14v10m4-12v14m4-9v4" />
            </svg>
            <ListItemText
              primary="Voice"
              primaryTypographyProps={{ fontSize: 14, fontWeight: 550 }}
            />
          </ListItemButton>
          <Box sx={{ borderBottom: 1, borderColor: 'divider', my: 1 }} />
          <ListItemButton
            component={Link}
            to="/guides"
            onClick={onCloseMobile}
            selected={location.pathname === '/guides'}
            sx={{
              borderRadius: 1.5,
              py: 0.7,
              px: 1.25,
              mt: 0.25,
              color:
                location.pathname === '/guides'
                  ? 'primary.main'
                  : 'text.primary',
              '&.Mui-selected': {
                bgcolor: 'primary.light',
                color: 'primary.main',
                '&:hover': { bgcolor: 'primary.light' }
              }
            }}
          >
            <Icon
              icon="lucide:book-open"
              fontSize={18}
              style={{ marginRight: 10 }}
            />
            <ListItemText
              primary="Guides"
              primaryTypographyProps={{
                fontSize: '0.875rem',
                fontWeight: location.pathname === '/guides' ? 600 : 500
              }}
            />
            <Typography
              variant="caption"
              sx={{
                color: 'text.secondary',
                fontSize: '0.72rem',
                fontFamily: "'JetBrains Mono', monospace"
              }}
            >
              {USE_CASES.length}
            </Typography>
          </ListItemButton>

          <ListItemButton
            component={Link}
            to="/blog"
            onClick={onCloseMobile}
            selected={location.pathname.startsWith('/blog')}
            sx={{
              borderRadius: 1.5,
              py: 0.7,
              px: 1.25,
              mt: 0.25,
              color: location.pathname.startsWith('/blog')
                ? 'primary.main'
                : 'text.primary',
              '&.Mui-selected': {
                bgcolor: 'primary.light',
                color: 'primary.main',
                '&:hover': { bgcolor: 'primary.light' }
              }
            }}
          >
            <Icon
              icon="lucide:newspaper"
              fontSize={18}
              style={{ marginRight: 10 }}
            />
            <ListItemText
              primary="Blog"
              primaryTypographyProps={{
                fontSize: '0.875rem',
                fontWeight: location.pathname.startsWith('/blog') ? 600 : 500
              }}
            />
            <Typography
              variant="caption"
              sx={{
                color: 'text.secondary',
                fontSize: '0.72rem',
                fontFamily: "'JetBrains Mono', monospace"
              }}
            >
              {BLOG_POSTS.length}
            </Typography>
          </ListItemButton>
        </List>

        {/* Favorites section */}
        {favoriteTools.length > 0 && (
          <Box sx={{ mb: 1.5 }}>
            <Typography
              variant="overline"
              sx={{
                px: 1.25,
                py: 0.5,
                display: 'block',
                color: 'text.secondary',
                fontSize: '0.67rem',
                fontWeight: 600,
                letterSpacing: '0.08em',
                lineHeight: 1.4
              }}
            >
              Favorites
            </Typography>
            <List disablePadding>
              {favoriteTools.map((tool) => {
                const isSelected = currentPath === tool.path;
                return (
                  <ListItemButton
                    key={`fav-${tool.path}`}
                    component={Link}
                    to={`/${tool.path}`}
                    onClick={onCloseMobile}
                    selected={isSelected}
                    sx={{
                      borderRadius: 1.5,
                      py: 0.55,
                      px: 1.25,
                      mb: 0.15,
                      '&.Mui-selected': {
                        bgcolor: 'primary.light',
                        color: 'primary.main',
                        '&:hover': { bgcolor: 'primary.light' }
                      }
                    }}
                  >
                    <Icon
                      icon="mdi:star"
                      fontSize={15}
                      style={{
                        marginRight: 10,
                        color: theme.palette.primary.main
                      }}
                    />
                    <ListItemText
                      primary={tool.name}
                      primaryTypographyProps={{
                        fontSize: '0.82rem',
                        fontWeight: isSelected ? 600 : 400,
                        noWrap: true
                      }}
                    />
                  </ListItemButton>
                );
              })}
            </List>
            <Divider sx={{ mt: 1.25 }} />
          </Box>
        )}

        {/* Categories accordion */}
        <Typography
          variant="overline"
          sx={{
            px: 1.25,
            py: 0.5,
            display: 'block',
            color: 'text.secondary',
            fontSize: '0.67rem',
            fontWeight: 600,
            letterSpacing: '0.08em',
            lineHeight: 1.4
          }}
        >
          Categories
        </Typography>

        <List disablePadding>
          {categories.map((category) => {
            const isOpen = Boolean(expanded[category.type]);
            const isCatPage =
              location.pathname === `/categories/${category.type}`;
            return (
              <Box key={category.type} sx={{ mb: 0.25 }}>
                <ListItemButton
                  onClick={() => toggleCategory(category.type)}
                  sx={{
                    borderRadius: 1.5,
                    py: 0.65,
                    px: 1.25,
                    color:
                      isCatPage || activeCategoryType === category.type
                        ? 'text.primary'
                        : 'text.secondary',
                    '&:hover': {
                      bgcolor: 'background.hover',
                      color: 'text.primary'
                    }
                  }}
                >
                  <Icon
                    icon={category.icon}
                    fontSize={18}
                    style={{
                      marginRight: 10,
                      color: getCategoryAccent(
                        category.type,
                        theme.palette.mode === 'dark'
                      ).color
                    }}
                  />
                  <ListItemText
                    primary={category.rawTitle.replace(/\s+Tools$/i, '')}
                    primaryTypographyProps={{
                      fontSize: '0.85rem',
                      fontWeight:
                        isCatPage || activeCategoryType === category.type
                          ? 600
                          : 500,
                      noWrap: true
                    }}
                  />
                  <Stack direction="row" spacing={0.5} alignItems="center">
                    <Typography
                      variant="caption"
                      sx={{
                        color: 'text.secondary',
                        fontSize: '0.7rem',
                        fontFamily: "'JetBrains Mono', monospace"
                      }}
                    >
                      {category.tools.length}
                    </Typography>
                    <Icon
                      icon={isOpen ? 'mdi:chevron-down' : 'mdi:chevron-right'}
                      fontSize={16}
                    />
                  </Stack>
                </ListItemButton>

                <Collapse in={isOpen} timeout="auto" unmountOnExit>
                  <List disablePadding sx={{ pl: 2.25, py: 0.25 }}>
                    <ListItemButton
                      component={Link}
                      to={`/categories/${category.type}`}
                      onClick={onCloseMobile}
                      selected={isCatPage}
                      sx={{
                        borderRadius: 1.25,
                        py: 0.45,
                        px: 1.25,
                        mb: 0.1,
                        '&.Mui-selected': {
                          bgcolor: 'primary.light',
                          color: 'primary.main',
                          '&:hover': { bgcolor: 'primary.light' }
                        }
                      }}
                    >
                      <ListItemText
                        primary={`Overview (${category.tools.length})`}
                        primaryTypographyProps={{
                          fontSize: '0.78rem',
                          fontWeight: isCatPage ? 600 : 500,
                          color: isCatPage ? 'primary.main' : 'text.secondary'
                        }}
                      />
                    </ListItemButton>

                    {category.tools.map((tool) => {
                      const isSelected = currentPath === tool.path;
                      return (
                        <ListItemButton
                          key={`${category.type}-${tool.path}`}
                          component={Link}
                          to={`/${tool.path}`}
                          onClick={onCloseMobile}
                          selected={isSelected}
                          sx={{
                            borderRadius: 1.25,
                            py: 0.45,
                            px: 1.25,
                            mb: 0.1,
                            '&.Mui-selected': {
                              bgcolor: 'primary.light',
                              color: 'primary.main',
                              '&:hover': { bgcolor: 'primary.light' }
                            }
                          }}
                        >
                          <ListItemText
                            primary={t(tool.name)}
                            primaryTypographyProps={{
                              fontSize: '0.8rem',
                              fontWeight: isSelected ? 600 : 400,
                              noWrap: true
                            }}
                          />
                        </ListItemButton>
                      );
                    })}
                  </List>
                </Collapse>
              </Box>
            );
          })}
        </List>
      </Box>

      {/* Bottom privacy pill */}
      <Box
        sx={{
          px: 2,
          py: 1.25,
          borderTop: `1px solid ${theme.palette.divider}`,
          flexShrink: 0
        }}
      >
        <Stack direction="row" spacing={0.75} alignItems="center">
          <Icon
            icon="mdi:shield-check-outline"
            fontSize={16}
            style={{ color: theme.palette.primary.main }}
          />
          <Typography variant="caption" color="text.secondary">
            Local tools · Optional sync
          </Typography>
        </Stack>
      </Box>
    </Box>
  );

  return (
    <>
      {/* Desktop persistent sidebar */}
      <Box
        component="nav"
        aria-label="Tools navigation"
        sx={{
          display: { xs: 'none', md: 'block' },
          width: desktopOpen ? SIDEBAR_WIDTH : 0,
          flexShrink: 0,
          overflow: 'hidden',
          transition: 'none'
        }}
      >
        <Box
          sx={{
            position: 'fixed',
            top: 0,
            left: 0,
            bottom: 0,
            width: SIDEBAR_WIDTH,
            transform: desktopOpen ? 'translateX(0)' : 'translateX(-100%)',
            transition: desktopOpen ? 'transform 180ms ease' : 'none',
            zIndex: 1100
          }}
        >
          {sidebarContent}
        </Box>
      </Box>

      {/* Mobile slide-over drawer */}
      <Drawer
        anchor="left"
        open={mobileOpen}
        onClose={onCloseMobile}
        ModalProps={{ keepMounted: true }}
        sx={{
          display: { xs: 'block', md: 'none' },
          '& .MuiDrawer-paper': {
            width: SIDEBAR_WIDTH,
            border: 'none',
            backgroundImage: 'none'
          }
        }}
      >
        {sidebarContent}
      </Drawer>
    </>
  );
}
