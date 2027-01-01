import React, { useRef } from 'react';
import { Link } from 'react-router-dom';
import { Box, Tooltip } from '@mui/material';
import { ArrowForwardRounded } from '@mui/icons-material';
import { toolbarIcon } from 'lib/toolbarIcon';
import { usePromotion, type Placement } from 'lib/extensionDiscovery';
import { LIVE_EXTENSIONS } from '../data/extensions';

const offers = {
  'online-clipboard': ['clipboard', 'Send links and screenshots from any tab'],
  'quick-resize': ['image', 'Resize a photo without leaving the form'],
  'quick-snap': ['screenshot', 'Capture and crop the current tab'],
  'plain-paste': ['text', 'Clean up text copied from PDFs and websites'],
  'dev-lens': ['developer', 'Format JSON and convert timestamps in a popup'],
  'sticky-notes': ['board', 'Pin notes directly to webpages'],
  'to-do': ['desk', 'Manage tasks from your browser toolbar'],
  timer: ['desk', 'Start a focus timer in any tab']
} as const satisfies Record<string, readonly [Placement, string]>;
type Offer = keyof typeof offers;
export function toolOffer(path: string): Offer | undefined {
  const id = path.replace(/^\/+/, '');
  if (
    /^image-generic\/(resize|compress|editor|convert|rotate|create-transparent)$/.test(
      id
    )
  )
    return 'quick-resize';
  if (id === 'image-generic/image-to-text') return 'quick-snap';
  if (
    /^string\/(remove-duplicate-lines|hidden-character-detector|replace|slug-generator|trim|word-count|case-converter|text-to-uppercase|text-to-lowercase)$/.test(
      id
    ) ||
    /^list\/(unwrap|wrap)$/.test(id)
  )
    return 'plain-paste';
  if (/^(json\/|string\/base64|time\/|number\/unix)/.test(id))
    return 'dev-lens';
}
export default function ExtensionOffer({ slug }: { slug: Offer }) {
  const [placement, benefit] = offers[slug];
  const name = LIVE_EXTENSIONS.find((item) => item.slug === slug)!.name.replace(
    'Toolso.me ',
    ''
  );
  const ref = useRef<HTMLAnchorElement>(null);
  const open = usePromotion(slug, placement, ref);
  return (
    <Tooltip describeChild title={benefit} enterDelay={220}>
      <Box
        component={Link}
        to={'/extensions/' + slug}
        state={{ placement }}
        ref={ref}
        onClick={open}
        sx={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: 0.8,
          px: 1.15,
          py: 0.75,
          border: '1px solid',
          borderColor: 'divider',
          bgcolor: 'background.paper',
          borderRadius: '10px',
          textDecoration: 'none',
          fontSize: '0.82rem',
          fontWeight: 600,
          color: 'text.primary',
          lineHeight: 1.45,
          '&:hover,&:focus-visible': {
            borderColor: 'primary.main',
            color: 'primary.main'
          }
        }}
      >
        <img src={toolbarIcon(slug)} width="19" height="19" alt="" />
        {slug === 'online-clipboard'
          ? 'Get the extension'
          : name + ' extension'}
        <ArrowForwardRounded sx={{ fontSize: 16 }} />
      </Box>
    </Tooltip>
  );
}
