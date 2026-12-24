import React from 'react';
import { Box, Typography, useTheme } from '@mui/material';

export function BrandLogoMark({ size = 34 }: { size?: number }) {
  const dark = useTheme().palette.mode === 'dark';
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 512 512"
      fill="none"
      aria-hidden="true"
      style={{ display: 'block', flexShrink: 0 }}
    >
      <circle cx="256" cy="256" r="256" fill={dark ? '#8596F5' : '#4D61DA'} />
      <path
        transform="translate(64 136)"
        stroke={dark ? '#101319' : '#FFFFFF'}
        strokeWidth="23"
        strokeLinejoin="round"
        d="M124 34 H153 C162 34 164 41 162 49 A32 32 0 1 0 222 49 C220 41 222 34 231 34 H260 A34 34 0 0 1 294 68 V78 C294 89 301 93 311 90 A32 32 0 1 1 311 150 C301 147 294 151 294 162 V172 A34 34 0 0 1 260 206 H231 C222 206 220 199 222 191 A32 32 0 1 0 162 191 C164 199 162 206 153 206 H124 A34 34 0 0 1 90 172 V162 C90 151 83 147 73 150 A32 32 0 1 1 73 90 C83 93 90 89 90 78 V68 A34 34 0 0 1 124 34 Z"
      />
    </svg>
  );
}

export function BrandWordmark({
  compact = false,
  markSize = 34
}: {
  compact?: boolean;
  markSize?: number;
}) {
  return (
    <Box
      display="flex"
      alignItems="center"
      gap={1.25}
      sx={{ userSelect: 'none', flexShrink: 0 }}
    >
      <BrandLogoMark size={markSize} />
      {!compact && (
        <Typography
          component="span"
          sx={{
            fontWeight: 750,
            fontSize: markSize >= 32 ? '1.18rem' : '1.08rem',
            letterSpacing: '-0.03em',
            color: (theme) =>
              theme.palette.mode === 'dark' ? '#F1F3FA' : '#1B212E',
            lineHeight: 1,
            whiteSpace: 'nowrap'
          }}
        >
          Tool
          <Box component="span" sx={{ color: 'primary.main' }}>
            so.me
          </Box>
        </Typography>
      )}
    </Box>
  );
}
