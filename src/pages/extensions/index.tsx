import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Chip,
  Collapse,
  Grid,
  Paper,
  Stack,
  Typography,
  useTheme
} from '@mui/material';
import { Helmet } from 'react-helmet';
import { Link } from 'react-router-dom';
import { Icon } from '@iconify/react';
import ToolBreadcrumb from '@components/ToolBreadcrumb';
import {
  EXTENSION_GROUPS,
  ExtensionGroup,
  LIVE_EXTENSIONS
} from '../../data/extensions';
import { getCategoryAccent } from 'config/uiConfig';
import { buildCanonicalUrl, CONTACT_EMAIL, SITE_URL } from 'config/siteConfig';

type DownloadCounts = Record<string, number>;

const EXT_FAQS = [
  {
    q: 'Are GetTools extensions safe to install manually?',
    a: 'Yes. Every ZIP contains plain, readable Manifest V3 HTML, CSS, and JavaScript with no obfuscated bundles, no ads, and no <all_urls> permissions. Six of the eleven extensions have zero network permissions and cannot access the internet.'
  },
  {
    q: 'Why manual .zip install instead of the Chrome Web Store?',
    a: 'We are keeping everything free and iterating rapidly during beta before paying for store publishing. Unpacked installation takes under a minute in Chrome, Edge, Brave, Opera, Vivaldi, or Arc.'
  },
  {
    q: 'Will these extensions stay free after beta?',
    a: 'Core local extensions and standard Online Clipboard limits remain free. Optional cloud upgrades such as larger file caps, longer expiry, or saved history may be added later based on real user feedback.'
  }
];

export default function ExtensionsPage() {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';
  const canonicalUrl = buildCanonicalUrl('/extensions');

  const [counts, setCounts] = useState<DownloadCounts | null>(null);
  const [group, setGroup] = useState<'all' | ExtensionGroup>('all');
  const [openPerms, setOpenPerms] = useState<Record<string, boolean>>({});
  const [showInstall, setShowInstall] = useState(true);

  useEffect(() => {
    let active = true;
    fetch('/api/stats/extensions')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (active && data && typeof data.counts === 'object') {
          setCounts(data.counts as DownloadCounts);
        }
      })
      .catch(() => {
        // Live counts populate when deployed on Cloudflare Workers
      });
    return () => {
      active = false;
    };
  }, []);

  const visibleExtensions = useMemo(() => {
    if (group === 'all') return LIVE_EXTENSIONS;
    return LIVE_EXTENSIONS.filter((e) => e.group === group);
  }, [group]);

  const totalDownloads = counts
    ? Object.values(counts).reduce((sum, n) => sum + (Number(n) || 0), 0)
    : null;

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'CollectionPage',
        name: 'GetTools Browser Extensions',
        url: canonicalUrl,
        description:
          'Download 11 lightweight Manifest V3 browser extensions for Chrome, Edge, Brave, and Arc: Online Clipboard, SmartTab, QuickSnap, QuickResize, PlainPaste, CleanRead, QuickCite, SecretScrub, DevLens, PageLens, and MockGen.'
      },
      {
        '@type': 'ItemList',
        name: 'GetTools Manifest V3 Browser Extensions',
        numberOfItems: LIVE_EXTENSIONS.length,
        itemListElement: LIVE_EXTENSIONS.map((ext, idx) => ({
          '@type': 'ListItem',
          position: idx + 1,
          item: {
            '@type': 'SoftwareApplication',
            name: ext.name,
            softwareVersion: ext.version,
            applicationCategory: 'BrowserApplication',
            operatingSystem: 'Chrome, Edge, Brave, Opera, Vivaldi, Arc',
            url: `${SITE_URL}${ext.downloadUrl}`,
            description: ext.tagline,
            isAccessibleForFree: true,
            offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' }
          }
        }))
      },
      {
        '@type': 'FAQPage',
        mainEntity: EXT_FAQS.map((faq) => ({
          '@type': 'Question',
          name: faq.q,
          acceptedAnswer: { '@type': 'Answer', text: faq.a }
        }))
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
            name: 'Extensions',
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
        <title>11 Free Browser Extensions (Manifest V3 ZIPs) | GetTools</title>
        <meta
          name="description"
          content="Download 11 lightweight, fast-execution Manifest V3 browser extensions for Chrome, Edge, Brave, and Arc. No ads, no tracking, free during beta."
        />
        <meta
          property="og:title"
          content="11 Free Browser Extensions (Manifest V3 ZIPs) | GetTools"
        />
        <meta
          property="og:description"
          content="Download 11 lightweight Manifest V3 extensions for Chrome, Edge, Brave, and Arc. Six run 100% offline with zero network permissions."
        />
        <meta property="og:url" content={canonicalUrl} />
        <link rel="canonical" href={canonicalUrl} />
        <script type="application/ld+json">{JSON.stringify(jsonLd)}</script>
      </Helmet>

      <ToolBreadcrumb
        items={[{ title: 'All Tools', link: '/' }, { title: 'Extensions' }]}
      />

      {/* Hero Header */}
      <Box mt={2} mb={2.75}>
        <Stack
          direction="row"
          spacing={1.25}
          alignItems="center"
          flexWrap="wrap"
          mb={1}
        >
          <Typography
            variant="h1"
            sx={{
              fontSize: 'clamp(1.45rem, 1.2rem + 0.8vw, 1.9rem)',
              fontWeight: 700,
              color: 'text.primary',
              lineHeight: 1.2
            }}
          >
            Browser Extensions
          </Typography>
          <Chip
            size="small"
            label="FREE DURING BETA"
            sx={{
              height: 22,
              fontSize: '0.68rem',
              fontWeight: 700,
              letterSpacing: '0.04em',
              bgcolor: isDark
                ? 'rgba(34, 197, 94, 0.16)'
                : 'rgba(22, 163, 74, 0.1)',
              color: isDark ? '#86efac' : '#15803d'
            }}
          />
          {totalDownloads !== null && (
            <Chip
              size="small"
              icon={
                <Icon
                  icon="lucide:download"
                  fontSize={13}
                  style={{ marginLeft: 8 }}
                />
              }
              label={`${totalDownloads.toLocaleString()} total downloads`}
              sx={{
                height: 22,
                fontSize: '0.7rem',
                fontWeight: 600,
                bgcolor: isDark ? '#1E2540' : '#EEF1FD',
                color: 'primary.main'
              }}
            />
          )}
        </Stack>

        <Typography
          variant="body2"
          color="text.secondary"
          sx={{ fontSize: '0.94rem', maxWidth: '70ch', lineHeight: 1.6 }}
        >
          {LIVE_EXTENSIONS.length} tiny Manifest V3 extensions built for fast
          daily work on Chrome, Edge, Brave, Opera, Vivaldi, and Arc. Served
          directly from Cloudflare&apos;s edge CDN — zero ads, zero tracking, no
          &lt;all_urls&gt; permissions.
        </Typography>
      </Box>

      {/* Honest Beta & Future Pricing Note */}
      <Alert
        severity="info"
        icon={<Icon icon="lucide:sparkles" fontSize={20} />}
        sx={{ mb: 2.5 }}
      >
        <strong>Free during beta:</strong> Every extension below is free to
        download and install manually while we gather real feedback. Core local
        features will stay free; optional cloud upgrades (larger file limits,
        longer expiry, saved history) may be added later only after testing with
        real users.
      </Alert>

      {/* Category Filter Pills */}
      <Stack
        direction="row"
        flexWrap="wrap"
        gap={1}
        alignItems="center"
        justifyContent="space-between"
        mb={2.5}
      >
        <Stack direction="row" flexWrap="wrap" gap={1}>
          {EXTENSION_GROUPS.map((g) => {
            const active = group === g.id;
            const count =
              g.id === 'all'
                ? LIVE_EXTENSIONS.length
                : LIVE_EXTENSIONS.filter((e) => e.group === g.id).length;
            return (
              <Button
                key={g.id}
                size="small"
                variant={active ? 'contained' : 'outlined'}
                onClick={() => setGroup(g.id)}
                sx={{
                  textTransform: 'none',
                  fontWeight: 600,
                  boxShadow: 'none',
                  borderRadius: '999px',
                  px: 1.75
                }}
              >
                {g.label} ({count})
              </Button>
            );
          })}
        </Stack>

        <Button
          component="a"
          href={`mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(
            'GetTools Extension Feedback / Idea'
          )}`}
          size="small"
          variant="text"
          startIcon={<Icon icon="lucide:message-square-plus" fontSize={15} />}
          sx={{
            textTransform: 'none',
            fontWeight: 600,
            '& .MuiButton-startIcon': { ml: 0, mr: 0.6 }
          }}
        >
          Request an extension
        </Button>
      </Stack>

      {/* Live Extensions Grid */}
      <Grid container spacing={2.5} mb={4}>
        {visibleExtensions.map((ext) => {
          const accent = getCategoryAccent(ext.accentCategory, isDark);
          const dlCount = counts ? counts[ext.slug] ?? 0 : null;
          const permsOpen = Boolean(openPerms[ext.slug]);

          return (
            <Grid item xs={12} sm={6} lg={4} key={ext.slug}>
              <Paper
                elevation={0}
                sx={{
                  p: 2.5,
                  height: '100%',
                  display: 'flex',
                  flexDirection: 'column',
                  borderRadius: '14px',
                  border: `1px solid ${theme.palette.divider}`,
                  bgcolor: 'background.paper'
                }}
              >
                <Stack
                  direction="row"
                  justifyContent="space-between"
                  alignItems="flex-start"
                  mb={1.5}
                >
                  <Box
                    sx={{
                      width: 42,
                      height: 42,
                      borderRadius: '11px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      bgcolor: accent.bg,
                      color: accent.color,
                      flexShrink: 0
                    }}
                  >
                    <Icon icon={ext.icon} fontSize={21} />
                  </Box>
                  <Stack alignItems="flex-end" spacing={0.4}>
                    {ext.badge && (
                      <Typography
                        variant="caption"
                        sx={{
                          px: 0.85,
                          py: 0.15,
                          borderRadius: '5px',
                          fontSize: '0.62rem',
                          fontWeight: 700,
                          bgcolor: ext.offline
                            ? isDark
                              ? 'rgba(34, 197, 94, 0.16)'
                              : 'rgba(22, 163, 74, 0.1)'
                            : isDark
                              ? 'rgba(133, 150, 245, 0.18)'
                              : 'rgba(77, 97, 218, 0.1)',
                          color: ext.offline
                            ? isDark
                              ? '#86efac'
                              : '#15803d'
                            : 'primary.main'
                        }}
                      >
                        {ext.badge}
                      </Typography>
                    )}
                    <Typography
                      variant="caption"
                      color="text.secondary"
                      sx={{
                        fontFamily: "'JetBrains Mono', monospace",
                        fontSize: '0.7rem'
                      }}
                    >
                      v{ext.version} · {ext.sizeLabel}
                    </Typography>
                  </Stack>
                </Stack>

                <Typography
                  variant="h2"
                  sx={{ fontSize: '1rem', fontWeight: 700, mb: 0.5 }}
                >
                  {ext.name}
                </Typography>

                <Typography
                  variant="body2"
                  color="text.secondary"
                  sx={{ fontSize: '0.82rem', lineHeight: 1.5, mb: 1.5 }}
                >
                  {ext.tagline}
                </Typography>

                <Box
                  component="ul"
                  sx={{
                    m: 0,
                    pl: 2.1,
                    mb: 2,
                    display: 'grid',
                    gap: 0.6,
                    fontSize: '0.78rem',
                    color: 'text.secondary',
                    flex: 1
                  }}
                >
                  {ext.features.map((feat) => (
                    <li key={feat}>{feat}</li>
                  ))}
                </Box>

                <Stack
                  direction="row"
                  justifyContent="space-between"
                  alignItems="center"
                  sx={{
                    py: 0.9,
                    px: 1.15,
                    mb: 1.25,
                    borderRadius: '8px',
                    bgcolor: isDark ? '#101319' : '#F6F7FB',
                    border: `1px solid ${theme.palette.divider}`
                  }}
                >
                  <Stack direction="row" spacing={0.6} alignItems="center">
                    <Icon
                      icon="lucide:shield-check"
                      fontSize={14}
                      style={{ color: theme.palette.primary.main }}
                    />
                    <Typography variant="caption" sx={{ fontWeight: 600 }}>
                      {ext.networkLabel}
                    </Typography>
                  </Stack>
                  {dlCount !== null && (
                    <Typography
                      variant="caption"
                      color="text.secondary"
                      sx={{ fontFamily: "'JetBrains Mono', monospace" }}
                    >
                      {dlCount.toLocaleString()} dl
                    </Typography>
                  )}
                </Stack>

                <Button
                  component="a"
                  href={ext.downloadUrl}
                  download={ext.zipFile}
                  variant="contained"
                  fullWidth
                  onClick={() => {
                    if (counts) {
                      setCounts((prev) =>
                        prev
                          ? { ...prev, [ext.slug]: (prev[ext.slug] ?? 0) + 1 }
                          : prev
                      );
                    }
                  }}
                  startIcon={<Icon icon="lucide:download" fontSize={16} />}
                  sx={{
                    textTransform: 'none',
                    fontWeight: 600,
                    boxShadow: 'none',
                    mb: 0.85,
                    '& .MuiButton-startIcon': { ml: 0, mr: 0.75 }
                  }}
                >
                  Download .zip (Free)
                </Button>

                <Stack
                  direction="row"
                  justifyContent="space-between"
                  alignItems="center"
                >
                  <Button
                    size="small"
                    variant="text"
                    onClick={() =>
                      setOpenPerms((prev) => ({
                        ...prev,
                        [ext.slug]: !prev[ext.slug]
                      }))
                    }
                    sx={{
                      textTransform: 'none',
                      fontSize: '0.74rem',
                      px: 0.5,
                      minHeight: 28
                    }}
                  >
                    {permsOpen ? 'Hide permissions' : 'View permissions'}
                  </Button>
                  {ext.webAppLink && (
                    <Link
                      to={ext.webAppLink.path}
                      style={{
                        fontSize: '0.74rem',
                        fontWeight: 600,
                        color: accent.color,
                        textDecoration: 'none'
                      }}
                    >
                      {ext.webAppLink.label} →
                    </Link>
                  )}
                </Stack>

                <Collapse in={permsOpen}>
                  <Box
                    sx={{
                      mt: 1,
                      pt: 1,
                      borderTop: `1px solid ${theme.palette.divider}`,
                      display: 'grid',
                      gap: 0.55
                    }}
                  >
                    {ext.permissionNotes.map((p) => (
                      <Typography
                        key={p.name}
                        variant="caption"
                        color="text.secondary"
                        sx={{ lineHeight: 1.4 }}
                      >
                        <strong
                          style={{ fontFamily: "'JetBrains Mono', monospace" }}
                        >
                          {p.name}
                        </strong>
                        : {p.reason}
                      </Typography>
                    ))}
                  </Box>
                </Collapse>
              </Paper>
            </Grid>
          );
        })}
      </Grid>

      {/* Manual Install Guide */}
      <Paper
        elevation={0}
        sx={{
          p: { xs: 2.25, sm: 3 },
          borderRadius: '14px',
          border: `1px solid ${theme.palette.divider}`,
          bgcolor: 'background.paper'
        }}
      >
        <Stack
          direction="row"
          justifyContent="space-between"
          alignItems="center"
          mb={showInstall ? 2 : 0}
        >
          <Box>
            <Typography
              variant="h2"
              sx={{ fontSize: '1.05rem', fontWeight: 700 }}
            >
              How to Install Manually (1 Minute, Free)
            </Typography>
            <Typography variant="caption" color="text.secondary">
              Works on Chrome, Edge, Brave, Opera, Vivaldi, and Arc.
            </Typography>
          </Box>
          <Button
            size="small"
            variant="outlined"
            onClick={() => setShowInstall((s) => !s)}
            sx={{ textTransform: 'none', fontWeight: 600 }}
          >
            {showInstall ? 'Hide' : 'Show'}
          </Button>
        </Stack>

        <Collapse in={showInstall}>
          <Grid container spacing={2}>
            {[
              {
                step: 'STEP 1',
                title: 'Extract the ZIP',
                desc: 'Unzip the downloaded file to a folder you plan to keep (for example, Documents/GetTools).'
              },
              {
                step: 'STEP 2',
                title: 'Open Extensions page',
                desc: 'Go to chrome://extensions, edge://extensions, or brave://extensions in your address bar.'
              },
              {
                step: 'STEP 3',
                title: 'Enable Developer mode',
                desc: 'Toggle "Developer mode" ON in the top-right corner of the extensions page.'
              },
              {
                step: 'STEP 4',
                title: 'Load unpacked & pin',
                desc: 'Click "Load unpacked", select the extracted extension folder, then pin it to your toolbar.'
              }
            ].map((item) => (
              <Grid item xs={12} sm={6} md={3} key={item.step}>
                <Box
                  sx={{
                    p: 2,
                    height: '100%',
                    borderRadius: '10px',
                    bgcolor: isDark ? '#101319' : '#F6F7FB',
                    border: `1px solid ${theme.palette.divider}`
                  }}
                >
                  <Typography
                    variant="caption"
                    sx={{ fontWeight: 700, color: 'primary.main' }}
                  >
                    {item.step}
                  </Typography>
                  <Typography
                    variant="subtitle2"
                    sx={{ fontWeight: 600, mt: 0.4, mb: 0.4 }}
                  >
                    {item.title}
                  </Typography>
                  <Typography
                    variant="caption"
                    color="text.secondary"
                    sx={{ lineHeight: 1.5 }}
                  >
                    {item.desc}
                  </Typography>
                </Box>
              </Grid>
            ))}
          </Grid>
        </Collapse>
      </Paper>

      {/* Frequently Asked Questions (mirrors FAQPage JSON-LD) */}
      <Box component="section" mt={4}>
        <Typography
          variant="h2"
          sx={{ fontSize: '1.05rem', fontWeight: 700, mb: 2 }}
        >
          Frequently Asked Questions
        </Typography>
        <Grid container spacing={2}>
          {EXT_FAQS.map((faq) => (
            <Grid item xs={12} md={4} key={faq.q}>
              <Paper
                elevation={0}
                sx={{
                  p: 2.25,
                  height: '100%',
                  borderRadius: '12px',
                  border: `1px solid ${theme.palette.divider}`,
                  bgcolor: 'background.paper'
                }}
              >
                <Typography
                  variant="subtitle2"
                  sx={{ fontWeight: 600, mb: 0.75, lineHeight: 1.4 }}
                >
                  {faq.q}
                </Typography>
                <Typography
                  variant="body2"
                  color="text.secondary"
                  sx={{ fontSize: '0.82rem', lineHeight: 1.55 }}
                >
                  {faq.a}
                </Typography>
              </Paper>
            </Grid>
          ))}
        </Grid>
      </Box>
    </Box>
  );
}
