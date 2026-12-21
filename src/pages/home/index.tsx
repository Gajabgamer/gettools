import React, { useEffect, useMemo, useState } from 'react';
import { Box, Grid, Stack, Typography, useTheme } from '@mui/material';
import { Helmet } from 'react-helmet';
import { useTranslation } from 'react-i18next';
import { getToolsByCategory, tools } from '@tools/index';
import { validNamespaces } from '../../i18n';
import ToolCard from '@components/allTools/ToolCard';
import {
  BOOKMARKS_UPDATED_EVENT,
  getBookmarkedToolPaths
} from '@utils/bookmark';
import { Icon } from '@iconify/react';
import { Link } from 'react-router-dom';
import AdSlot from '@components/ads/AdSlot';
import { getCategoryAccent } from 'config/uiConfig';
import { buildHomepageJsonLd, SITE_URL } from 'config/siteConfig';

export default function Home() {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';
  const { t } = useTranslation(validNamespaces);
  const [bookmarks, setBookmarks] = useState<string[]>(() =>
    getBookmarkedToolPaths()
  );

  useEffect(() => {
    const sync = () => setBookmarks(getBookmarkedToolPaths());
    window.addEventListener(BOOKMARKS_UPDATED_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(BOOKMARKS_UPDATED_EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  const categories = useMemo(() => getToolsByCategory([], t), [t]);

  const favoriteTools = useMemo(() => {
    const byPath = new Map(tools.map((item) => [item.path, item]));
    return bookmarks
      .map((path) => byPath.get(path))
      .filter((item): item is (typeof tools)[number] => Boolean(item));
  }, [bookmarks]);

  return (
    <Box
      sx={{
        maxWidth: 1200,
        mx: 'auto',
        px: { xs: 2, sm: 3, md: 4 },
        py: { xs: 3, md: 4 }
      }}
    >
      <Helmet>
        <title>GetTools | Free Browser Utilities</title>
        <meta
          name="description"
          content="Free browser tools for images, PDFs, video, audio, text, JSON, CSV, numbers, and dates. Files stay on your device."
        />
        <link rel="canonical" href={`${SITE_URL}/`} />
        <script type="application/ld+json">
          {JSON.stringify(buildHomepageJsonLd())}
        </script>
      </Helmet>

      {/* Clean, direct header */}
      <Box mb={3.5}>
        <Typography
          variant="h1"
          sx={{
            fontSize: 'clamp(1.45rem, 1.2rem + 0.8vw, 1.85rem)',
            fontWeight: 700,
            color: 'text.primary',
            lineHeight: 1.2,
            mb: 0.75
          }}
        >
          All Tools
        </Typography>
        <Typography
          variant="body2"
          color="text.secondary"
          sx={{ fontSize: '0.9rem', maxWidth: '60ch' }}
        >
          {tools.length} free browser utilities for images, PDFs, media, text,
          and data. Files stay on your device.
        </Typography>
      </Box>

      <AdSlot slot="homeTop" />

      {/* Favorites section (shown only once user stars tools) */}
      {favoriteTools.length > 0 && (
        <Box component="section" mb={5}>
          <Stack direction="row" spacing={1} alignItems="center" mb={1.75}>
            <Icon
              icon="lucide:star"
              fontSize={18}
              style={{ color: theme.palette.primary.main }}
            />
            <Typography variant="h2" sx={{ fontSize: '1rem', fontWeight: 600 }}>
              Favorites
            </Typography>
          </Stack>
          <Grid container spacing={2}>
            {favoriteTools.map((tool) => (
              <Grid item xs={12} sm={6} lg={4} xl={3} key={`fav-${tool.path}`}>
                <ToolCard
                  title={t(tool.name) as any}
                  description={t(tool.shortDescription) as any}
                  link={`/${tool.path}`}
                  icon={tool.icon}
                  category={tool.type}
                />
              </Grid>
            ))}
          </Grid>
        </Box>
      )}

      {/* Clean category sections */}
      <Stack spacing={5}>
        {categories.map((category) => {
          const accent = getCategoryAccent(category.type, isDark);
          return (
            <Box component="section" key={category.type}>
              <Stack
                direction="row"
                justifyContent="space-between"
                alignItems="center"
                mb={1.75}
              >
                <Stack direction="row" spacing={1} alignItems="center">
                  <Icon
                    icon={category.icon}
                    fontSize={19}
                    style={{ color: accent.color }}
                  />
                  <Typography
                    variant="h2"
                    sx={{
                      fontSize: '1rem',
                      fontWeight: 600,
                      color: 'text.primary'
                    }}
                  >
                    {category.rawTitle}
                  </Typography>
                  <Typography
                    variant="caption"
                    sx={{
                      color: 'text.secondary',
                      fontFamily: "'JetBrains Mono', monospace"
                    }}
                  >
                    {category.tools.length}
                  </Typography>
                </Stack>

                <Link
                  to={`/categories/${category.type}`}
                  style={{
                    fontSize: '0.8125rem',
                    fontWeight: 500,
                    color: accent.color,
                    textDecoration: 'none'
                  }}
                >
                  View all
                </Link>
              </Stack>

              <Grid container spacing={2}>
                {category.tools.map((tool) => (
                  <Grid
                    item
                    xs={12}
                    sm={6}
                    lg={4}
                    xl={3}
                    key={`${category.type}-${tool.path}`}
                  >
                    <ToolCard
                      title={t(tool.name) as any}
                      description={t(tool.shortDescription) as any}
                      link={`/${tool.path}`}
                      icon={tool.icon}
                      category={category.type}
                    />
                  </Grid>
                ))}
              </Grid>
            </Box>
          );
        })}
      </Stack>
    </Box>
  );
}
