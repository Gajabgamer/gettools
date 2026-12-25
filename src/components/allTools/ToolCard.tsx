import { Box, IconButton, Stack, Typography, useTheme } from '@mui/material';
import { ToolCardProps } from './AllTools';
import { Link } from 'react-router-dom';
import { Icon } from '@iconify/react';
import { useEffect, useState } from 'react';
import {
  BOOKMARKS_UPDATED_EVENT,
  isBookmarked,
  toggleBookmarked
} from '@utils/bookmark';
import { getCategoryAccent } from 'config/uiConfig';

export default function ToolCard({
  title,
  description,
  link,
  icon,
  category,
  badge
}: ToolCardProps) {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';
  const accent = getCategoryAccent(category, isDark);
  const toolPath = link.replace(/^\/+/, '');
  const [saved, setSaved] = useState<boolean>(() => isBookmarked(toolPath));

  useEffect(() => {
    const sync = () => setSaved(isBookmarked(toolPath));
    window.addEventListener(BOOKMARKS_UPDATED_EVENT, sync);
    return () => window.removeEventListener(BOOKMARKS_UPDATED_EVENT, sync);
  }, [toolPath]);

  return (
    <Box
      component="article"
      className="gt-card"
      sx={{
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        p: 2.5,
        borderRadius: '12px',
        bgcolor: 'background.paper',
        border: `1px solid ${theme.palette.divider}`,
        transition:
          'border-color 150ms ease-out, background-color 150ms ease-out, transform 150ms ease-out',
        '&:hover': {
          borderColor: accent.color,
          bgcolor: theme.palette.mode === 'dark' ? '#1C202B' : '#FAFBFD'
        }
      }}
    >
      {/* Top row: crisp 40x40 colored studio icon tile + independent star action */}
      <Stack
        direction="row"
        justifyContent="space-between"
        alignItems="flex-start"
        spacing={1}
        mb={1.75}
      >
        <Box
          aria-hidden="true"
          sx={{
            width: 40,
            height: 40,
            borderRadius: '10px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            bgcolor: accent.bg,
            color: accent.color,
            flexShrink: 0
          }}
        >
          <Icon icon={icon} fontSize={20} />
        </Box>

        <Stack direction="row" spacing={0.5} alignItems="center">
          {badge && (
            <Typography
              variant="caption"
              sx={{
                px: 0.75,
                py: 0.15,
                borderRadius: '4px',
                fontSize: '0.64rem',
                fontWeight: 700,
                lineHeight: 1.4,
                bgcolor: isDark
                  ? 'rgba(133, 150, 245, 0.18)'
                  : 'rgba(77, 97, 218, 0.1)',
                color: 'primary.main'
              }}
            >
              {badge}
            </Typography>
          )}
          <IconButton
            size="small"
            className="gt-icon-btn"
            aria-label={
              saved
                ? `Remove ${title} from favorites`
                : `Add ${title} to favorites`
            }
            onClick={() => toggleBookmarked(toolPath)}
            sx={{
              p: 0.75,
              mt: -0.5,
              mr: -0.5,
              color: saved ? 'primary.main' : 'text.secondary',
              opacity: saved ? 1 : 0.65,
              transition:
                'opacity 150ms ease-out, color 150ms ease-out, background-color 150ms ease-out',
              '&:hover': {
                opacity: 1,
                color: 'primary.main',
                bgcolor: 'primary.light'
              }
            }}
          >
            <Icon
              icon={saved ? 'mdi:star' : 'mdi:star-outline'}
              fontSize={18}
            />
          </IconButton>
        </Stack>
      </Stack>

      {/* Primary heading link stretches click target across card */}
      <Typography
        variant="h3"
        sx={{
          fontWeight: 600,
          fontSize: '0.9375rem',
          lineHeight: 1.35,
          color: 'text.primary',
          mb: 0.625
        }}
      >
        <Link
          to={link}
          reloadDocument={link === '/tables'}
          className="gt-card-link"
        >
          {title}
        </Link>
      </Typography>

      {/* Supporting copy */}
      <Typography
        component="p"
        sx={{
          m: 0,
          color: 'text.secondary',
          fontSize: '0.8125rem',
          lineHeight: 1.5,
          display: '-webkit-box',
          WebkitLineClamp: 2,
          WebkitBoxOrient: 'vertical',
          overflow: 'hidden'
        }}
      >
        {description}
      </Typography>
    </Box>
  );
}
