import { Box, TextField, TextFieldProps } from '@mui/material';
import Typography from '@mui/material/Typography';
import React from 'react';

type OwnProps = {
  description?: string;
  value: string | number;
  onOwnChange: (value: string) => void;
  placeholder?: string;
};

const TextFieldWithDesc = ({
  description,
  value,
  onOwnChange,
  placeholder,
  sx,
  ...props
}: TextFieldProps & OwnProps) => {
  return (
    <Box mb={1.75} sx={{ maxWidth: 320 }}>
      <TextField
        fullWidth
        size="small"
        placeholder={placeholder}
        value={value}
        onChange={(event) => onOwnChange(event.target.value)}
        sx={[
          {
            '& .MuiInputBase-input': { fontSize: '0.875rem' }
          },
          ...(Array.isArray(sx) ? sx : sx ? [sx] : [])
        ]}
        {...props}
      />
      {description && (
        <Typography
          sx={{
            mt: 0.6,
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

export default TextFieldWithDesc;
