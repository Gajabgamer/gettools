import React, { useState } from 'react';
import { Box, Button, Menu, MenuItem } from '@mui/material';
import {
  AppsRounded,
  CheckRounded,
  CodeRounded,
  DashboardOutlined,
  DevicesRounded,
  KeyboardArrowDownRounded,
  MenuBookRounded,
  TuneRounded
} from '@mui/icons-material';
import { Link } from 'react-router-dom';
import {
  EXTENSION_GROUPS,
  ExtensionGroup,
  LIVE_EXTENSIONS
} from '../../data/extensions';

const icons = {
  all: AppsRounded,
  desk: DashboardOutlined,
  'cross-device': DevicesRounded,
  students: MenuBookRounded,
  developers: CodeRounded
};

const categories = EXTENSION_GROUPS.map(({ id, label }) => ({
  id,
  label,
  Icon: icons[id],
  count:
    id === 'desk'
      ? null
      : id === 'all'
        ? LIVE_EXTENSIONS.length
        : LIVE_EXTENSIONS.filter((item) => item.group === id).length,
  to:
    id === 'all'
      ? '/extensions'
      : id === 'desk'
        ? '/extensions/desk'
        : '/extensions?view=' + id
}));

export default function ExtensionCategories({
  group
}: {
  group: 'all' | ExtensionGroup;
}) {
  const [anchor, setAnchor] = useState<HTMLButtonElement | null>(null);
  const active = categories.find((item) => item.id === group)!;
  const close = () => setAnchor(null);
  const linkProps = (item: typeof active) => ({
    to: item.to,
    reloadDocument:
      item.id !== group && (item.id === 'desk' || group === 'desk'),
    'aria-current': item.id === group ? ('page' as const) : undefined
  });

  return (
    <Box
      component="nav"
      id="extension-catalog"
      aria-label="Extension categories"
      sx={{
        scrollMarginTop: '80px',
        mb: 3.25,
        display: 'flex',
        gap: 1,
        flexWrap: 'wrap',
        '& #category-trigger': { display: 'none' },
        '@container (max-width: 680px)': {
          mb: 2,
          '& > a': { display: 'none' },
          '& #category-trigger': { display: 'flex' }
        }
      }}
    >
      {categories.map((item) => (
        <Button
          key={item.id}
          component={Link}
          {...linkProps(item)}
          size="small"
          variant={group === item.id ? 'contained' : 'outlined'}
          sx={{
            textTransform: 'none',
            fontWeight: 600,
            boxShadow: 'none',
            borderRadius: '999px',
            px: 1.75,
            minHeight: 36
          }}
        >
          {item.label}
          {item.count !== null && <span>&nbsp;({item.count})</span>}
        </Button>
      ))}
      <Button
        id="category-trigger"
        fullWidth
        aria-haspopup="menu"
        aria-expanded={Boolean(anchor)}
        aria-controls={anchor ? 'extension-category-menu' : undefined}
        onClick={(event) => setAnchor(event.currentTarget)}
        variant="outlined"
        sx={{
          bgcolor: 'background.paper',
          borderRadius: '10px',
          minHeight: 44,
          textTransform: 'none',
          gap: 1,
          px: 1.5,
          fontSize: '0.8125rem'
        }}
      >
        <TuneRounded sx={{ fontSize: 18, color: 'text.secondary' }} />
        <Box component="span" sx={{ mr: 'auto', color: 'text.secondary' }}>
          Category
        </Box>
        <strong>{active.label}</strong>
        <KeyboardArrowDownRounded
          sx={{
            fontSize: 19,
            transform: anchor ? 'rotate(180deg)' : undefined,
            transition: 'transform 150ms'
          }}
        />
      </Button>
      <Menu
        anchorEl={anchor}
        open={Boolean(anchor)}
        onClose={close}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}
        transformOrigin={{ vertical: 'top', horizontal: 'left' }}
        MenuListProps={{
          id: 'extension-category-menu',
          'aria-label': 'Choose category',
          sx: { p: 0.5 }
        }}
        PaperProps={{
          sx: {
            mt: 0.75,
            width: anchor?.offsetWidth,
            borderRadius: '12px',
            border: 1,
            borderColor: 'divider',
            boxShadow: '0 8px 24px rgba(15,23,42,.14)'
          }
        }}
      >
        {categories.map((item) => (
          <MenuItem
            key={item.id}
            component={Link}
            {...linkProps(item)}
            selected={group === item.id}
            onClick={(event) => {
              if (group === item.id) event.preventDefault();
              close();
            }}
            sx={{
              borderRadius: '8px',
              gap: 1.25,
              minHeight: 44,
              px: 1.25,
              fontSize: '0.875rem',
              fontWeight: 500,
              '&.Mui-selected': { color: 'primary.main', fontWeight: 600 }
            }}
          >
            <item.Icon sx={{ fontSize: 18 }} />
            {item.label}
            <Box
              component="span"
              sx={{ ml: 'auto', color: 'text.secondary', fontSize: '0.75rem' }}
            >
              {item.count}
            </Box>
            {group === item.id && <CheckRounded sx={{ fontSize: 18 }} />}
          </MenuItem>
        ))}
      </Menu>
    </Box>
  );
}
