import React from 'react';
import {
  Box,
  MenuItem,
  Select,
  SelectChangeEvent,
  Typography
} from '@mui/material';

interface Option<T extends string | boolean> {
  label: string;
  value: T;
}

const SelectWithDesc = <T extends string | boolean>({
  selected,
  options,
  onChange,
  description
}: {
  selected: T;
  options: Option<T>[];
  onChange: (value: T) => void;
  description: string;
}) => {
  const handleChange = (event: SelectChangeEvent<T>) => {
    const newValue =
      typeof selected === 'boolean'
        ? event.target.value === 'true'
        : event.target.value;
    onChange(newValue as T);
  };

  return (
    <Box mb={1.75} sx={{ maxWidth: 320 }}>
      <Select
        fullWidth
        size="small"
        displayEmpty
        value={selected}
        onChange={handleChange}
        sx={{ fontSize: '0.875rem' }}
      >
        {options.map((option) => (
          <MenuItem
            key={option.label}
            value={option.value.toString()}
            sx={{ fontSize: '0.875rem' }}
          >
            {option.label}
          </MenuItem>
        ))}
      </Select>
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

export default SelectWithDesc;
