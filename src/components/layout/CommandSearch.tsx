import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Box,
  Dialog,
  IconButton,
  InputAdornment,
  List,
  ListItemButton,
  ListItemText,
  Stack,
  TextField,
  Typography,
  useTheme
} from '@mui/material';
import SearchIcon from '@mui/icons-material/Search';
import { Icon } from '@iconify/react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { filterTools, tools } from '@tools/index';
import { validNamespaces } from '../../i18n';
import { getToolCategoryTitle } from '@utils/string';
import {
  BOOKMARKS_UPDATED_EVENT,
  getBookmarkedToolPaths,
  toggleBookmarked
} from '@utils/bookmark';
import { getCategoryAccent } from 'config/uiConfig';
import { discover } from 'lib/extensionDiscovery';
import { FEATURED_TOOLS, EXTENSION_RESULTS } from 'config/featuredTools';

import { EmptyState } from '../experience/Feedback';
interface SearchResultItem {
  path: string;
  title: string;
  description: string;
  icon: (typeof tools)[number]['icon'] | string;
  category: string;
  categoryLabel: string;
  badge?: string;
}

interface CommandSearchProps {
  open: boolean;
  onClose: () => void;
}

export default function CommandSearch({ open, onClose }: CommandSearchProps) {
  const { t } = useTranslation(validNamespaces);
  const navigate = useNavigate();
  const theme = useTheme();
  const inputRef = useRef<HTMLInputElement>(null);

  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const [bookmarks, setBookmarks] = useState<string[]>(() =>
    getBookmarkedToolPaths()
  );

  useEffect(() => {
    const syncBookmarks = () => setBookmarks(getBookmarkedToolPaths());
    window.addEventListener(BOOKMARKS_UPDATED_EVENT, syncBookmarks);
    return () =>
      window.removeEventListener(BOOKMARKS_UPDATED_EVENT, syncBookmarks);
  }, []);

  useEffect(() => {
    if (open) {
      setQuery('');
      setActiveIndex(0);
      setTimeout(() => inputRef.current?.focus(), 40);
    }
  }, [open]);

  const totalToolCount =
    tools.length + FEATURED_TOOLS.length + EXTENSION_RESULTS.length;

  const results = useMemo<SearchResultItem[]>(() => {
    const trimmed = query.trim().toLowerCase();
    const tokens = trimmed.split(/\s+/).filter(Boolean);

    const featuredMatches: SearchResultItem[] = [
      ...FEATURED_TOOLS.filter((item) => item.path !== 'extensions'),
      ...(trimmed ? EXTENSION_RESULTS : []),
      ...FEATURED_TOOLS.filter((item) => item.path === 'extensions')
    ]
      .filter((item) => {
        if (tokens.length === 0) return true;
        const haystack = [
          item.name,
          item.shortDescription,
          item.categoryLabel,
          ...item.keywords
        ]
          .join(' ')
          .toLowerCase();
        return tokens.every((tok) => haystack.includes(tok));
      })
      .map((item) => ({
        path: item.path,
        title: item.name,
        description: item.shortDescription,
        icon: item.icon,
        category: item.category,
        categoryLabel: item.categoryLabel,
        badge: item.badge
      }));

    const matched: SearchResultItem[] = filterTools(tools, query, [], t).map(
      (tool) => ({
        path: tool.path,
        title: t(tool.name),
        description: t(tool.shortDescription),
        icon: tool.icon,
        category: tool.type,
        categoryLabel: getToolCategoryTitle(tool.type, t)
      })
    );

    return [...featuredMatches, ...matched].slice(0, 40);
  }, [query, t]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  const selectTool = (path: string) => {
    if (path === 'tables' || path === '/tables')
      return window.location.assign('/tables');
    if (path.startsWith('extensions/'))
      discover('open', path.slice('extensions/'.length), 'search');
    navigate(path.startsWith('/') ? path : `/${path}`, {
      state: path.startsWith('extensions/')
        ? { placement: 'search' }
        : undefined
    });
    onClose();
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) =>
        results.length > 0 ? (prev + 1) % results.length : 0
      );
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) =>
        results.length > 0 ? (prev - 1 + results.length) % results.length : 0
      );
    } else if (e.key === 'Enter' && results[activeIndex]) {
      e.preventDefault();
      selectTool(results[activeIndex].path);
    }
  };

  const bookmarkSet = useMemo(() => new Set(bookmarks), [bookmarks]);

  return (
    <Dialog
      open={open}
      onClose={onClose}
      fullWidth
      maxWidth="sm"
      PaperProps={{
        sx: {
          borderRadius: 2.5,
          border: `1px solid ${theme.palette.divider}`,
          bgcolor: 'background.paper',
          boxShadow:
            theme.palette.mode === 'dark'
              ? '0 24px 64px rgba(0,0,0,0.55)'
              : '0 20px 56px rgba(31,29,26,0.14)',
          mt: { xs: 6, sm: 10 },
          alignSelf: 'flex-start',
          overflow: 'hidden'
        }
      }}
    >
      <Box
        sx={{
          p: 1.5,
          borderBottom: `1px solid ${theme.palette.divider}`
        }}
      >
        <TextField
          inputRef={inputRef}
          fullWidth
          size="small"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Search tools (e.g. online clipboard, resize image, merge pdf, json)..."
          InputProps={{
            startAdornment: (
              <InputAdornment position="start">
                <SearchIcon fontSize="small" sx={{ color: 'text.secondary' }} />
              </InputAdornment>
            ),
            endAdornment: (
              <InputAdornment position="end">
                <Box
                  component="kbd"
                  sx={{
                    px: 0.75,
                    py: 0.2,
                    fontSize: '0.68rem',
                    fontWeight: 500,
                    fontFamily: "'JetBrains Mono', monospace",
                    color: 'text.secondary',
                    bgcolor: 'background.hover',
                    border: `1px solid ${theme.palette.divider}`,
                    borderRadius: 1
                  }}
                >
                  ESC
                </Box>
              </InputAdornment>
            ),
            sx: {
              bgcolor: 'transparent',
              '& .MuiOutlinedInput-notchedOutline': { border: 'none' }
            }
          }}
        />
      </Box>

      <List
        sx={{
          maxHeight: 400,
          overflowY: 'auto',
          p: 1
        }}
      >
        {results.length === 0 ? (
          <EmptyState
            title="No matching tools"
            action="Clear search"
            onClick={() => setQuery('')}
          />
        ) : (
          results.map((tool, index) => {
            const isActive = index === activeIndex;
            const saved = bookmarkSet.has(tool.path);
            return (
              <ListItemButton
                key={tool.path}
                selected={isActive}
                onMouseEnter={() => setActiveIndex(index)}
                onClick={() => selectTool(tool.path)}
                sx={{
                  borderRadius: 1.5,
                  mb: 0.25,
                  py: 1,
                  px: 1.25,
                  '&.Mui-selected': {
                    bgcolor: 'primary.light',
                    '&:hover': { bgcolor: 'primary.light' }
                  }
                }}
              >
                <Box
                  sx={() => {
                    const accent = getCategoryAccent(
                      tool.category,
                      theme.palette.mode === 'dark'
                    );
                    return {
                      width: 34,
                      height: 34,
                      borderRadius: '8px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      bgcolor: accent.bg,
                      color: accent.color,
                      mr: 1.5,
                      flexShrink: 0
                    };
                  }}
                >
                  <Icon icon={tool.icon} fontSize={18} />
                </Box>

                <ListItemText
                  primary={
                    <Stack direction="row" spacing={1} alignItems="center">
                      <Typography
                        variant="body2"
                        fontWeight={600}
                        color="text.primary"
                        noWrap
                      >
                        {tool.title}
                      </Typography>
                      <Typography
                        variant="caption"
                        sx={{
                          color: tool.badge ? 'primary.main' : 'text.secondary',
                          bgcolor: tool.badge
                            ? theme.palette.mode === 'dark'
                              ? 'rgba(133, 150, 245, 0.18)'
                              : 'rgba(77, 97, 218, 0.1)'
                            : 'background.hover',
                          px: 0.75,
                          py: 0.1,
                          borderRadius: 1,
                          fontSize: '0.68rem',
                          fontWeight: tool.badge ? 600 : 400,
                          flexShrink: 0
                        }}
                      >
                        {tool.categoryLabel}
                      </Typography>
                    </Stack>
                  }
                  secondary={
                    <Typography
                      variant="caption"
                      color="text.secondary"
                      noWrap
                      component="div"
                    >
                      {tool.description}
                    </Typography>
                  }
                  sx={{ my: 0, minWidth: 0 }}
                />

                <IconButton
                  size="small"
                  aria-label={saved ? 'Remove favorite' : 'Add favorite'}
                  onClick={(e) => {
                    e.stopPropagation();
                    toggleBookmarked(tool.path);
                  }}
                  sx={{
                    ml: 1,
                    color: saved ? 'primary.main' : 'text.secondary'
                  }}
                >
                  <Icon
                    icon={saved ? 'mdi:star' : 'mdi:star-outline'}
                    fontSize={18}
                  />
                </IconButton>
              </ListItemButton>
            );
          })
        )}
      </List>

      <Box
        sx={{
          px: 2,
          py: 1,
          borderTop: `1px solid ${theme.palette.divider}`,
          bgcolor: 'background.default',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between'
        }}
      >
        <Typography variant="caption" color="text.secondary">
          ↑↓ navigate · Enter open
        </Typography>
        <Typography variant="caption" color="text.secondary">
          {results.length} shown of {totalToolCount}
        </Typography>
      </Box>
    </Dialog>
  );
}
