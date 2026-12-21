import React, { ReactNode } from 'react';
import { Box } from '@mui/material';

export default function ToolInputAndResult({
  input,
  result
}: {
  input?: ReactNode;
  result?: ReactNode;
}) {
  if (!input && !result) return null;

  return (
    <Box
      id="tool"
      sx={{
        display: 'grid',
        gridTemplateColumns: {
          xs: '1fr',
          md:
            input && result ? 'minmax(0, 1fr) minmax(0, 1fr)' : 'minmax(0, 1fr)'
        },
        gap: 2.5,
        alignItems: 'stretch',
        width: '100%'
      }}
    >
      {input && <Box sx={{ minWidth: 0 }}>{input}</Box>}
      {result && <Box sx={{ minWidth: 0 }}>{result}</Box>}
    </Box>
  );
}
