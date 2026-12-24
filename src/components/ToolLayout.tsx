import toolTitles from '../config/toolTitles.json';
import { Box, Grid, Stack, Typography, useTheme } from '@mui/material';
import React, { ReactNode } from 'react';
import { Helmet } from 'react-helmet';
import { Link } from 'react-router-dom';
import ToolHeader from './ToolHeader';
import Separator from './Separator';
import { getToolsByCategory } from '@tools/index';
import { getI18nNamespaceFromToolCategory } from '../utils/string';
import { Icon, IconifyIcon } from '@iconify/react';
import { useTranslation } from 'react-i18next';
import { ToolCategory } from '@tools/defineTool';
import { FullI18nKey } from '../i18n';
import AdSlot from './ads/AdSlot';
import ToolGuideSection from './ToolGuideSection';
import { adsConfig } from 'config/adsConfig';
import { getCategoryAccent } from 'config/uiConfig';
import { buildCanonicalUrl, SITE_URL } from 'config/siteConfig';
import { getToolDocumentation } from '../data/toolGuideContent';

export default function ToolLayout({
  children,
  icon,
  i18n,
  type,
  fullPath
}: {
  icon?: IconifyIcon | string;
  type: ToolCategory;
  fullPath: string;
  children: ReactNode;
  i18n?: {
    name: FullI18nKey;
    description: FullI18nKey;
    shortDescription: FullI18nKey;
  };
}) {
  const theme = useTheme();
  const { t } = useTranslation([
    'translation',
    getI18nNamespaceFromToolCategory(type)
  ]);

  //@ts-ignore
  const toolTitle: string = t(i18n.name);
  //@ts-ignore
  const toolDescription: string = t(i18n.description);

  const category = getToolsByCategory([], t).find((c) => c.type === type);
  const relatedTools =
    category?.tools.filter((tool) => t(tool.name) !== toolTitle).slice(0, 4) ??
    [];

  const showRails = adsConfig.provider !== 'none' || adsConfig.showPlaceholders;

  const canonicalUrl = buildCanonicalUrl(fullPath);
  const titles: Record<string, string> = toolTitles;
  const pageTitle = `${
    titles[new URL(canonicalUrl).pathname] || toolTitle
  } | Toolso.me`;
  const cleanFullPath = fullPath.replace(/^\/+/, '');
  const toolSlug = cleanFullPath.startsWith(`${type}/`)
    ? cleanFullPath.slice(type.length + 1)
    : cleanFullPath;
  const toolDoc = getToolDocumentation({
    category: type,
    slug: toolSlug,
    title: toolTitle,
    description: toolDescription
  });
  const toolJsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebApplication',
        '@id': `${canonicalUrl}#app`,
        name: toolTitle,
        url: canonicalUrl,
        applicationCategory: 'UtilitiesApplication',
        operatingSystem: 'Any',
        isAccessibleForFree: true,
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
        description: toolDescription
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
            name: category?.rawTitle || type,
            item: `${SITE_URL}/categories/${type}`
          },
          {
            '@type': 'ListItem',
            position: 3,
            name: toolTitle,
            item: canonicalUrl
          }
        ]
      },
      {
        '@type': 'HowTo',
        name: `How to use ${toolTitle}`,
        description: toolDescription,
        step: toolDoc.steps.map((text, idx) => ({
          '@type': 'HowToStep',
          position: idx + 1,
          text
        }))
      },
      {
        '@type': 'FAQPage',
        mainEntity: toolDoc.faqs.map((faq) => ({
          '@type': 'Question',
          name: faq.question,
          acceptedAnswer: { '@type': 'Answer', text: faq.answer }
        }))
      }
    ]
  };

  return (
    <Box
      sx={{
        width: '100%',
        px: { xs: 2, sm: 3, md: 3.5 },
        py: { xs: 2.5, md: 3.5 },
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'flex-start',
        gap: { lg: 3 }
      }}
    >
      <Helmet>
        <title>{pageTitle}</title>
        <meta name="description" content={toolDescription} />
        <meta property="og:title" content={pageTitle} />
        <meta property="og:description" content={toolDescription} />
        <link rel="canonical" href={canonicalUrl} />
        <script type="application/ld+json">{JSON.stringify(toolJsonLd)}</script>
      </Helmet>

      {/* Optional left ad rail (visible on wide desktop screens when ads enabled) */}
      {showRails && (
        <Box sx={{ display: { xs: 'none', xl: 'block' }, flexShrink: 0 }}>
          <AdSlot slot="railLeft" variant="rail" />
        </Box>
      )}

      {/* Focused main tool workspace */}
      <Box
        sx={{
          width: '100%',
          maxWidth: showRails ? 1160 : 1320,
          minWidth: 0
        }}
      >
        <ToolHeader
          title={toolTitle}
          description={toolDescription}
          icon={icon}
          type={type}
          path={fullPath}
        />

        <AdSlot slot="toolTop" variant="banner" />

        <Box>{children}</Box>

        <AdSlot slot="toolBottom" variant="banner" />

        <ToolGuideSection
          category={type}
          slug={toolSlug}
          title={toolTitle}
          description={toolDescription}
        />

        {relatedTools.length > 0 && (
          <>
            <Separator backgroundColor={theme.palette.divider} margin="36px" />
            <Box component="section" mb={2}>
              <Stack
                direction="row"
                justifyContent="space-between"
                alignItems="center"
                mb={1.5}
              >
                <Typography
                  variant="h2"
                  sx={{ fontSize: '0.95rem', fontWeight: 600 }}
                >
                  Related Tools
                </Typography>
                {category && (
                  <Link
                    to={`/categories/${category.type}`}
                    style={{
                      fontSize: '0.8125rem',
                      fontWeight: 500,
                      color: theme.palette.primary.main,
                      textDecoration: 'none'
                    }}
                  >
                    All {category.rawTitle}
                  </Link>
                )}
              </Stack>

              <Grid container spacing={1.5}>
                {relatedTools.map((tool) => {
                  const accent = getCategoryAccent(
                    tool.type,
                    theme.palette.mode === 'dark'
                  );
                  return (
                    <Grid item xs={12} sm={6} md={3} key={tool.path}>
                      <Link
                        to={`/${tool.path}`}
                        style={{ textDecoration: 'none', display: 'block' }}
                      >
                        <Box
                          sx={{
                            p: 1.5,
                            borderRadius: '10px',
                            bgcolor: 'background.paper',
                            border: `1px solid ${theme.palette.divider}`,
                            display: 'flex',
                            alignItems: 'center',
                            gap: 1.25,
                            transition:
                              'border-color 150ms ease-out, background-color 150ms ease-out',
                            '&:hover': {
                              borderColor: accent.color,
                              bgcolor: 'background.lightSecondary'
                            }
                          }}
                        >
                          <Box
                            sx={{
                              width: 32,
                              height: 32,
                              borderRadius: '8px',
                              bgcolor: accent.bg,
                              color: accent.color,
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              flexShrink: 0
                            }}
                          >
                            <Icon icon={tool.icon} fontSize={16} />
                          </Box>
                          <Typography
                            variant="body2"
                            fontWeight={500}
                            color="text.primary"
                            noWrap
                          >
                            {t(tool.name)}
                          </Typography>
                        </Box>
                      </Link>
                    </Grid>
                  );
                })}
              </Grid>
            </Box>
          </>
        )}
      </Box>

      {/* Optional right ad rail (visible on wide desktop screens when ads enabled) */}
      {showRails && (
        <Box sx={{ display: { xs: 'none', xl: 'block' }, flexShrink: 0 }}>
          <AdSlot slot="railRight" variant="rail" />
        </Box>
      )}
    </Box>
  );
}
