import { Helmet } from 'react-helmet';
import { Button, Box, Stack, Typography, Paper, Divider } from '@mui/material';
import {
  DownloadRounded,
  CheckRounded,
  ExpandMoreRounded,
  ExtensionOutlined,
  ShieldOutlined
} from '@mui/icons-material';
import { Link } from 'react-router-dom';
import { buildCanonicalUrl, SITE_URL } from 'config/siteConfig';
import ToolBreadcrumb from '@components/ToolBreadcrumb';
import ShareButton from '@components/ShareButton';
import { markDownload } from 'lib/extensionDownload';
import { useProductView } from 'lib/extensionDiscovery';
import { toolbarIcon } from 'lib/toolbarIcon';
import { LIVE_EXTENSIONS } from '../../data/extensions';
import pages from '../../data/extensionPages.json';

export default function ExtensionProduct({
  slug
}: {
  slug: keyof typeof pages;
}) {
  const item = LIVE_EXTENSIONS.find((entry) => entry.slug === slug)!;
  const name = item.name.replace('Toolso.me ', '');
  const page = pages[slug];
  const path = '/extensions/' + slug;
  const title = page.title + ' | Toolso.me';
  const canonical = buildCanonicalUrl(path);
  const placement = useProductView(slug);
  const clip = slug === 'online-clipboard';
  return (
    <Box sx={{ maxWidth: 1080, mx: 'auto', px: { xs: 1, md: 2 }, pb: 5 }}>
      <Helmet>
        <title>{title}</title>
        <link rel="canonical" href={canonical} />
        <meta name="description" content={page.description} />
        <meta property="og:title" content={title} />
        <meta property="og:description" content={page.description} />
        <meta property="og:url" content={canonical} />
        <meta property="og:image" content={SITE_URL + item.banner} />
      </Helmet>
      <ToolBreadcrumb
        items={[
          { title: 'All Tools', link: '/' },
          { title: 'Extensions', link: '/extensions' },
          { title: name }
        ]}
      />
      <Paper
        variant="outlined"
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', md: '1.15fr 1fr' },
          gap: { xs: 2, md: 4 },
          alignItems: 'center',
          p: { xs: 2, sm: 3.5, lg: 4.5 },
          borderRadius: '20px',
          my: 2
        }}
      >
        <Stack gap={1.6}>
          <Stack direction="row" alignItems="center" gap={1.2}>
            <img width="32" height="32" src={toolbarIcon(slug)} alt="" />
            <Typography fontWeight={700}>{name}</Typography>
            <Box ml="auto">
              <ShareButton
                variant="icon"
                title={page.title}
                path={path}
                message={page.description}
              />
            </Box>
          </Stack>
          <Typography
            component="h1"
            sx={{
              fontSize: 'clamp(1.8rem, 3.1vw, 2.8rem)',
              letterSpacing: '-.045em',
              fontWeight: 750,
              lineHeight: 1.12,
              textWrap: 'balance'
            }}
          >
            {page.heading}
          </Typography>
          <Typography color="text.secondary" lineHeight={1.6}>
            {page.description}
          </Typography>
          <Stack
            direction="row"
            alignItems="center"
            flexWrap="wrap"
            gap={1.2}
            mt={0.7}
          >
            <Button
              variant="contained"
              href={item.downloadUrl}
              download={item.zipFile}
              onClick={(e) => markDownload(e, placement)}
              startIcon={<DownloadRounded />}
              sx={{
                textTransform: 'none',
                borderRadius: '10px',
                boxShadow: 'none'
              }}
            >
              Download ZIP
            </Button>
            {clip && <Button href="/relay/app">Open Relay</Button>}
            {item.webAppLink && (
              <Button
                component={Link}
                to={item.webAppLink.path}
                sx={{ textTransform: 'none' }}
              >
                {clip ? 'Open web clipboard' : item.webAppLink.label}
              </Button>
            )}
          </Stack>
          <Typography variant="caption" color="text.secondary">
            Free · v{item.version} · {item.sizeLabel} · Manual desktop install
          </Typography>
        </Stack>
        <Box
          sx={{
            display: 'grid',
            placeItems: 'center',
            borderRadius: '16px',
            overflow: 'hidden',
            bgcolor: 'action.hover',
            ...(clip && {
              background: 'linear-gradient(140deg,#e8eeff,#b8c7ff)',
              p: 2.5
            })
          }}
        >
          <Box
            component="img"
            alt={
              clip
                ? 'Relay popup with a file ready to send to a paired phone'
                : name + ' preview'
            }
            src={
              clip
                ? '/images/extensions/featured/clipboard-popup.png'
                : item.banner
            }
            sx={{
              width: '100%',
              display: 'block',
              ...(clip && {
                maxWidth: 300,
                borderRadius: '12px',
                boxShadow: '0 12px 32px #21347b33'
              })
            }}
          />
        </Box>
      </Paper>
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' },
          gap: 3,
          px: 1,
          py: 1.5
        }}
      >
        <Stack gap={1.5}>
          <Typography component="h2" variant="h6" fontWeight={700}>
            What you can do
          </Typography>
          {item.features.map((text) => (
            <Stack key={text} direction="row" gap={1}>
              <CheckRounded color="primary" fontSize="small" />
              <Typography variant="body2" sx={{ overflowWrap: 'anywhere' }}>
                {text}
              </Typography>
            </Stack>
          ))}
        </Stack>
        <Stack gap={1.5}>
          <Typography component="h2" variant="h6" fontWeight={700}>
            Install on desktop
          </Typography>
          {[
            'Extract the ZIP and keep the folder.',
            'Open Manage extensions in Chrome, Edge or Brave and turn on Developer mode.',
            'Choose Load unpacked, select the folder containing manifest.json and pin ' +
              name +
              '.'
          ].map((text, i) => (
            <Stack key={i} direction="row" gap={1.3}>
              <Typography color="primary" variant="body2" fontWeight={700}>
                {i + 1}.
              </Typography>
              <Typography variant="body2">{text}</Typography>
            </Stack>
          ))}
        </Stack>
      </Box>
      <Divider sx={{ my: 2 }} />
      <Box
        component="details"
        sx={{
          '&[open] summary svg:last-child': { transform: 'rotate(180deg)' }
        }}
      >
        <Stack
          component="summary"
          direction="row"
          alignItems="center"
          gap={1}
          sx={{ cursor: 'pointer', py: 1, fontWeight: 600 }}
        >
          <ShieldOutlined color="primary" />
          Permissions and privacy
          <ExpandMoreRounded sx={{ ml: 'auto' }} />
        </Stack>
        <Typography color="text.secondary" variant="body2" my={1}>
          {item.networkLabel}
        </Typography>
        {item.permissionNotes.map((p) => (
          <Typography key={p.name} variant="body2" mb={1}>
            <strong>{p.name}</strong> {p.reason}
          </Typography>
        ))}
        <Link to="/privacy">Privacy policy</Link>
      </Box>
      <Button
        component={Link}
        to="/extensions"
        startIcon={<ExtensionOutlined />}
        sx={{ mt: 2, textTransform: 'none' }}
      >
        Browse all {LIVE_EXTENSIONS.length} extensions
      </Button>
    </Box>
  );
}
