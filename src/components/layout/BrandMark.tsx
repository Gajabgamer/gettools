import React from 'react';
import { Box, Typography, useTheme } from '@mui/material';

export function BrandLogoMark({ size = 34 }: { size?: number }) {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';
  const bg = isDark ? '#6E81F2' : '#4D61DA';
  const softTile = isDark ? '#E8ECF9' : '#DCE3FC';
  const midTile = isDark ? '#FFFFFF' : '#FFFFFF';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      style={{
        display: 'block',
        flexShrink: 0,
        filter: isDark
          ? 'drop-shadow(0 1px 2px rgba(0, 0, 0, 0.35))'
          : 'drop-shadow(0 1px 2px rgba(77, 97, 218, 0.28))'
      }}
    >
      <rect width="64" height="64" rx="15" fill={bg} />
      <rect x="13" y="13" width="17" height="17" rx="4" fill={midTile} />
      <rect
        x="34"
        y="13"
        width="17"
        height="11"
        rx="3.5"
        fill={softTile}
        fillOpacity="0.92"
      />
      <rect x="34" y="28" width="17" height="23" rx="4" fill={midTile} />
      <rect
        x="13"
        y="34"
        width="17"
        height="17"
        rx="4"
        fill={midTile}
        fillOpacity="0.48"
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
        <Box display="flex" alignItems="baseline">
          <Typography
            component="span"
            sx={{
              fontWeight: 800,
              fontSize: markSize >= 32 ? '1.18rem' : '1.08rem',
              letterSpacing: '-0.03em',
              color: 'text.primary',
              lineHeight: 1,
              whiteSpace: 'nowrap'
            }}
          >
            toolso
          </Typography>
          <Typography
            component="span"
            sx={{
              fontWeight: 800,
              fontSize: markSize >= 32 ? '1.18rem' : '1.08rem',
              letterSpacing: '-0.03em',
              color: 'primary.main',
              lineHeight: 1,
              whiteSpace: 'nowrap'
            }}
          >
            .me
          </Typography>
        </Box>
      )}
    </Box>
  );
}
