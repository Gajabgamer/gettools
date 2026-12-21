import React from 'react';
import {
  AppBar,
  Box,
  IconButton,
  Stack,
  Toolbar,
  Tooltip,
  Typography,
  useTheme
} from '@mui/material';
import MenuIcon from '@mui/icons-material/Menu';
import SearchIcon from '@mui/icons-material/Search';
import DarkModeOutlinedIcon from '@mui/icons-material/DarkModeOutlined';
import LightModeOutlinedIcon from '@mui/icons-material/LightModeOutlined';
import BrightnessAutoOutlinedIcon from '@mui/icons-material/BrightnessAutoOutlined';
import { Mode } from 'components/App';
import { Link } from 'react-router-dom';
import { BrandWordmark } from '../layout/BrandMark';

interface NavbarProps {
  mode: Mode;
  onChangeMode: () => void;
  onToggleSidebar: () => void;
  onOpenSearch: () => void;
  showBrand: boolean;
}

const Navbar: React.FC<NavbarProps> = ({
  mode,
  onChangeMode,
  onToggleSidebar,
  onOpenSearch,
  showBrand
}) => {
  const theme = useTheme();
  const modeLabel =
    mode === 'dark' ? 'Dark' : mode === 'light' ? 'Light' : 'System';

  return (
    <AppBar
      position="sticky"
      elevation={0}
      sx={{
        bgcolor:
          theme.palette.mode === 'dark'
            ? 'rgba(16, 19, 25, 0.9)'
            : 'rgba(255, 255, 255, 0.92)',
        backdropFilter: 'blur(10px)',
        borderBottom: `1px solid ${theme.palette.divider}`,
        color: 'text.primary',
        pt: 'env(safe-area-inset-top, 0px)',
        zIndex: 1050
      }}
    >
      <Toolbar
        sx={{
          minHeight: '60px !important',
          px: { xs: 2, md: 3 },
          gap: 1.5,
          justifyContent: 'space-between'
        }}
      >
        {/* Left: Sidebar toggle + logo (shown whenever sidebar is collapsed or on mobile) */}
        <Stack direction="row" spacing={1.25} alignItems="center" minWidth={0}>
          <IconButton
            className="gt-icon-btn"
            aria-label="Toggle navigation sidebar"
            onClick={onToggleSidebar}
            size="small"
            sx={{
              color: 'text.primary',
              borderRadius: '8px',
              width: 36,
              height: 36,
              '&:hover': { bgcolor: 'background.hover' }
            }}
          >
            <MenuIcon fontSize="small" />
          </IconButton>

          {showBrand && (
            <Link
              to="/"
              style={{
                textDecoration: 'none',
                display: 'flex',
                alignItems: 'center'
              }}
            >
              <BrandWordmark markSize={32} />
            </Link>
          )}
        </Stack>

        {/* Right: Search trigger + Theme toggle */}
        <Stack direction="row" spacing={1} alignItems="center">
          <Box
            component="button"
            type="button"
            aria-label="Search tools"
            onClick={onOpenSearch}
            sx={{
              width: { xs: 36, sm: 240, md: 260 },
              height: 36,
              px: { xs: 0, sm: 1.5 },
              display: 'flex',
              alignItems: 'center',
              justifyContent: { xs: 'center', sm: 'space-between' },
              borderRadius: '8px',
              border: `1px solid ${theme.palette.divider}`,
              bgcolor: 'background.default',
              color: 'text.secondary',
              cursor: 'pointer',
              transition:
                'border-color 150ms ease-out, background-color 150ms ease-out',
              '&:hover': {
                borderColor: 'primary.main',
                bgcolor: 'background.paper',
                color: 'text.primary'
              }
            }}
          >
            <Stack direction="row" spacing={1} alignItems="center" minWidth={0}>
              <SearchIcon sx={{ fontSize: 18, color: 'text.secondary' }} />
              <Typography
                variant="body2"
                noWrap
                sx={{
                  fontSize: '0.8125rem',
                  display: { xs: 'none', sm: 'block' }
                }}
              >
                Search tools...
              </Typography>
            </Stack>
            <Box
              component="kbd"
              sx={{
                display: { xs: 'none', sm: 'inline-block' },
                px: 0.65,
                py: 0.15,
                fontSize: '0.67rem',
                fontFamily: "'JetBrains Mono', monospace",
                bgcolor: 'background.paper',
                border: `1px solid ${theme.palette.divider}`,
                borderRadius: 1,
                color: 'text.secondary'
              }}
            >
              Ctrl+K
            </Box>
          </Box>

          <Tooltip title={`Theme: ${modeLabel} (click to switch)`}>
            <IconButton
              className="gt-icon-btn"
              aria-label={`Switch theme (current: ${modeLabel})`}
              onClick={onChangeMode}
              size="small"
              sx={{
                color: 'text.primary',
                borderRadius: '8px',
                width: 36,
                height: 36,
                border: `1px solid ${theme.palette.divider}`,
                bgcolor: 'background.paper',
                '&:hover': {
                  borderColor: 'primary.main',
                  bgcolor: 'primary.light',
                  color: 'primary.main'
                }
              }}
            >
              {mode === 'dark' ? (
                <DarkModeOutlinedIcon sx={{ fontSize: 18 }} />
              ) : mode === 'light' ? (
                <LightModeOutlinedIcon sx={{ fontSize: 18 }} />
              ) : (
                <BrightnessAutoOutlinedIcon sx={{ fontSize: 18 }} />
              )}
            </IconButton>
          </Tooltip>
        </Stack>
      </Toolbar>
    </AppBar>
  );
};

export default Navbar;
