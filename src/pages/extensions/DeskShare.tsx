import React, { useEffect, useState } from 'react';
import {
  Box,
  Button,
  Dialog,
  DialogTitle,
  IconButton,
  Stack,
  Tooltip,
  Typography
} from '@mui/material';
import {
  CheckRounded,
  CloseRounded,
  ContentCopyRounded,
  DownloadRounded,
  IosShareRounded,
  LinkRounded,
  ShareOutlined
} from '@mui/icons-material';
import { WhatsApp, X, LinkedIn } from '@mui/icons-material';
import { buildCanonicalUrl } from 'config/siteConfig';
import cards from '../../data/deskShares.json';

type Slug = keyof typeof cards;
export function shareInfo(slug: Slug) {
  const product = cards[slug];
  const url = buildCanonicalUrl('/extensions/' + slug);
  const image = '/images/extensions/share/' + slug + '.png';
  const title = 'Toolso.me ' + product.name;
  return {
    ...product,
    url,
    image,
    title,
    message: title + ' — ' + product.description
  };
}

// Always use the published demo and its static image, even on a signed-in Desk.
export default function DeskShare({
  slug,
  productPage = false
}: {
  slug: Slug;
  productPage?: boolean;
}) {
  const { name, title, message, description, url, image, alt } =
    shareInfo(slug);
  const [open, show] = useState(
    productPage && window.location.hash === '#share'
  );
  const [status, setStatus] = useState('');
  const [file, setFile] = useState<File>();
  const [include, setInclude] = useState(false);
  const native = typeof navigator.share === 'function';
  const full = message + '\n' + url;
  useEffect(() => {
    if (!productPage) return;
    const change = () => show(window.location.hash === '#share');
    window.addEventListener('hashchange', change);
    return () => window.removeEventListener('hashchange', change);
  }, [productPage]);
  useEffect(() => {
    setStatus('');
    setFile(undefined);
    setInclude(false);
    if (!open || !native || !navigator.canShare) return;
    const abort = new AbortController();
    fetch(image, { signal: abort.signal })
      .then(async (r) => {
        if (!r.ok) return;
        const blob = await r.blob();
        if (abort.signal.aborted || blob.type !== 'image/png') return;
        const screenshot = new File([blob], 'toolsome-' + slug + '.png', {
          type: 'image/png'
        });
        if (
          navigator.canShare({ files: [screenshot], title, text: message, url })
        )
          setFile(screenshot);
      })
      .catch(() => {
        /* Text and link sharing still work offline. */
      });
    return () => abort.abort();
  }, [open, image, native, slug, title, message, url]);
  function close() {
    if (productPage && window.location.hash === '#share')
      history.replaceState(
        history.state,
        '',
        location.pathname + location.search
      );
    show(false);
  }
  async function copy(text: string, what: string) {
    try {
      await navigator.clipboard.writeText(text);
      setStatus(what + ' copied');
    } catch {
      setStatus('Select the text or link above to copy it.');
    }
  }
  async function share() {
    try {
      await navigator.share({
        title,
        text: message,
        url,
        ...(file && include ? { files: [file] } : {})
      });
      close();
    } catch (e) {
      if ((e as Error).name !== 'AbortError')
        setStatus('Try copying the message or saving the image.');
    }
  }
  const options = [
    ['WhatsApp', WhatsApp, 'https://wa.me/?text=' + encodeURIComponent(full)],
    [
      'X',
      X,
      'https://twitter.com/intent/tweet?text=' +
        encodeURIComponent(message) +
        '&url=' +
        encodeURIComponent(url)
    ],
    [
      'LinkedIn',
      LinkedIn,
      'https://www.linkedin.com/sharing/share-offsite/?url=' +
        encodeURIComponent(url)
    ]
  ] as const;
  const label = 'Share ' + name;
  return (
    <>
      <Tooltip title={label}>
        <IconButton
          aria-haspopup="dialog"
          aria-label={label}
          onClick={() => show(true)}
          sx={{
            width: 40,
            height: 40,
            flexShrink: 0,
            ...(productPage
              ? {
                  border: '1px solid',
                  borderColor: 'divider',
                  borderRadius: '10px',
                  color: 'text.primary'
                }
              : {})
          }}
        >
          <ShareOutlined fontSize="small" />
        </IconButton>
      </Tooltip>
      <Dialog
        open={open}
        onClose={close}
        aria-label={label}
        PaperProps={{
          sx: {
            m: 1.5,
            width: 388,
            borderRadius: '20px',
            maxWidth: 'calc(100% - 24px)',
            maxHeight: 'calc(100% - 32px)',
            backgroundImage: 'none'
          }
        }}
      >
        <Stack
          spacing={1.5}
          sx={{
            p: 2,
            pt: 1.25,
            '& .MuiButton-root': {
              textTransform: 'none',
              fontWeight: 600,
              minHeight: 42,
              borderRadius: '10px'
            }
          }}
        >
          <Stack
            direction="row"
            alignItems="center"
            justifyContent="space-between"
          >
            <DialogTitle sx={{ p: 0, fontSize: 18, fontWeight: 700 }}>
              {label}
            </DialogTitle>
            <IconButton aria-label="Close share options" onClick={close}>
              <CloseRounded fontSize="small" />
            </IconButton>
          </Stack>
          <Box
            component="img"
            src={image}
            alt={alt}
            sx={{
              width: '100%',
              aspectRatio: '1200/630',
              borderRadius: '12px'
            }}
          />
          <Box sx={{ userSelect: 'text' }}>
            <Typography variant="body2" sx={{ lineHeight: 1.5 }}>
              {description}
            </Typography>
            <Typography
              variant="body2"
              color="primary"
              sx={{ overflowWrap: 'anywhere', mt: 0.5, fontSize: '12px' }}
            >
              {url}
            </Typography>
          </Box>
          <Stack
            direction="row"
            gap={1}
            sx={{
              '& .MuiButton-root': {
                whiteSpace: 'nowrap',
                '&:first-of-type': { flex: '1 1 44%' },
                '&:last-of-type': { flex: '1 1 56%' },
                px: 0.75,
                fontSize: '13px'
              }
            }}
          >
            <Button
              variant="contained"
              fullWidth
              startIcon={
                status === 'Link copied' ? <CheckRounded /> : <LinkRounded />
              }
              onClick={() => copy(url, 'Link')}
            >
              Copy link
            </Button>
            <Button
              variant="outlined"
              fullWidth
              startIcon={
                status === 'Message copied' ? (
                  <CheckRounded />
                ) : (
                  <ContentCopyRounded />
                )
              }
              onClick={() => copy(full, 'Message')}
            >
              Copy message
            </Button>
          </Stack>
          <Stack
            direction="row"
            alignItems="center"
            justifyContent="space-between"
          >
            <Button
              href={image}
              download={'toolsome-' + slug + '.png'}
              startIcon={<DownloadRounded />}
            >
              Save image
            </Button>
            <Stack direction="row">
              {options.map(([service, Logo, href]) => (
                <Tooltip key={service} title={'Share on ' + service}>
                  <IconButton
                    aria-label={'Share on ' + service}
                    component="a"
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer"
                    sx={{ width: 40, height: 40, color: 'text.primary' }}
                  >
                    <Logo fontSize="small" />
                  </IconButton>
                </Tooltip>
              ))}
            </Stack>
          </Stack>
          {native && (
            <Stack
              direction="row"
              gap={1}
              flexWrap="wrap"
              alignItems="center"
              justifyContent="space-between"
            >
              {file && (
                <Box
                  component="label"
                  sx={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 0.5,
                    fontSize: 14,
                    cursor: 'pointer'
                  }}
                >
                  <input
                    type="checkbox"
                    checked={include}
                    onChange={(e) => setInclude(e.target.checked)}
                  />
                  Include image
                </Box>
              )}
              <Button
                variant="outlined"
                fullWidth={!file}
                startIcon={<IosShareRounded />}
                onClick={share}
              >
                More apps
              </Button>
            </Stack>
          )}
          {status && (
            <Typography role="status" color="text.secondary" variant="body2">
              {status}
            </Typography>
          )}
        </Stack>
      </Dialog>
    </>
  );
}
