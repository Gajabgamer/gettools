import {
  Box,
  Button,
  IconButton,
  Stack,
  Tooltip,
  Typography,
  useMediaQuery,
  useTheme
} from '@mui/material';
import ToolBreadcrumb from './ToolBreadcrumb';
import { Icon, IconifyIcon } from '@iconify/react';
import { getToolsByCategory } from '@tools/index';
import { useEffect, useState } from 'react';
import {
  BOOKMARKS_UPDATED_EVENT,
  isBookmarked,
  toggleBookmarked
} from '@utils/bookmark';
import { useTranslation } from 'react-i18next';
import { getCategoryAccent } from 'config/uiConfig';
import ShareButton, { buildToolShareMessage } from './ShareButton';

interface ToolHeaderProps {
  title: string;
  description: string;
  icon?: IconifyIcon | string;
  type: string;
  path: string;
}

export default function ToolHeader({
  icon,
  title,
  description,
  type,
  path
}: ToolHeaderProps) {
  const theme = useTheme();
  const compact = useMediaQuery(theme.breakpoints.down('sm'));
  const { t } = useTranslation();
  const [examplesVisible, setExamplesVisible] = useState(false);
  const [bookmarked, setBookmarked] = useState<boolean>(() =>
    isBookmarked(path)
  );

  useEffect(() => {
    setBookmarked(isBookmarked(path));
    const sync = () => setBookmarked(isBookmarked(path));
    window.addEventListener(BOOKMARKS_UPDATED_EVENT, sync);
    return () => window.removeEventListener(BOOKMARKS_UPDATED_EVENT, sync);
  }, [path]);

  useEffect(() => {
    const timeout = setTimeout(() => {
      setExamplesVisible(Boolean(document.getElementById('examples')));
    }, 450);
    return () => clearTimeout(timeout);
  }, [path]);

  const category = getToolsByCategory([], t).find((c) => c.type === type);

  return (
    <Box mb={3}>
      <ToolBreadcrumb
        items={[
          { title: 'All Tools', link: '/' },
          {
            title: category?.rawTitle ?? type,
            link: '/categories/' + type
          },
          { title }
        ]}
      />

      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        justifyContent="space-between"
        alignItems={{ xs: 'flex-start', sm: 'flex-start' }}
        spacing={2}
        mt={1.75}
      >
        <Stack direction="row" spacing={1.75} alignItems="flex-start">
          {icon &&
            (() => {
              const accent = getCategoryAccent(
                type,
                theme.palette.mode === 'dark'
              );
              return (
                <Box
                  aria-hidden="true"
                  sx={{
                    width: 48,
                    height: 48,
                    borderRadius: '12px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    bgcolor: accent.bg,
                    color: accent.color,
                    border: `1px solid ${theme.palette.divider}`,
                    flexShrink: 0,
                    mt: 0.25
                  }}
                >
                  <Icon icon={icon} fontSize={24} />
                </Box>
              );
            })()}
          <Box>
            <Stack direction="row" spacing={1} alignItems="center">
              <Typography
                variant="h1"
                sx={{
                  fontSize: 'clamp(1.3rem, 1.1rem + 0.65vw, 1.65rem)',
                  fontWeight: 700,
                  color: 'text.primary',
                  lineHeight: 1.25
                }}
              >
                {title}
              </Typography>
              <Tooltip
                title={
                  bookmarked ? 'Remove from favorites' : 'Add to favorites'
                }
              >
                <IconButton
                  size="small"
                  aria-label={
                    bookmarked ? 'Remove from favorites' : 'Add to favorites'
                  }
                  onClick={() => toggleBookmarked(path)}
                  sx={{
                    color: bookmarked ? 'primary.main' : 'text.secondary',
                    '&:hover': {
                      bgcolor: 'primary.light',
                      color: 'primary.main'
                    }
                  }}
                >
                  <Icon
                    fontSize={20}
                    icon={bookmarked ? 'mdi:star' : 'mdi:star-outline'}
                  />
                </IconButton>
              </Tooltip>
              {compact && (
                <ShareButton
                  variant="icon"
                  path={`/${path.replace(/^\/+/, '')}`}
                  title={title}
                  message={buildToolShareMessage(title, description)}
                />
              )}
            </Stack>

            <Typography
              variant="body2"
              color="text.secondary"
              sx={{
                mt: 0.5,
                fontSize: '0.92rem',
                maxWidth: 740,
                lineHeight: 1.55
              }}
            >
              {description}
            </Typography>
          </Box>
        </Stack>

        {(!compact || examplesVisible) && (
          <Stack direction="row" spacing={1} alignItems="center" flexShrink={0}>
            {!compact && (
              <ShareButton
                path={`/${path.replace(/^\/+/, '')}`}
                title={title}
                message={buildToolShareMessage(title, description)}
              />
            )}{' '}
            {examplesVisible && (
              <Button
                size="small"
                variant="outlined"
                onClick={() =>
                  document
                    .getElementById('examples')
                    ?.scrollIntoView({ behavior: 'smooth' })
                }
                sx={{ flexShrink: 0, textTransform: 'none', fontWeight: 600 }}
              >
                Examples
              </Button>
            )}
          </Stack>
        )}
      </Stack>
    </Box>
  );
}
