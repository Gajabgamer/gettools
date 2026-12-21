import React from 'react';
import { Box, Checkbox, FormControlLabel, Typography } from '@mui/material';

const CheckboxWithDesc = ({
  title,
  description,
  checked,
  onChange,
  disabled
}: {
  title: string;
  description?: string;
  checked: boolean;
  onChange: (value: boolean) => void;
  disabled?: boolean;
}) => {
  const handleChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    onChange(event.target.checked);
  };

  return (
    <Box mb={1.75}>
      <FormControlLabel
        sx={{
          alignItems: 'center',
          m: 0,
          gap: 0.75
        }}
        control={
          <Checkbox
            size="small"
            sx={{ p: 0.25 }}
            checked={checked}
            onChange={handleChange}
            disabled={disabled}
          />
        }
        label={
          <Typography
            component="span"
            sx={{
              fontSize: '0.875rem',
              fontWeight: 500,
              color: 'text.primary'
            }}
          >
            {title}
          </Typography>
        }
      />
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

export default CheckboxWithDesc;
