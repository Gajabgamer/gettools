import { markDownload } from 'lib/extensionDownload';
import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Chip,
  Dialog,
  DialogContent,
  Divider,
  Grid,
  IconButton,
  Paper,
  Stack,
  Typography,
  useTheme
} from '@mui/material';
import { Helmet } from 'react-helmet';
import { Link, useSearchParams } from 'react-router-dom';
import { Icon } from '@iconify/react';
import ToolBreadcrumb from '@components/ToolBreadcrumb';
import ShareButton, {
  buildExtensionShareMessage
} from '@components/ShareButton';
import {
  EXTENSION_GROUPS,
  ExtensionGroup,
  ExtensionItem,
  LIVE_EXTENSIONS
} from '../../data/extensions';
import { getCategoryAccent } from 'config/uiConfig';
import {
  buildCanonicalUrl,
  CONTACT_EMAIL,
  SITE_NAME,
  SITE_URL
} from 'config/siteConfig';

function productName(name: string) {
  return name.startsWith(SITE_NAME + ' ')
    ? name.slice(SITE_NAME.length + 1)
    : name;
}

function Publisher() {
  return (
    <Typography
      component="span"
      sx={{
        display: 'block',
        color: 'text.secondary',
        fontSize: '0.75rem',
        lineHeight: 1.4
      }}
    >
      By {SITE_NAME}
    </Typography>
  );
}

type DownloadCounts = Record<string, number>;

const EXT_FAQS = [
  {
    q: 'Are Toolso.me extensions safe to install manually?',
    a: 'Yes. Every ZIP contains plain, readable Manifest V3 HTML, CSS, and JavaScript with no obfuscated bundles, no ads, and no <all_urls> permissions. Six of the twelve extensions have zero network permissions and cannot access the internet.'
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

function ExtensionStoreCard({
  ext,
  dlCount,
  isDark,
  onSelect
}: {
  ext: ExtensionItem;
  dlCount: number | null;
  isDark: boolean;
  onSelect: (item: ExtensionItem) => void;
}) {
  const theme = useTheme();
  const accent = getCategoryAccent(ext.accentCategory, isDark);

  return (
    <Box
      component="button"
      type="button"
      onClick={() => onSelect(ext)}
      sx={{
        all: 'unset',
        boxSizing: 'border-box',
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        p: 1.75,
        borderRadius: '18px',
        cursor: 'pointer',
        bgcolor: isDark ? '#181C24' : '#F1F3F8',
        border: `1px solid ${isDark ? '#262C3A' : 'transparent'}`,
        transition:
          'transform 160ms ease, border-color 160ms ease, background-color 160ms ease, box-shadow 160ms ease',
        '&:hover': {
          transform: 'translateY(-2px)',
          borderColor: accent.color,
          bgcolor: isDark ? '#1C212D' : '#FFFFFF',
          boxShadow: isDark
            ? '0 10px 28px rgba(0,0,0,0.35)'
            : '0 10px 24px rgba(15,23,42,0.08)'
        },
        '&:focus-visible': {
          outline: `2px solid ${theme.palette.primary.main}`,
          outlineOffset: 2
        }
      }}
    >
      {/* Visual promo banner (Chrome Web Store style) */}
      <Box
        sx={{
          width: '100%',
          aspectRatio: '16 / 10',
          borderRadius: '12px',
          overflow: 'hidden',
          mb: 1.5,
          bgcolor: isDark ? '#101319' : '#E5E9F2',
          border: `1px solid ${
            isDark ? 'rgba(255,255,255,0.06)' : 'rgba(15,23,42,0.05)'
          }`
        }}
      >
        <img
          src={ext.banner}
          alt={ext.name}
          loading="lazy"
          style={{
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            display: 'block'
          }}
        />
      </Box>

      {/* Single clean title with real toolbar icon */}
      <Stack direction="row" spacing={1} alignItems="center" mb={0.5}>
        <img
          src={`/images/extensions/icons/${ext.slug}.png`}
          alt=""
          width={22}
          height={22}
          loading="lazy"
          style={{ borderRadius: 6, flexShrink: 0, display: 'block' }}
        />
        <Box sx={{ minWidth: 0 }}>
          <Typography
            component="h3"
            sx={{
              fontSize: '0.96rem',
              fontWeight: 700,
              color: 'text.primary',
              lineHeight: 1.25,
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis'
            }}
          >
            {productName(ext.name)}
          </Typography>
          <Publisher />
        </Box>
      </Stack>

      {/* Compact meta line (honest metadata — no fake star ratings) */}
      <Stack
        direction="row"
        spacing={0.75}
        alignItems="center"
        sx={{ mb: 0.75, color: 'text.secondary' }}
      >
        <Typography
          variant="caption"
          sx={{
            fontWeight: 600,
            fontSize: '0.76rem',
            color: ext.offline
              ? isDark
                ? '#86efac'
                : '#15803d'
              : 'primary.main'
          }}
        >
          {ext.offline ? 'Offline' : 'PIN / QR'}
        </Typography>
        <Typography variant="caption" sx={{ fontSize: '0.72rem' }}>
          ·
        </Typography>
        <Typography
          variant="caption"
          sx={{
            fontFamily: "'JetBrains Mono', monospace",
            fontSize: '0.72rem'
          }}
        >
          v{ext.version}
        </Typography>
        {dlCount !== null && dlCount > 0 && (
          <>
            <Typography variant="caption" sx={{ fontSize: '0.72rem' }}>
              ·
            </Typography>
            <Typography
              variant="caption"
              aria-label={`${dlCount.toLocaleString()} downloads`}
              sx={{
                fontSize: '0.72rem',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 0.4
              }}
            >
              <Icon icon="lucide:download" fontSize={13} aria-hidden="true" />
              {dlCount.toLocaleString()}
            </Typography>
          </>
        )}
        <Icon
          icon="lucide:info"
          fontSize={13}
          style={{ marginLeft: 'auto', opacity: 0.65 }}
        />
      </Stack>

      {/* Short 2-line description */}
      <Typography
        component="p"
        sx={{
          m: 0,
          color: 'text.secondary',
          fontSize: '0.82rem',
          lineHeight: 1.48,
          display: '-webkit-box',
          WebkitLineClamp: 2,
          WebkitBoxOrient: 'vertical',
          overflow: 'hidden'
        }}
      >
        {ext.tagline}
      </Typography>
    </Box>
  );
}

export default function ExtensionsPage() {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';
  const canonicalUrl = buildCanonicalUrl('/extensions');

  const [statsRevision, refreshStats] = useState(0);
  const [counts, setCounts] = useState<DownloadCounts | null>(null);
  const [group, setGroup] = useState<'all' | ExtensionGroup>('all');
  const [selected, setSelected] = useState<ExtensionItem | null>(null);
  const [searchParams, setSearchParams] = useSearchParams();

  // Deep-link support: /extensions?ext=online-clipboard opens that modal directly
  useEffect(() => {
    const extSlug = searchParams.get('ext');
    if (extSlug) {
      const match = LIVE_EXTENSIONS.find((item) => item.slug === extSlug);
      if (match) setSelected(match);
    }
  }, [searchParams]);

  const handleCloseModal = () => {
    setSelected(null);
    if (searchParams.has('ext')) {
      const next = new URLSearchParams(searchParams);
      next.delete('ext');
      setSearchParams(next, { replace: true });
    }
  };

  useEffect(() => {
    let active = true;
    fetch('/api/stats/extensions', { cache: 'no-store' })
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
  }, [statsRevision]);

  const sections = useMemo(() => {
    const groups =
      group === 'all'
        ? EXTENSION_GROUPS.filter((g) => g.id !== 'all')
        : EXTENSION_GROUPS.filter((g) => g.id === group);
    return groups.map((g) => ({
      ...g,
      items: LIVE_EXTENSIONS.filter((e) => e.group === g.id)
    }));
  }, [group]);

  const totalDownloads = counts
    ? Object.values(counts).reduce((sum, n) => sum + (Number(n) || 0), 0)
    : null;

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'CollectionPage',
        name: 'Toolso.me Browser Extensions',
        url: canonicalUrl,
        description:
          'Download 12 lightweight Manifest V3 browser extensions for Chrome, Edge, Brave, and Arc: Online Clipboard, Tables, SmartTab, QuickSnap, QuickResize, PlainPaste, CleanRead, QuickCite, SecretScrub, DevLens, PageLens, and MockGen.'
      },
      {
        '@type': 'ItemList',
        name: 'Toolso.me Manifest V3 Browser Extensions',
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
            image: `${SITE_URL}${ext.banner}`,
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
        <title>12 Free Browser Extensions (Manifest V3 ZIPs) | Toolso.me</title>
        <meta
          name="description"
          content="Download 12 lightweight, fast-execution Manifest V3 browser extensions for Chrome, Edge, Brave, and Arc. No ads, no tracking, free during beta."
        />
        <meta
          property="og:title"
          content="12 Free Browser Extensions (Manifest V3 ZIPs) | Toolso.me"
        />
        <meta
          property="og:description"
          content="Download 12 lightweight Manifest V3 extensions for Chrome, Edge, Brave, and Arc. Six run 100% offline with zero network permissions."
        />
        <meta property="og:url" content={canonicalUrl} />
        <link rel="canonical" href={canonicalUrl} />
        <script type="application/ld+json">{JSON.stringify(jsonLd)}</script>
      </Helmet>

      <ToolBreadcrumb
        items={[{ title: 'All Tools', link: '/' }, { title: 'Extensions' }]}
      />

      {/* Lively Store Spotlight Banner (zero bloated text wall) */}
      <Box
        sx={{
          mt: 1.75,
          mb: 3,
          p: { xs: 2.5, sm: 3, md: 3.5 },
          borderRadius: '20px',
          position: 'relative',
          overflow: 'hidden',
          background: isDark
            ? 'linear-gradient(125deg, #1B2240 0%, #242B52 55%, #161B2E 100%)'
            : 'linear-gradient(125deg, #EEF2FF 0%, #E0E7FF 52%, #F5F3FF 100%)',
          border: `1px solid ${isDark ? '#2E3761' : '#D6DDFB'}`,
          display: 'flex',
          flexDirection: { xs: 'column', md: 'row' },
          alignItems: { xs: 'flex-start', md: 'center' },
          justifyContent: 'space-between',
          gap: 3
        }}
      >
        <Box
          sx={{
            width: '100%',
            maxWidth: 520,
            containerType: 'inline-size',
            minWidth: 0,
            position: 'relative',
            zIndex: 1
          }}
        >
          <Stack
            direction="row"
            spacing={1}
            alignItems="center"
            flexWrap="wrap"
            mb={1.25}
          >
            <Chip
              size="small"
              label="FREE BETA"
              sx={{
                height: 22,
                fontSize: '0.67rem',
                fontWeight: 700,
                letterSpacing: '0.05em',
                bgcolor: isDark
                  ? 'rgba(34, 197, 94, 0.2)'
                  : 'rgba(22, 163, 74, 0.12)',
                color: isDark ? '#86efac' : '#15803d'
              }}
            />
            {totalDownloads !== null && totalDownloads > 0 && (
              <Chip
                size="small"
                icon={
                  <Icon
                    icon="lucide:download"
                    fontSize={12}
                    style={{ marginLeft: 8 }}
                  />
                }
                label={`${totalDownloads.toLocaleString()} ${
                  totalDownloads === 1 ? 'download' : 'downloads'
                }`}
                sx={{
                  height: 22,
                  fontSize: '0.7rem',
                  fontWeight: 600,
                  bgcolor: isDark ? 'rgba(255,255,255,0.08)' : '#FFFFFF',
                  color: 'text.primary'
                }}
              />
            )}
          </Stack>

          <Typography
            variant="h1"
            sx={{
              fontSize: 'clamp(1.6rem, 1.3rem + 1vw, 2.2rem)',
              fontWeight: 800,
              letterSpacing: '-0.02em',
              color: 'text.primary',
              lineHeight: 1.15,
              mb: 0.9
            }}
          >
            Browser Extensions
          </Typography>
          <Typography
            variant="body2"
            color="text.secondary"
            sx={{ fontSize: '0.94rem', lineHeight: 1.5, mb: 2 }}
          >
            {LIVE_EXTENSIONS.length} tools by Toolsome for Chrome, Edge, Brave
            &amp; Arc. Click any card to preview and download.
          </Typography>

          <Box
            sx={{
              display: 'flex',
              '@container (max-width: 32rem)': { display: 'grid' },
              gridTemplateColumns:
                'repeat(auto-fit, minmax(clamp(8rem, 45%, 100%), 1fr))',
              flexWrap: 'wrap',
              alignItems: 'center',
              gap: 1.25,
              '& > :first-child': { gridColumn: '1 / -1' },
              '& > .MuiButton-root': {
                '@container (max-width: 32rem)': { minHeight: 44, px: 1 }
              }
            }}
          >
            <Button
              variant="contained"
              size="medium"
              onClick={() => setSelected(LIVE_EXTENSIONS[0])}
              startIcon={<Icon icon="lucide:sparkles" fontSize={16} />}
              sx={{
                textTransform: 'none',
                fontWeight: 600,
                boxShadow: 'none',
                borderRadius: '10px',
                '& .MuiButton-startIcon': { ml: 0, mr: 0.75 }
              }}
            >
              Try Online Clipboard v1.1
            </Button>
            <Button
              component="a"
              href={`mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(
                'Toolso.me Extension Idea'
              )}`}
              variant="outlined"
              size="medium"
              sx={{
                textTransform: 'none',
                fontWeight: 600,
                borderRadius: '10px',
                bgcolor: isDark
                  ? 'rgba(255,255,255,0.04)'
                  : 'rgba(255,255,255,0.75)'
              }}
            >
              Request an idea
            </Button>
            <ShareButton
              path="/extensions"
              title="Toolso.me Extensions"
              size="medium"
              message="12 free Chrome, Edge & Brave extensions for faster daily work (Online Clipboard, Tables, SmartTab, SecretScrub, DevLens & more) + 130+ free browser tools on Toolso.me"
              label="Share hub"
            />
          </Box>
        </Box>

        {/* Visual Icon Dock (makes the hub feel alive immediately) */}
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: 'repeat(4, minmax(0, 52px))',
            gap: 1.25,
            p: 1.75,
            borderRadius: '16px',
            bgcolor: isDark
              ? 'rgba(16, 19, 25, 0.55)'
              : 'rgba(255, 255, 255, 0.72)',
            backdropFilter: 'blur(8px)',
            border: `1px solid ${
              isDark ? 'rgba(255,255,255,0.08)' : 'rgba(77,97,218,0.12)'
            }`,
            boxShadow: isDark
              ? '0 14px 36px rgba(0,0,0,0.35)'
              : '0 14px 32px rgba(77,97,218,0.14)',
            flexShrink: 0,
            alignSelf: { xs: 'stretch', md: 'center' },
            justifyContent: 'center'
          }}
        >
          {LIVE_EXTENSIONS.slice(0, 8).map((ext) => (
            <Box
              key={`dock-${ext.slug}`}
              component="button"
              type="button"
              title={ext.name}
              onClick={() => setSelected(ext)}
              sx={{
                all: 'unset',
                width: '100%',
                aspectRatio: '1',
                borderRadius: '13px',
                cursor: 'pointer',
                transition: 'transform 160ms ease',
                '&:hover': { transform: 'scale(1.1) translateY(-2px)' }
              }}
            >
              <img
                src={`/images/extensions/icons/${ext.slug}.png`}
                alt={ext.name}
                width={52}
                height={52}
                style={{
                  width: '100%',
                  height: 'auto',
                  borderRadius: 13,
                  display: 'block',
                  boxShadow: '0 4px 12px rgba(15,23,42,0.16)'
                }}
              />
            </Box>
          ))}
        </Box>
      </Box>

      {/* Filter Pills */}
      <Stack
        direction="row"
        flexWrap="wrap"
        gap={1}
        alignItems="center"
        mb={3.25}
      >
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

      {/* Chrome Web Store Grouped Sections */}
      <Stack spacing={4.5} mb={5}>
        {sections.map((section) => (
          <Box component="section" key={section.id}>
            <Stack
              direction="row"
              justifyContent="space-between"
              alignItems="flex-end"
              mb={2}
              gap={2}
            >
              <Box>
                <Typography
                  variant="h2"
                  sx={{
                    fontSize: 'clamp(1.2rem, 1.05rem + 0.45vw, 1.45rem)',
                    fontWeight: 700,
                    color: 'text.primary',
                    lineHeight: 1.25
                  }}
                >
                  {section.label}
                </Typography>
                <Typography
                  variant="body2"
                  color="text.secondary"
                  sx={{ fontSize: '0.88rem', mt: 0.35 }}
                >
                  {section.subtitle}
                </Typography>
              </Box>
              {group === 'all' && (
                <Button
                  size="small"
                  variant="text"
                  onClick={() => setGroup(section.id as ExtensionGroup)}
                  sx={{
                    textTransform: 'none',
                    fontWeight: 600,
                    whiteSpace: 'nowrap',
                    flexShrink: 0
                  }}
                >
                  See all ({section.items.length})
                </Button>
              )}
            </Stack>

            <Grid container spacing={2.25}>
              {section.items.map((ext) => (
                <Grid item xs={12} sm={6} md={4} key={ext.slug}>
                  <ExtensionStoreCard
                    ext={ext}
                    dlCount={counts ? counts[ext.slug] ?? 0 : null}
                    isDark={isDark}
                    onSelect={setSelected}
                  />
                </Grid>
              ))}
            </Grid>
          </Box>
        ))}
      </Stack>

      {/* Compact Manual Install Strip */}
      <Paper
        elevation={0}
        sx={{
          p: { xs: 2.25, sm: 3 },
          borderRadius: '16px',
          border: `1px solid ${theme.palette.divider}`,
          bgcolor: 'background.paper',
          mb: 4
        }}
      >
        <Typography
          variant="h2"
          sx={{ fontSize: '1.05rem', fontWeight: 700, mb: 0.5 }}
        >
          How to Install Manually (1 Minute, Free)
        </Typography>
        <Typography
          variant="caption"
          color="text.secondary"
          display="block"
          mb={2}
        >
          Free during beta on Chrome, Edge, Brave, Opera, Vivaldi, and Arc.
          Optional cloud upgrades come later only after real user feedback.
        </Typography>

        <Grid container spacing={2}>
          {[
            {
              step: 'STEP 1',
              title: 'Extract the ZIP',
              desc: 'Unzip the downloaded file to a folder you plan to keep (e.g. Documents/Toolso.me).'
            },
            {
              step: 'STEP 2',
              title: 'Open Extensions page',
              desc: 'Visit chrome://extensions, edge://extensions, or brave://extensions.'
            },
            {
              step: 'STEP 3',
              title: 'Enable Developer mode',
              desc: 'Toggle "Developer mode" ON in the top-right corner.'
            },
            {
              step: 'STEP 4',
              title: 'Load unpacked & pin',
              desc: 'Click "Load unpacked", pick the extracted folder, and pin the icon.'
            }
          ].map((item) => (
            <Grid item xs={12} sm={6} md={3} key={item.step}>
              <Box
                sx={{
                  p: 1.75,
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
                  sx={{ fontWeight: 600, mt: 0.35, mb: 0.35 }}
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
      </Paper>

      {/* Frequently Asked Questions */}
      <Box component="section">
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

      {/* Click-to-Inspect Detail Dialog (no extra routes needed) */}
      <Dialog
        open={Boolean(selected)}
        onClose={handleCloseModal}
        maxWidth="sm"
        fullWidth
        PaperProps={{
          sx: {
            borderRadius: '18px',
            bgcolor: 'background.paper',
            border: `1px solid ${theme.palette.divider}`,
            overflow: 'hidden'
          }
        }}
      >
        {selected && (
          <DialogContent sx={{ p: 0 }}>
            <Box
              sx={{
                position: 'relative',
                width: '100%',
                aspectRatio: '16 / 9',
                bgcolor: isDark ? '#101319' : '#EEF1FD'
              }}
            >
              <img
                src={selected.banner}
                alt={selected.name}
                style={{
                  width: '100%',
                  height: '100%',
                  objectFit: 'cover',
                  display: 'block'
                }}
              />
              <IconButton
                aria-label="Close details"
                onClick={handleCloseModal}
                sx={{
                  position: 'absolute',
                  top: 12,
                  right: 12,
                  bgcolor: 'rgba(15, 23, 42, 0.58)',
                  color: '#FFFFFF',
                  backdropFilter: 'blur(6px)',
                  '&:hover': { bgcolor: 'rgba(15, 23, 42, 0.78)' }
                }}
              >
                <Icon icon="lucide:x" fontSize={18} />
              </IconButton>
            </Box>

            <Box sx={{ p: { xs: 2.25, sm: 3 } }}>
              <Stack
                direction="row"
                alignItems="flex-start"
                spacing={1.5}
                mb={1}
              >
                <img
                  src={`/images/extensions/icons/${selected.slug}.png`}
                  alt={`${selected.name} toolbar icon`}
                  width={48}
                  height={48}
                  style={{
                    borderRadius: 11,
                    display: 'block',
                    flexShrink: 0
                  }}
                />
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <Stack
                    direction="row"
                    justifyContent="space-between"
                    alignItems="flex-start"
                    spacing={1}
                  >
                    <Box>
                      <Typography
                        variant="h2"
                        sx={{ fontSize: '1.25rem', fontWeight: 700, mb: 0.4 }}
                      >
                        {productName(selected.name)}
                      </Typography>
                      <Publisher />
                    </Box>
                    <ShareButton
                      path={`/extensions?ext=${selected.slug}`}
                      title={selected.name}
                      variant="icon"
                      message={buildExtensionShareMessage(
                        selected.name,
                        selected.tagline,
                        selected.offline
                      )}
                    />
                  </Stack>
                  <Stack
                    direction="row"
                    spacing={1}
                    alignItems="center"
                    flexWrap="wrap"
                  >
                    <Typography
                      variant="caption"
                      color="text.secondary"
                      sx={{ fontFamily: "'JetBrains Mono', monospace" }}
                    >
                      v{selected.version} · {selected.sizeLabel}
                    </Typography>
                    <Chip
                      size="small"
                      label={selected.networkLabel}
                      sx={{
                        height: 20,
                        fontSize: '0.68rem',
                        fontWeight: 600,
                        bgcolor: selected.offline
                          ? isDark
                            ? 'rgba(34, 197, 94, 0.16)'
                            : 'rgba(22, 163, 74, 0.1)'
                          : isDark
                            ? 'rgba(133, 150, 245, 0.18)'
                            : 'rgba(77, 97, 218, 0.1)',
                        color: selected.offline
                          ? isDark
                            ? '#86efac'
                            : '#15803d'
                          : 'primary.main'
                      }}
                    />
                    {counts && (
                      <Typography variant="caption" color="text.secondary">
                        {(counts[selected.slug] ?? 0).toLocaleString()}{' '}
                        downloads
                      </Typography>
                    )}
                  </Stack>
                </Box>
              </Stack>

              <Typography
                variant="body2"
                color="text.secondary"
                sx={{ fontSize: '0.9rem', lineHeight: 1.55, mb: 2 }}
              >
                {selected.tagline}
              </Typography>

              <Stack
                direction={{ xs: 'column', sm: 'row' }}
                spacing={1.25}
                mb={2.25}
              >
                <Button
                  component="a"
                  href={selected.downloadUrl}
                  download={selected.zipFile}
                  variant="contained"
                  fullWidth
                  size="large"
                  onClick={(event) => {
                    markDownload(event, 'hub');
                    setTimeout(() => refreshStats((n) => n + 1), 1800);
                  }}
                  startIcon={<Icon icon="lucide:download" fontSize={18} />}
                  sx={{
                    textTransform: 'none',
                    fontWeight: 600,
                    boxShadow: 'none',
                    '& .MuiButton-startIcon': { ml: 0, mr: 0.75 }
                  }}
                >
                  Download .zip (Free)
                </Button>
                {selected.webAppLink && (
                  <Button
                    component={Link}
                    to={selected.webAppLink.path}
                    variant="outlined"
                    size="large"
                    onClick={() => setSelected(null)}
                    sx={{
                      textTransform: 'none',
                      fontWeight: 600,
                      whiteSpace: 'nowrap',
                      flexShrink: 0
                    }}
                  >
                    {selected.webAppLink.label}
                  </Button>
                )}
              </Stack>

              <Divider sx={{ mb: 2 }} />

              <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 0.9 }}>
                What It Does
              </Typography>
              <Box
                component="ul"
                sx={{
                  m: 0,
                  pl: 2.25,
                  mb: 2,
                  display: 'grid',
                  gap: 0.65,
                  fontSize: '0.84rem',
                  color: 'text.secondary'
                }}
              >
                {selected.features.map((f) => (
                  <li key={f}>{f}</li>
                ))}
              </Box>

              <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 0.9 }}>
                Permissions &amp; Privacy
              </Typography>
              <Stack spacing={0.65} mb={2}>
                {selected.permissionNotes.map((p) => (
                  <Typography
                    key={p.name}
                    variant="caption"
                    color="text.secondary"
                    sx={{ fontSize: '0.79rem', lineHeight: 1.45 }}
                  >
                    <strong
                      style={{ fontFamily: "'JetBrains Mono', monospace" }}
                    >
                      {p.name}
                    </strong>{' '}
                    — {p.reason}
                  </Typography>
                ))}
              </Stack>

              <Alert severity="info" sx={{ fontSize: '0.78rem' }}>
                Unzip <strong>{selected.zipFile}</strong> → open{' '}
                <code>chrome://extensions</code> → enable{' '}
                <strong>Developer mode</strong> → click{' '}
                <strong>Load unpacked</strong>.
              </Alert>
            </Box>
          </DialogContent>
        )}
      </Dialog>
    </Box>
  );
}
