import { useState, useEffect } from 'react';
import { IconButton, useTheme } from '@mui/material';
import { Icon } from '@iconify/react';

export default function ScrollToTopButton() {
  const theme = useTheme();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const toggleVisibility = () => {
      setVisible(window.scrollY > 240);
    };
    window.addEventListener('scroll', toggleVisibility);
    return () => window.removeEventListener('scroll', toggleVisibility);
  }, []);

  if (!visible) return null;

  return (
    <IconButton
      onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
      aria-label="Scroll to top"
      sx={{
        position: 'fixed',
        bottom: 64,
        right: 20,
        zIndex: 1200,
        width: 40,
        height: 40,
        bgcolor: 'background.paper',
        color: 'primary.main',
        border: `1px solid ${theme.palette.divider}`,
        '&:hover': {
          bgcolor: 'primary.light',
          borderColor: 'primary.main'
        }
      }}
    >
      <Icon icon="mdi:arrow-up" fontSize={20} />
    </IconButton>
  );
}
