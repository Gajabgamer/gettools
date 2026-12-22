import React, { Suspense } from 'react';
import {
  Box,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
  useTheme
} from '@mui/material';
import { Helmet } from 'react-helmet';
import { Link } from 'react-router-dom';
import { Icon } from '@iconify/react';
import ToolBreadcrumb from '@components/ToolBreadcrumb';
import Separator from '@components/Separator';
import Loading from '@components/Loading';
import AdSlot from '@components/ads/AdSlot';
import { USE_CASES, UseCasePage } from '../../data/useCases';
import { getCategoryAccent } from 'config/uiConfig';
import { buildCanonicalUrl, SITE_NAME, SITE_URL } from 'config/siteConfig';

export default function UseCaseLandingPage({ page }: { page: UseCasePage }) {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';
  const accent = getCategoryAccent(page.category, isDark);
  const canonicalUrl = buildCanonicalUrl(`/use-cases/${page.slug}`);
  const ToolComponent = page.component;

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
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
            name: page.title,
            item: canonicalUrl
          }
        ]
      },
      {
        '@type': 'WebApplication',
        name: page.title,
        url: canonicalUrl,
        applicationCategory: 'UtilitiesApplication',
        operatingSystem: 'Any',
        isAccessibleForFree: true,
        offers: {
          '@type': 'Offer',
          price: '0',
          priceCurrency: 'USD'
        },
        description: page.metaDescription,
        provider: {
          '@type': 'Organization',
          name: SITE_NAME,
          url: `${SITE_URL}/`
        }
      },
      {
        '@type': 'FAQPage',
        mainEntity: page.faqs.map((faq) => ({
          '@type': 'Question',
          name: faq.question,
          acceptedAnswer: {
            '@type': 'Answer',
            text: faq.answer
          }
        }))
      }
    ]
  };

  const sameCategory = USE_CASES.filter(
    (u) => u.slug !== page.slug && u.category === page.category
  );
  const otherCategory = USE_CASES.filter(
    (u) => u.slug !== page.slug && u.category !== page.category
  );
  const otherGuides = [...sameCategory, ...otherCategory].slice(0, 4);

  return (
    <Box
      sx={{
        width: '100%',
        maxWidth: 1320,
        mx: 'auto',
        px: { xs: 2, sm: 3, md: 4 },
        py: { xs: 2.5, md: 3.5 }
      }}
    >
      <Helmet>
        <title>{page.metaTitle}</title>
        <meta name="description" content={page.metaDescription} />
        <meta property="og:title" content={page.metaTitle} />
        <meta property="og:description" content={page.metaDescription} />
        <meta property="og:url" content={canonicalUrl} />
        <link rel="canonical" href={canonicalUrl} />
        <script type="application/ld+json">{JSON.stringify(jsonLd)}</script>
      </Helmet>

      <ToolBreadcrumb
        items={[
          { title: 'All Tools', link: '/' },
          { title: 'Guides', link: '/guides' },
          { title: page.title }
        ]}
      />

      <Stack
        direction="row"
        spacing={1.75}
        alignItems="flex-start"
        mt={2}
        mb={3}
      >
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
          <Icon icon={page.icon} fontSize={24} />
        </Box>
        <Box>
          <Typography
            variant="h1"
            sx={{
              fontSize: 'clamp(1.35rem, 1.1rem + 0.7vw, 1.75rem)',
              fontWeight: 700,
              color: 'text.primary',
              lineHeight: 1.25
            }}
          >
            {page.title}
          </Typography>
          <Typography
            variant="body2"
            color="text.secondary"
            sx={{
              mt: 0.75,
              fontSize: '0.9375rem',
              maxWidth: '68ch',
              lineHeight: 1.6
            }}
          >
            {page.intro}
          </Typography>
        </Box>
      </Stack>

      <AdSlot slot="toolTop" variant="banner" />

      {/* Live embedded working tool */}
      <Suspense fallback={<Loading />}>
        <ToolComponent title={page.toolTitle} />
      </Suspense>

      <AdSlot slot="toolBottom" variant="banner" />

      <Separator margin="40px" />

      {/* Unique instructions + reference table */}
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: {
            xs: '1fr',
            lg: 'minmax(0, 1fr) minmax(0, 1.2fr)'
          },
          gap: 3
        }}
      >
        <Paper
          elevation={0}
          sx={{
            p: 3,
            borderRadius: '12px',
            border: `1px solid ${theme.palette.divider}`,
            bgcolor: 'background.paper'
          }}
        >
          <Typography
            component="h2"
            sx={{ fontSize: '1.05rem', fontWeight: 600, mb: 1.75 }}
          >
            How to Use This Tool
          </Typography>
          <Box
            component="ol"
            sx={{ m: 0, pl: 2.5, display: 'grid', gap: 1.25 }}
          >
            {page.steps.map((step, idx) => (
              <Typography
                component="li"
                key={idx}
                variant="body2"
                color="text.secondary"
                sx={{ lineHeight: 1.6 }}
              >
                {step}
              </Typography>
            ))}
          </Box>

          <Typography
            component="h3"
            sx={{ fontSize: '0.9rem', fontWeight: 600, mt: 3, mb: 1.25 }}
          >
            Practical Tips
          </Typography>
          <Box component="ul" sx={{ m: 0, pl: 2.5, display: 'grid', gap: 1 }}>
            {page.tips.map((tip, idx) => (
              <Typography
                component="li"
                key={idx}
                variant="body2"
                color="text.secondary"
                sx={{ lineHeight: 1.55 }}
              >
                {tip}
              </Typography>
            ))}
          </Box>
        </Paper>

        <Paper
          elevation={0}
          sx={{
            p: 3,
            borderRadius: '12px',
            border: `1px solid ${theme.palette.divider}`,
            bgcolor: 'background.paper'
          }}
        >
          <Typography
            component="h2"
            sx={{ fontSize: '1.05rem', fontWeight: 600, mb: 1.75 }}
          >
            {page.tableHeading}
          </Typography>
          <TableContainer>
            <Table size="small" aria-label={page.tableHeading}>
              <TableHead>
                <TableRow>
                  {page.tableHeaders.map((header) => (
                    <TableCell
                      key={header}
                      sx={{
                        fontWeight: 600,
                        fontSize: '0.78rem',
                        color: 'text.primary',
                        borderColor: 'divider'
                      }}
                    >
                      {header}
                    </TableCell>
                  ))}
                </TableRow>
              </TableHead>
              <TableBody>
                {page.tableRows.map((row, idx) => (
                  <TableRow key={idx}>
                    {row.cells.map((cell, cIdx) => (
                      <TableCell
                        key={cIdx}
                        sx={{
                          fontSize: '0.8125rem',
                          color: cIdx === 0 ? 'text.primary' : 'text.secondary',
                          fontWeight: cIdx === 0 ? 500 : 400,
                          borderColor: 'divider'
                        }}
                      >
                        {cell}
                      </TableCell>
                    ))}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        </Paper>
      </Box>

      {/* Visible FAQs (mirrors semantic FAQPage JSON-LD) */}
      <Box component="section" mt={4}>
        <Typography
          component="h2"
          sx={{ fontSize: '1.05rem', fontWeight: 600, mb: 2 }}
        >
          Frequently Asked Questions
        </Typography>
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: { xs: '1fr', md: 'repeat(3, minmax(0, 1fr))' },
            gap: 2
          }}
        >
          {page.faqs.map((faq) => (
            <Paper
              key={faq.question}
              elevation={0}
              sx={{
                p: 2.5,
                borderRadius: '12px',
                border: `1px solid ${theme.palette.divider}`,
                bgcolor: 'background.paper'
              }}
            >
              <Typography
                component="h3"
                sx={{
                  fontSize: '0.9rem',
                  fontWeight: 600,
                  mb: 1,
                  lineHeight: 1.4
                }}
              >
                {faq.question}
              </Typography>
              <Typography
                variant="body2"
                color="text.secondary"
                sx={{ fontSize: '0.825rem', lineHeight: 1.55 }}
              >
                {faq.answer}
              </Typography>
            </Paper>
          ))}
        </Box>
      </Box>

      {/* Internal links (related tools + sibling guides) */}
      <Separator margin="36px" />
      <Stack
        direction={{ xs: 'column', md: 'row' }}
        justifyContent="space-between"
        spacing={3}
        mb={2}
      >
        <Box>
          <Typography
            component="h2"
            sx={{
              fontSize: '0.85rem',
              fontWeight: 600,
              mb: 1.25,
              color: 'text.primary'
            }}
          >
            Related Tools
          </Typography>
          <Stack direction="row" flexWrap="wrap" gap={1.5}>
            {page.relatedLinks.map((item) => (
              <Link
                key={item.path}
                to={item.path}
                style={{
                  fontSize: '0.8125rem',
                  fontWeight: 500,
                  color: accent.color,
                  textDecoration: 'none'
                }}
              >
                {item.label}
              </Link>
            ))}
          </Stack>
        </Box>

        <Box>
          <Typography
            component="h2"
            sx={{
              fontSize: '0.85rem',
              fontWeight: 600,
              mb: 1.25,
              color: 'text.primary'
            }}
          >
            More Guides
          </Typography>
          <Stack direction="row" flexWrap="wrap" gap={1.5}>
            {otherGuides.map((guide) => (
              <Link
                key={guide.slug}
                to={`/use-cases/${guide.slug}`}
                style={{
                  fontSize: '0.8125rem',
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
                fontSize: '0.8125rem',
                fontWeight: 600,
                color: theme.palette.primary.main,
                textDecoration: 'none'
              }}
            >
              View all {USE_CASES.length} guides
            </Link>
          </Stack>
        </Box>
      </Stack>
    </Box>
  );
}
