import { withActivity } from '../../components/experience/activity';
import React, { useState } from 'react';
import {
  Box,
  Button,
  Divider,
  Stack,
  Typography,
  useTheme
} from '@mui/material';
import { Helmet } from 'react-helmet';
import { Link } from 'react-router-dom';
import { Icon } from '@iconify/react';
import ToolBreadcrumb from '@components/ToolBreadcrumb';
import {
  buildCanonicalUrl,
  CONTACT_EMAIL,
  SITE_NAME,
  SITE_URL
} from 'config/siteConfig';
import { INFO_PAGES, InfoPageData } from '../../data/legalPages';

interface InfoPageProps {
  page: InfoPageData;
}

export default function InfoPage({ page }: InfoPageProps) {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';
  const [copied, setCopied] = useState(false);

  const canonicalUrl = buildCanonicalUrl(page.route);

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': page.schemaType,
        name: page.title,
        url: canonicalUrl,
        description: page.metaDescription,
        isPartOf: {
          '@type': 'WebSite',
          name: SITE_NAME,
          url: `${SITE_URL}/`
        }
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
            name: page.navLabel,
            item: canonicalUrl
          }
        ]
      }
    ]
  };

  const handleCopyEmail = async () => {
    try {
      await navigator.clipboard.writeText(CONTACT_EMAIL);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <Box
      sx={{
        maxWidth: 880,
        mx: 'auto',
        px: { xs: 2, sm: 3, md: 4 },
        py: { xs: 3, md: 4 }
      }}
    >
      <Helmet>
        <title>{page.metaTitle}</title>
        <meta name="description" content={page.metaDescription} />
        <link rel="canonical" href={canonicalUrl} />
        <meta property="og:title" content={page.metaTitle} />
        <meta property="og:description" content={page.metaDescription} />
        <script type="application/ld+json">{JSON.stringify(jsonLd)}</script>
      </Helmet>

      <ToolBreadcrumb
        items={[{ title: 'All Tools', link: '/' }, { title: page.navLabel }]}
      />

      <Box mt={2.5} mb={3.5}>
        <Typography
          variant="h1"
          sx={{
            fontSize: 'clamp(1.5rem, 1.25rem + 0.9vw, 2rem)',
            fontWeight: 700,
            color: 'text.primary',
            lineHeight: 1.2,
            mb: 1
          }}
        >
          {page.title}
        </Typography>
        <Typography
          variant="body1"
          color="text.secondary"
          sx={{ fontSize: '0.975rem', lineHeight: 1.6, maxWidth: '65ch' }}
        >
          {page.subtitle}
        </Typography>
        {page.lastUpdated && (
          <Typography
            variant="caption"
            color="text.secondary"
            sx={{ display: 'block', mt: 1.25 }}
          >
            Last updated: {page.lastUpdated}
          </Typography>
        )}
      </Box>

      {page.slug === 'contact' && (
        <Box
          sx={{
            p: { xs: 2.25, sm: 3 },
            mb: 3,
            borderRadius: '12px',
            bgcolor: 'background.paper',
            border: `1px solid ${theme.palette.divider}`
          }}
        >
          <Stack
            direction={{ xs: 'column', sm: 'row' }}
            spacing={2}
            alignItems={{ xs: 'flex-start', sm: 'center' }}
            justifyContent="space-between"
          >
            <Stack direction="row" spacing={1.5} alignItems="center">
              <Box
                aria-hidden="true"
                sx={{
                  width: 42,
                  height: 42,
                  borderRadius: '10px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  bgcolor: isDark
                    ? 'rgba(133, 150, 245, 0.14)'
                    : 'rgba(77, 97, 218, 0.1)',
                  color: 'primary.main',
                  flexShrink: 0
                }}
              >
                <Icon icon="lucide:mail" fontSize={20} />
              </Box>
              <Box>
                <Typography
                  variant="caption"
                  color="text.secondary"
                  sx={{ display: 'block', lineHeight: 1.3 }}
                >
                  Direct email
                </Typography>
                <Typography
                  component="a"
                  href={`mailto:${CONTACT_EMAIL}`}
                  sx={{
                    fontWeight: 600,
                    fontSize: '1rem',
                    color: 'primary.main',
                    textDecoration: 'none',
                    '&:hover': { textDecoration: 'underline' }
                  }}
                >
                  {CONTACT_EMAIL}
                </Typography>
              </Box>
            </Stack>

            <Stack direction="row" spacing={1.25}>
              <Button
                variant="contained"
                size="small"
                component="a"
                href={`mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(
                  'Toolso.me Feedback'
                )}`}
                startIcon={<Icon icon="lucide:send" fontSize={15} />}
                sx={{
                  textTransform: 'none',
                  fontWeight: 600,
                  boxShadow: 'none'
                }}
              >
                Send Email
              </Button>
              <Button
                variant="outlined"
                size="small"
                onClick={withActivity(handleCopyEmail)}
                startIcon={
                  <Icon
                    icon={copied ? 'lucide:check' : 'lucide:copy'}
                    fontSize={15}
                  />
                }
                sx={{ textTransform: 'none', fontWeight: 500 }}
              >
                {copied ? 'Copied' : 'Copy'}
              </Button>
            </Stack>
          </Stack>
        </Box>
      )}

      <Box
        sx={{
          p: { xs: 2.25, sm: 3.5 },
          borderRadius: '12px',
          bgcolor: 'background.paper',
          border: `1px solid ${theme.palette.divider}`
        }}
      >
        <Stack spacing={3.25} divider={<Divider />}>
          {page.sections.map((section) => (
            <Box component="section" key={section.heading}>
              <Typography
                variant="h2"
                sx={{
                  fontSize: '1.1rem',
                  fontWeight: 600,
                  color: 'text.primary',
                  mb: 1.25,
                  lineHeight: 1.35
                }}
              >
                {section.heading}
              </Typography>

              {section.paragraphs?.map((paragraph, idx) => (
                <Typography
                  key={idx}
                  variant="body2"
                  color="text.secondary"
                  sx={{
                    fontSize: '0.925rem',
                    lineHeight: 1.7,
                    mb:
                      idx < section.paragraphs!.length - 1 ||
                      section.bullets?.length ||
                      section.links?.length
                        ? 1.25
                        : 0
                  }}
                >
                  {paragraph}
                </Typography>
              ))}

              {section.bullets && section.bullets.length > 0 && (
                <Box
                  component="ul"
                  sx={{
                    m: 0,
                    pl: 2.5,
                    mb: section.links?.length ? 1.5 : 0,
                    color: 'text.secondary',
                    fontSize: '0.925rem',
                    lineHeight: 1.7
                  }}
                >
                  {section.bullets.map((item, idx) => (
                    <Box component="li" key={idx} sx={{ mb: 0.5 }}>
                      {item}
                    </Box>
                  ))}
                </Box>
              )}

              {section.links && section.links.length > 0 && (
                <Stack direction="row" flexWrap="wrap" gap={2} mt={0.5}>
                  {section.links.map((item) =>
                    item.external ? (
                      <Typography
                        key={item.href}
                        component="a"
                        href={item.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        sx={{
                          fontSize: '0.875rem',
                          fontWeight: 500,
                          color: 'primary.main',
                          textDecoration: 'none',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 0.5,
                          '&:hover': { textDecoration: 'underline' }
                        }}
                      >
                        {item.label}
                        <Icon icon="lucide:external-link" fontSize={14} />
                      </Typography>
                    ) : (
                      <Typography
                        key={item.href}
                        component={Link}
                        to={item.href}
                        sx={{
                          fontSize: '0.875rem',
                          fontWeight: 500,
                          color: 'primary.main',
                          textDecoration: 'none',
                          '&:hover': { textDecoration: 'underline' }
                        }}
                      >
                        {item.label}
                      </Typography>
                    )
                  )}
                </Stack>
              )}
            </Box>
          ))}
        </Stack>
      </Box>

      {/* Sibling info page navigation */}
      <Stack
        direction="row"
        flexWrap="wrap"
        gap={2}
        alignItems="center"
        justifyContent="center"
        mt={3}
      >
        {INFO_PAGES.filter((p) => p.slug !== page.slug).map((item) => (
          <Typography
            key={item.slug}
            component={Link}
            to={item.route}
            variant="caption"
            sx={{
              color: 'text.secondary',
              textDecoration: 'none',
              fontWeight: 500,
              '&:hover': { color: 'primary.main', textDecoration: 'underline' }
            }}
          >
            {item.navLabel}
          </Typography>
        ))}
      </Stack>
    </Box>
  );
}
