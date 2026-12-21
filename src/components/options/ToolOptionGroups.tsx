import Typography from '@mui/material/Typography';
import React, { ReactNode } from 'react';
import { Box, useTheme } from '@mui/material';

export interface ToolOptionGroup {
  title: string;
  component: ReactNode;
}

export default function ToolOptionGroups({
  groups,
  vertical
}: {
  groups: ToolOptionGroup[];
  vertical?: boolean;
}) {
  const theme = useTheme();
  const count = groups.length;

  const columnsDesktop = vertical
    ? 'minmax(0, 1fr)'
    : count === 1
      ? 'minmax(0, 1fr)'
      : count === 2
        ? 'minmax(0, 1fr) minmax(0, 1fr)'
        : 'repeat(auto-fit, minmax(260px, 1fr))';

  return (
    <Box
      sx={{
        display: 'grid',
        gridTemplateColumns: {
          xs: 'minmax(0, 1fr)',
          md: columnsDesktop
        },
        gap: 3,
        alignItems: 'start',
        width: '100%'
      }}
    >
      {groups.map((group, idx) => {
        const showDivider = !vertical && count > 1 && idx > 0;
        return (
          <Box
            key={group.title}
            sx={{
              minWidth: 0,
              pl: showDivider ? { xs: 0, md: 3 } : 0,
              borderLeft: showDivider
                ? { xs: 'none', md: `1px solid ${theme.palette.divider}` }
                : 'none',
              pt: showDivider ? { xs: 2.5, md: 0 } : 0,
              borderTop: showDivider
                ? { xs: `1px solid ${theme.palette.divider}`, md: 'none' }
                : 'none',
              maxWidth: count === 1 && !vertical ? 640 : 'none'
            }}
          >
            <Typography
              component="h3"
              sx={{
                mb: 1.5,
                fontSize: '0.72rem',
                fontWeight: 600,
                letterSpacing: '0.07em',
                textTransform: 'uppercase',
                color: 'text.secondary',
                lineHeight: 1.4
              }}
            >
              {group.title}
            </Typography>
            <Box sx={{ '& > *:last-child': { mb: 0 } }}>{group.component}</Box>
          </Box>
        );
      })}
    </Box>
  );
}
