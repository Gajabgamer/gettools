import React from 'react';
import Typography from '@mui/material/Typography';

export default function InputHeader({ title }: { title: string }) {
  return (
    <Typography
      component="h2"
      sx={{
        mb: 1,
        fontSize: '0.8125rem',
        fontWeight: 600,
        letterSpacing: '0.01em',
        color: 'text.primary',
        lineHeight: 1.4
      }}
    >
      {title}
    </Typography>
  );
}
