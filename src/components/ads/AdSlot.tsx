import { useEffect, useRef } from 'react';
import { Box, Typography, useTheme } from '@mui/material';
import { adsConfig, AdSlotName } from 'config/adsConfig';

declare global {
  interface Window {
    adsbygoogle?: Array<Record<string, unknown>>;
  }
}

interface AdSlotProps {
  slot: AdSlotName;
  variant?: 'banner' | 'rail';
}

/**
 * Dedicated ad slot container. Supports horizontal banners (728x90 / responsive)
 * and desktop side rails (160x600). Collapses cleanly when `provider === 'none'`
 * and `showPlaceholders === false`.
 */
export default function AdSlot({ slot, variant = 'banner' }: AdSlotProps) {
  const theme = useTheme();
  const isRail = variant === 'rail';
  const insRef = useRef<HTMLModElement | null>(null);
  const slotId = adsConfig.adsenseSlots[slot];

  useEffect(() => {
    if (
      adsConfig.provider !== 'adsense' ||
      !adsConfig.adsensePublisherId ||
      !slotId ||
      !insRef.current
    ) {
      return;
    }
    const unit = insRef.current;
    const observer = new IntersectionObserver((entries) => {
      if (!entries.some((entry) => entry.isIntersecting) || !unit.offsetWidth)
        return;
      observer.disconnect();
      if (unit.getAttribute('data-adsbygoogle-status')) return;
      try {
        (window.adsbygoogle = window.adsbygoogle || []).push({});
      } catch {
        // Ad blockers may prevent initialization.
      }
    });
    if (unit.parentElement) observer.observe(unit.parentElement);
    return () => observer.disconnect();
  }, [slotId]);

  if (adsConfig.provider === 'none' && !adsConfig.showPlaceholders) {
    return null;
  }

  if (adsConfig.provider === 'adsense') {
    if (!adsConfig.adsensePublisherId || !slotId) return null;

    return (
      <Box
        component="aside"
        aria-label="Advertisement"
        data-ad-slot={slot}
        sx={
          isRail
            ? {
                width: 160,
                minHeight: 600,
                position: 'sticky',
                top: 84,
                overflow: 'hidden'
              }
            : {
                my: 2.5,
                minHeight: 90,
                textAlign: 'center',
                overflow: 'hidden'
              }
        }
      >
        <Typography
          component="div"
          variant="caption"
          color="text.secondary"
          align="center"
          mb={0.75}
        >
          Advertisement
        </Typography>
        <ins
          ref={insRef}
          className="adsbygoogle"
          style={{ display: 'block' }}
          data-ad-client={adsConfig.adsensePublisherId}
          data-ad-slot={slotId}
          data-ad-format={isRail ? 'vertical' : 'auto'}
          data-full-width-responsive={isRail ? 'false' : 'true'}
        />
      </Box>
    );
  }

  return (
    <Box
      component="aside"
      aria-label="Advertisement"
      data-ad-slot={slot}
      sx={
        isRail
          ? {
              width: 160,
              minHeight: 600,
              position: 'sticky',
              top: 84,
              borderRadius: 2,
              border: `1px dashed ${theme.palette.divider}`,
              bgcolor: 'background.paper',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              p: 1
            }
          : {
              my: 2.5,
              minHeight: 90,
              borderRadius: 2,
              border: `1px dashed ${theme.palette.divider}`,
              bgcolor: 'background.paper',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              p: 1.5
            }
      }
    >
      <Typography variant="caption" color="text.secondary">
        {isRail ? 'Ad rail (160x600)' : 'Ad space (728x90)'}
      </Typography>
    </Box>
  );
}
