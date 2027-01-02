import {
  Box,
  Button,
  IconButton,
  Stack,
  Tooltip,
  Typography,
  useTheme
} from '@mui/material';
import ExtensionOffer, { toolOffer } from './ExtensionOffer';
import ToolBreadcrumb from './ToolBreadcrumb';
import { Icon, IconifyIcon } from '@iconify/react';
import { getToolsByCategory } from '@tools/index';
import { useEffect, useLayoutEffect, useState } from 'react';
import {
  BOOKMARKS_UPDATED_EVENT,
  isBookmarked,
  toggleBookmarked
} from '@utils/bookmark';
import { useTranslation } from 'react-i18next';
import { getCategoryAccent } from 'config/uiConfig';
import ShareButton, { buildToolShareMessage } from './ShareButton';

interface ToolHeaderProps {
  compact?: boolean;
  title: string;
  description: string;
  icon?: IconifyIcon | string;
  type: string;
  path: string;
}

export default function ToolHeader({
  compact = false,
  icon,
  title,
  description,
  type,
  path
}: ToolHeaderProps) {
  const theme = useTheme();
  const offer = toolOffer(path);
  const accent = getCategoryAccent(type, theme.palette.mode === 'dark');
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

  useLayoutEffect(() => {
    setExamplesVisible(Boolean(document.getElementById('examples')));
  }, [path]);

  const category = getToolsByCategory([], t).find((c) => c.type === type);

  const actions = (
    <Stack
      direction="row"
      alignItems="center"
      justifyContent="center"
      useFlexGap
      flexWrap="wrap"
      gap={1}
    >
      <Tooltip
        title={bookmarked ? 'Remove from favorites' : 'Add to favorites'}
      >
        <IconButton
          size="small"
          aria-label={bookmarked ? 'Remove from favorites' : 'Add to favorites'}
          onClick={() => toggleBookmarked(path)}
          sx={{
            width: 30,
            height: 30,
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
      <ShareButton
        label="Share tool"
        variant={compact ? 'icon' : 'outlined'}
        path={`/${path.replace(/^\/+/, '')}`}
        title={title}
        message={
          compact ? description : buildToolShareMessage(title, description)
        }
      />
      {offer && <ExtensionOffer slug={offer} />}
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
  );
  const breadcrumbs = (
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
  );
  if (compact)
    return (
      <Stack
        direction="row"
        alignItems="center"
        justifyContent="space-between"
        spacing={1}
        mt={1.5}
      >
        {breadcrumbs}
        {actions}
      </Stack>
    );
  return (
    <Box mb={3}>
      {breadcrumbs}
      <Box textAlign="center" mt={2} sx={{ overflowWrap: 'anywhere' }}>
        {icon && (
          <Box
            aria-hidden="true"
            sx={{
              mx: 'auto',
              mb: 1,
              width: 40,
              height: 40,
              display: 'grid',
              placeItems: 'center',
              borderRadius: '12px',
              bgcolor: accent.bg,
              color: accent.color,
              border: 1,
              borderColor: 'divider'
            }}
          >
            <Icon icon={icon} fontSize={22} />
          </Box>
        )}
        <Typography
          variant="h1"
          sx={{
            fontSize: 'clamp(1.5rem, 1.2rem + 1vw, 2.05rem)',
            fontWeight: 700,
            color: 'text.primary',
            lineHeight: 1.2,
            mb: 0.75,
            textWrap: 'balance'
          }}
        >
          {title}
        </Typography>
        <Typography
          variant="body2"
          color="text.secondary"
          sx={{
            fontSize: '0.94rem',
            maxWidth: '52ch',
            mx: 'auto',
            mb: 1.25,
            textWrap: 'balance'
          }}
        >
          {description}
        </Typography>
        {actions}
      </Box>
    </Box>
  );
}
