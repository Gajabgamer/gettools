import React, { useMemo } from 'react';
import { Box, Grid, Stack, Typography, useTheme } from '@mui/material';
import { Helmet } from 'react-helmet';
import { Link } from 'react-router-dom';
import { Icon } from '@iconify/react';
import ToolBreadcrumb from '@components/ToolBreadcrumb';
import { USE_CASES } from '../../data/useCases';
import { getCategoryAccent } from 'config/uiConfig';
import { buildCanonicalUrl, SITE_URL } from 'config/siteConfig';

const CATEGORY_LABELS: Record<string, string> = {
  transfer: 'Online Clipboard & Transfer Guides',
  'image-generic': 'Image & Photo Guides',
  png: 'PNG & Transparency Guides',
  pdf: 'PDF Guides',
  video: 'Video Guides',
  audio: 'Audio Guides',
  json: 'JSON & Data Guides',
  string: 'Text & List Guides',
  time: 'Time & Timestamp Guides'
};

const CATEGORY_ORDER = [
  'transfer',
  'image-generic',
  'png',
  'pdf',
  'video',
  'audio',
  'json',
  'string',
  'time'
];

export default function GuidesPage() {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';
  const canonicalUrl = buildCanonicalUrl('/guides');

  const grouped = useMemo(() => {
    const map = new Map<string, typeof USE_CASES>();
    for (const guide of USE_CASES) {
      const list = map.get(guide.category) ?? [];
      list.push(guide);
      map.set(guide.category, list);
    }
    return CATEGORY_ORDER.filter((cat) => map.has(cat)).map((cat) => ({
      category: cat,
      label: CATEGORY_LABELS[cat] ?? cat,
      guides: map.get(cat)!
    }));
  }, []);

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'CollectionPage',
        name: 'Toolso.me Guides',
        url: canonicalUrl,
        description:
          'Step-by-step browser utility guides with live tools, practical reference tables, and FAQs.'
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          {
            '@type': 'ListItem',
            position: 1,
            name: 'All Tools',
            item: `${SITE_URL}/`
          },
          {
            '@type': 'ListItem',
            position: 2,
            name: 'Guides',
            item: canonicalUrl
          }
        ]
      }
    ]
  };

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
        <title>Guides & Use Cases | Toolso.me</title>
        <meta
          name="description"
          content="Practical how-to guides for compressing photos, resizing passport images, merging PDFs privately, running OCR, trimming video, and formatting JSON in your browser."
        />
        <meta property="og:title" content="Guides & Use Cases | Toolso.me" />
        <meta
          property="og:description"
          content="Practical how-to guides for compressing photos, resizing passport images, merging PDFs privately, running OCR, trimming video, and formatting JSON in your browser."
        />
        <link rel="canonical" href={canonicalUrl} />
        <script type="application/ld+json">{JSON.stringify(jsonLd)}</script>
      </Helmet>

      <ToolBreadcrumb
        items={[{ title: 'All Tools', link: '/' }, { title: 'Guides' }]}
      />

      <Box mt={2} mb={4}>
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
          Guides &amp; Use Cases
        </Typography>
        <Typography
          variant="body2"
          color="text.secondary"
          sx={{ fontSize: '0.9rem', maxWidth: '64ch' }}
        >
          {USE_CASES.length} focused guides paired with live browser tools,
          quick reference tables, and FAQs. Every file stays on your device.
        </Typography>
      </Box>

      <Stack spacing={4.5}>
        {grouped.map((section) => {
          const accent = getCategoryAccent(section.category, isDark);
          return (
            <Box component="section" key={section.category}>
              <Typography
                variant="h2"
                sx={{
                  fontSize: '1rem',
                  fontWeight: 600,
                  color: 'text.primary',
                  mb: 1.75
                }}
              >
                {section.label}
              </Typography>

              <Grid container spacing={2}>
                {section.guides.map((guide) => (
                  <Grid item xs={12} sm={6} lg={4} key={guide.slug}>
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
                          'border-color 150ms ease-out, background-color 150ms ease-out',
                        '&:hover': {
                          borderColor: accent.color,
                          bgcolor:
                            theme.palette.mode === 'dark'
                              ? '#1C202B'
                              : '#FAFBFD'
                        }
                      }}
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
                          mb: 1.75,
                          flexShrink: 0
                        }}
                      >
                        <Icon icon={guide.icon} fontSize={20} />
                      </Box>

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
                          to={`/use-cases/${guide.slug}`}
                          className="gt-card-link"
                        >
                          {guide.title}
                        </Link>
                      </Typography>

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
                        {guide.metaDescription}
                      </Typography>
                    </Box>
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
