import React, { ChangeEvent, useEffect, useRef, useState } from 'react';
import { Box, Stack, TextField, TextFieldProps, useTheme } from '@mui/material';
import Typography from '@mui/material/Typography';

interface ColorSelectorProps {
  value: string;
  onColorChange: (val: string) => void;
  description: string;
}

const ColorSelector: React.FC<ColorSelectorProps & TextFieldProps> = ({
  value = '#ffffff',
  onColorChange,
  description,
  ...props
}) => {
  const theme = useTheme();
  const [color, setColor] = useState<string>(value);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setColor(value);
  }, [value]);

  const handleColorChange = (event: ChangeEvent<HTMLInputElement>) => {
    const val = event.target.value;
    setColor(val);
    onColorChange(val);
  };

  return (
    <Box mb={1.75} sx={{ maxWidth: 260 }}>
      <Stack direction="row" spacing={1} alignItems="center">
        <Box
          component="button"
          type="button"
          aria-label="Pick color"
          onClick={() => inputRef.current?.click()}
          sx={{
            width: 36,
            height: 36,
            borderRadius: '8px',
            border: `1px solid ${theme.palette.divider}`,
            bgcolor: color,
            cursor: 'pointer',
            flexShrink: 0
          }}
        />
        <TextField
          fullWidth
          size="small"
          value={color}
          onChange={handleColorChange}
          inputProps={{
            style: {
              fontFamily: "'JetBrains Mono', monospace",
              fontSize: '0.8125rem'
            }
          }}
          {...props}
        />
        <input
          ref={inputRef}
          type="color"
          value={/^#[0-9a-fA-F]{6}$/.test(color) ? color : '#ffffff'}
          onChange={handleColorChange}
          style={{
            position: 'absolute',
            width: 1,
            height: 1,
            opacity: 0,
            pointerEvents: 'none'
          }}
          tabIndex={-1}
          aria-hidden="true"
        />
      </Stack>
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

export default ColorSelector;
