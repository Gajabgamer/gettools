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
import { FEATURED_TOOLS } from 'config/featuredTools';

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
    const byPath = new Map<
      string,
      {
        path: string;
        title: string;
        description: string;
        icon: (typeof tools)[number]['icon'] | string;
        category: string;
        badge?: string;
      }
    >();
    for (const item of FEATURED_TOOLS) {
      byPath.set(item.path, {
        path: item.path,
        title: item.name,
        description: item.shortDescription,
        icon: item.icon,
        category: item.category,
        badge: item.badge
      });
    }
    for (const item of tools) {
      byPath.set(item.path, {
        path: item.path,
        title: t(item.name) as string,
        description: t(item.shortDescription) as string,
        icon: item.icon,
        category: item.type
      });
    }
    return bookmarks
      .map((path) => byPath.get(path))
      .filter((item): item is NonNullable<typeof item> => Boolean(item));
  }, [bookmarks, t]);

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
        <title>
          Toolsome | Free Online Tools for Images, PDF, Audio and More
        </title>
        <meta
          name="description"
          content="Resize images, merge PDFs, trim audio and format JSON in your browser. Explore free tools, step-by-step guides and a temporary clipboard for sharing across devices."
        />
        <meta
          property="og:title"
          content="Toolsome | Free Online Tools for Images, PDF, Audio and More"
        />
        <meta
          property="og:description"
          content="Resize images, merge PDFs, trim audio and format JSON in your browser. Explore free tools, step-by-step guides and a temporary clipboard for sharing across devices."
        />
        <link rel="canonical" href={`${SITE_URL}/`} />
        <script type="application/ld+json">
          {JSON.stringify(buildHomepageJsonLd())}
        </script>
      </Helmet>

      <Box mb={3.5}>
        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          alignItems={{ xs: 'flex-start', sm: 'center' }}
          justifyContent="space-between"
          gap={0.75}
          mb={0.75}
        >
          <Typography
            variant="h1"
            sx={{
              fontSize: 'clamp(1.45rem, 1.2rem + 0.8vw, 1.85rem)',
              fontWeight: 700,
              color: 'text.primary',
              lineHeight: 1.2
            }}
          >
            All Tools
          </Typography>
          <Typography
            component="p"
            sx={{
              display: 'flex',
              alignItems: 'center',
              gap: 0.9,
              fontSize: { xs: '1rem', sm: '1.125rem' },
              fontWeight: 800,
              letterSpacing: '-0.03em',
              lineHeight: 1.35,
              color: 'text.primary'
            }}
          >
            <Box
              component="img"
              src="/toolsome-extension.svg"
              alt=""
              sx={{ width: '1.9em', height: 'auto' }}
            />
            <span>
              toolso
              <Box component="span" sx={{ color: 'primary.main' }}>
                .me
              </Box>{' '}
              <Box
                component="span"
                sx={{ color: 'text.secondary', fontWeight: 500 }}
              >
                is
              </Box>{' '}
              awesome
            </span>
          </Typography>
        </Stack>
        <Typography
          variant="body2"
          color="text.secondary"
          sx={{ fontSize: '0.9rem', maxWidth: '68ch' }}
        >
          {tools.length} free browser utilities, plus Online Clipboard and 11
          lightweight browser extensions.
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
                  title={tool.title as any}
                  description={tool.description as any}
                  link={`/${tool.path}`}
                  icon={tool.icon}
                  category={tool.category}
                  badge={tool.badge}
                />
              </Grid>
            ))}
          </Grid>
        </Box>
      )}

      {/* Featured cross-device utility & extensions */}
      {FEATURED_TOOLS.length > 0 && (
        <Box component="section" mb={5}>
          <Stack direction="row" spacing={1} alignItems="center" mb={1.75}>
            <Icon
              icon="lucide:sparkles"
              fontSize={19}
              style={{ color: theme.palette.primary.main }}
            />
            <Typography
              variant="h2"
              sx={{
                fontSize: '1rem',
                fontWeight: 600,
                color: 'text.primary'
              }}
            >
              Featured
            </Typography>
          </Stack>
          <Grid container spacing={2}>
            {FEATURED_TOOLS.map((tool) => (
              <Grid
                item
                xs={12}
                sm={6}
                lg={4}
                xl={3}
                key={`featured-${tool.path}`}
              >
                <ToolCard
                  title={tool.name as any}
                  description={tool.shortDescription as any}
                  link={`/${tool.path}`}
                  icon={tool.icon}
                  category={tool.category}
                  badge={tool.badge}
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

      {/* Platform overview & privacy highlights */}
      <Box component="section" mt={7}>
        <Grid container spacing={2.5}>
          {[
            {
              icon: 'lucide:shield-check',
              title: 'Local browser processing',
              body: 'Images, PDFs, audio, video, JSON, CSV, and text utilities run directly inside your browser using modern WebAssembly and Canvas APIs. Your files never pass through a remote upload queue.'
            },
            {
              icon: 'lucide:zap',
              title: 'Built for fast daily work',
              body: 'Open any tool directly with no account creation, no email wall, and no watermarked exports. Star your frequent utilities or press Ctrl+K to jump straight to what you need.'
            },
            {
              icon: 'lucide:book-open',
              title: 'Guides, extensions, and notes',
              body: 'Pair every utility with step by step how to guides, 11 lightweight Manifest V3 browser extensions, an encrypted Online Clipboard, and practical developer articles.'
            }
          ].map((item) => (
            <Grid item xs={12} md={4} key={item.title}>
              <Box
                sx={{
                  p: 2.5,
                  height: '100%',
                  borderRadius: '12px',
                  bgcolor: 'background.paper',
                  border: `1px solid ${theme.palette.divider}`
                }}
              >
                <Icon
                  icon={item.icon}
                  fontSize={20}
                  style={{
                    color: theme.palette.primary.main,
                    marginBottom: 10
                  }}
                />
                <Typography
                  variant="h2"
                  sx={{ fontSize: '0.98rem', fontWeight: 700, mb: 0.75 }}
                >
                  {item.title}
                </Typography>
                <Typography
                  variant="body2"
                  color="text.secondary"
                  sx={{ lineHeight: 1.65, fontSize: '0.86rem' }}
                >
                  {item.body}
                </Typography>
              </Box>
            </Grid>
          ))}
        </Grid>
      </Box>
    </Box>
  );
}
