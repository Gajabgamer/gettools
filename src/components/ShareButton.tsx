import { withActivity } from './experience/activity';
import React, { useState } from 'react';
import {
  Box,
  Button,
  Divider,
  IconButton,
  MenuItem,
  Popover,
  Stack,
  Tooltip,
  Typography,
  useTheme
} from '@mui/material';
import { Icon } from '@iconify/react';
import { SITE_URL } from 'config/siteConfig';

export interface ShareButtonProps {
  /** Relative route such as "/pdf/merge-pdf" or "/extensions?ext=dev-lens" */
  path: string;
  /** Short name used in UI tooltip/aria label */
  title: string;
  /** Prewritten concise, eye-catching message (without URL) */
  message: string;
  /** Visual variant */
  variant?: 'outlined' | 'text' | 'icon' | 'contained';
  label?: string;
  size?: 'small' | 'medium';
  fullWidth?: boolean;
}

function cleanSnippet(raw: string, maxLen = 84): string {
  const oneLine = raw.replace(/\s+/g, ' ').trim().replace(/\.$/, '');
  if (oneLine.length <= maxLen) return oneLine;
  const cut = oneLine.slice(0, maxLen);
  const lastSpace = cut.lastIndexOf(' ');
  return (
    (lastSpace > 45 ? cut.slice(0, lastSpace) : cut)
      .replace(/[\s,\-–—]+$/, '')
      .trim() + '...'
  );
}

export function buildToolShareMessage(
  title: string,
  description?: string
): string {
  const snippet = description ? cleanSnippet(description, 72) : '';
  const hook = snippet
    ? ` — ${snippet.charAt(0).toLowerCase()}${snippet.slice(1)}`
    : '';
  return `${title} free in your browser (no login, files stay local)${hook}. Plus 130+ free tools on Toolso.me`;
}

export function buildExtensionShareMessage(
  name: string,
  tagline: string,
  offline: boolean
): string {
  const cleanName = name.replace(/^Toolso\.?me\s+/, '');
  const mode = offline ? ' (100% offline)' : '';
  const snippet = cleanSnippet(tagline, 86);
  const lower = snippet.charAt(0).toLowerCase() + snippet.slice(1);
  return `Now use ${cleanName} as a Chrome extension${mode} — ${lower} + 130+ free tools on Toolso.me`;
}

export default function ShareButton({
  path,
  title,
  message,
  variant = 'outlined',
  label = 'Share',
  size = 'small',
  fullWidth = false
}: ShareButtonProps) {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';
  const [anchorEl, setAnchorEl] = useState<HTMLElement | null>(null);
  const [copied, setCopied] = useState(false);

  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const shareUrl = `${SITE_URL}${normalizedPath}`;
  const fullText = `${message}\n${shareUrl}`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(fullText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // Fallback ignored if clipboard blocked
    }
  };

  const openExternal = (url: string) => {
    window.open(url, '_blank', 'noopener,noreferrer');
    setAnchorEl(null);
  };

  const canNativeShare =
    typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  const handleNativeShare = async () => {
    try {
      await navigator.share({ title, text: message, url: shareUrl });
      setAnchorEl(null);
    } catch {
      // User cancelled share sheet
    }
  };

  const open = Boolean(anchorEl);

  return (
    <>
      {variant === 'icon' ? (
        <Tooltip title={`Share ${title}`}>
          <IconButton
            size={size}
            aria-label={`Share ${title}`}
            onClick={(e) => setAnchorEl(e.currentTarget)}
            sx={{
              color: 'text.secondary',
              '&:hover': { bgcolor: 'primary.light', color: 'primary.main' }
            }}
          >
            <Icon icon="lucide:share-2" fontSize={18} />
          </IconButton>
        </Tooltip>
      ) : (
        <Button
          size={size}
          variant={variant}
          fullWidth={fullWidth}
          onClick={(e) => setAnchorEl(e.currentTarget)}
          startIcon={<Icon icon="lucide:share-2" fontSize={15} />}
          sx={{
            textTransform: 'none',
            fontWeight: 600,
            whiteSpace: 'nowrap',
            flexShrink: 0,
            boxShadow: 'none',
            '& .MuiButton-startIcon': { ml: 0, mr: 0.7 }
          }}
        >
          {label}
        </Button>
      )}

      <Popover
        open={open}
        anchorEl={anchorEl}
        onClose={() => setAnchorEl(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
        PaperProps={{
          sx: {
            width: 310,
            mt: 0.75,
            borderRadius: '14px',
            border: `1px solid ${theme.palette.divider}`,
            bgcolor: 'background.paper',
            boxShadow: isDark
              ? '0 16px 40px rgba(0,0,0,0.5)'
              : '0 14px 34px rgba(15,23,42,0.12)',
            overflow: 'hidden'
          }
        }}
      >
        <Box sx={{ p: 1.5 }}>
          <Typography
            variant="caption"
            color="text.secondary"
            sx={{ fontWeight: 700, display: 'block', mb: 0.75 }}
          >
            Ready-to-share message
          </Typography>
          <Box
            sx={{
              p: 1.25,
              borderRadius: '10px',
              bgcolor: isDark ? '#101319' : '#F6F7FB',
              border: `1px solid ${theme.palette.divider}`,
              fontSize: '0.78rem',
              lineHeight: 1.48,
              color: 'text.primary',
              whiteSpace: 'pre-line',
              wordBreak: 'break-word'
            }}
          >
            {message}
            <Box
              component="span"
              sx={{
                display: 'block',
                mt: 0.5,
                color: 'primary.main',
                fontWeight: 600,
                fontSize: '0.74rem'
              }}
            >
              {shareUrl}
            </Box>
          </Box>
        </Box>

        <Divider />

        <Box sx={{ py: 0.5 }}>
          <MenuItem
            onClick={withActivity(() => handleCopy())}
            sx={{ py: 1, gap: 1.25 }}
          >
            <Icon
              icon={copied ? 'lucide:check' : 'lucide:copy'}
              fontSize={16}
              style={{
                color: copied
                  ? theme.palette.success.main
                  : theme.palette.text.secondary
              }}
            />
            <Typography variant="body2" fontWeight={600}>
              {copied ? 'Copied message + link!' : 'Copy message & link'}
            </Typography>
          </MenuItem>

          <MenuItem
            onClick={() =>
              openExternal(
                `https://wa.me/?text=${encodeURIComponent(fullText)}`
              )
            }
            sx={{ py: 1, gap: 1.25 }}
          >
            <Icon
              icon="simple-icons:whatsapp"
              fontSize={15}
              style={{ color: '#16A34A' }}
            />
            <Typography variant="body2">Share on WhatsApp</Typography>
          </MenuItem>

          <MenuItem
            onClick={() =>
              openExternal(
                `https://twitter.com/intent/tweet?text=${encodeURIComponent(
                  message
                )}&url=${encodeURIComponent(shareUrl)}`
              )
            }
            sx={{ py: 1, gap: 1.25 }}
          >
            <Icon
              icon="simple-icons:x"
              fontSize={14}
              style={{ color: theme.palette.text.primary }}
            />
            <Typography variant="body2">Post on X</Typography>
          </MenuItem>

          <MenuItem
            onClick={() =>
              openExternal(
                `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(
                  shareUrl
                )}`
              )
            }
            sx={{ py: 1, gap: 1.25 }}
          >
            <Icon
              icon="simple-icons:linkedin"
              fontSize={15}
              style={{ color: '#0A66C2' }}
            />
            <Typography variant="body2">Share on LinkedIn</Typography>
          </MenuItem>

          {canNativeShare && (
            <MenuItem
              onClick={withActivity(() => handleNativeShare())}
              sx={{ py: 1, gap: 1.25 }}
            >
              <Icon
                icon="lucide:send"
                fontSize={15}
                style={{ color: theme.palette.primary.main }}
              />
              <Stack direction="row" spacing={0.5} alignItems="center">
                <Typography variant="body2">More apps...</Typography>
              </Stack>
            </MenuItem>
          )}
        </Box>
      </Popover>
    </>
  );
}
