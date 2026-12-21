import { Box, Radio, Stack } from '@mui/material';
import Typography from '@mui/material/Typography';
import React from 'react';

interface SimpleRadioProps {
  title: string;
  description?: string;
  checked: boolean;
  onClick: () => void;
}

const SimpleRadio: React.FC<SimpleRadioProps> = ({
  onClick,
  title,
  description,
  checked
}) => {
  return (
    <Box mb={1.5}>
      <Stack
        direction="row"
        spacing={0.75}
        sx={{ cursor: 'pointer', display: 'inline-flex' }}
        alignItems="center"
        onClick={onClick}
      >
        <Radio size="small" sx={{ p: 0.25 }} checked={checked} />
        <Typography
          component="span"
          sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.primary' }}
        >
          {title}
        </Typography>
      </Stack>
      {description && (
        <Typography
          sx={{
            pl: '30px',
            mt: 0.35,
            fontSize: '0.75rem',
            lineHeight: 1.45,
            color: 'text.secondary'
          }}
        >
          {description}
        </Typography>
      )}
    </Box>
  );
};

export default SimpleRadio;
