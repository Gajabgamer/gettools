import { withActivity } from '../../components/experience/activity';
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
    message:
      title +
      ' ' +
      product.emoji +
      '\n\n' +
      product.description +
      '\n\nTry it here 👇'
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
  const { name, title, message, url, image, alt } = shareInfo(slug);
  const [open, show] = useState(
    productPage && window.location.hash === '#share'
  );
  const [status, setStatus] = useState('');
  const [file, setFile] = useState<File | null>();
  const native = typeof navigator.share === 'function';
  const canAttach = native && typeof navigator.canShare === 'function';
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
    if (!open || !canAttach) return;
    const abort = new AbortController();
    fetch(image, { signal: abort.signal })
      .then(async (r) => {
        if (!r.ok) throw Error('Image unavailable');
        const blob = await r.blob();
        if (abort.signal.aborted) return;
        if (!blob.size || blob.type !== 'image/png')
          throw Error('Invalid image');
        const screenshot = new File([blob], 'toolsome-' + slug + '.png', {
          type: 'image/png'
        });
        const files = [screenshot];
        setFile(
          navigator.canShare({ files }) &&
            navigator.canShare({ files, text: full })
            ? screenshot
            : null
        );
      })
      .catch(() => {
        if (!abort.signal.aborted) setFile(null);
      });
    return () => abort.abort();
  }, [open, image, canAttach, slug, full]);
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
  async function share(attachment?: File) {
    try {
      // Put the URL in the caption. Some receivers ignore a separate URL with files.
      await navigator.share(
        attachment
          ? { text: full, files: [attachment] }
          : { title, text: message, url }
      );
      close();
    } catch (e) {
      if ((e as Error).name !== 'AbortError')
        setStatus(
          'Save the image and paste the copied message as its caption.'
        );
    }
  }
  const options = [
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
            <Typography
              variant="body2"
              sx={{ lineHeight: 1.45, whiteSpace: 'pre-line' }}
            >
              {message}
            </Typography>
            <Typography
              variant="body2"
              color="primary"
              sx={{ overflowWrap: 'anywhere', mt: 0.5, fontSize: '12px' }}
            >
              {url}
            </Typography>
          </Box>
          {canAttach && file !== null ? (
            <Button
              fullWidth
              variant="contained"
              disabled={!file}
              onClick={withActivity(() => file && share(file))}
              startIcon={<IosShareRounded />}
            >
              {file ? 'Share image & message' : 'Preparing image…'}
            </Button>
          ) : (
            <Button
              fullWidth
              variant="contained"
              startIcon={<WhatsApp />}
              href={'https://wa.me/?text=' + encodeURIComponent(full)}
              target="_blank"
              rel="noopener noreferrer"
            >
              WhatsApp · Text only
            </Button>
          )}
          <Typography
            variant="caption"
            color="text.secondary"
            sx={{ lineHeight: 1.4 }}
          >
            {canAttach && file !== null
              ? 'Choose WhatsApp, then your group. Check the caption before sending.'
              : 'For a photo post, save the image and paste the copied message as its caption.'}
          </Typography>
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
              variant="outlined"
              fullWidth
              startIcon={
                status === 'Link copied' ? <CheckRounded /> : <LinkRounded />
              }
              onClick={withActivity(() => copy(url, 'Link'))}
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
              onClick={withActivity(() => copy(full, 'Message'))}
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
              {native && (
                <Tooltip title="Share text and link">
                  <IconButton
                    aria-label="Share text and link"
                    onClick={withActivity(() => share())}
                  >
                    <ShareOutlined fontSize="small" />
                  </IconButton>
                </Tooltip>
              )}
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
