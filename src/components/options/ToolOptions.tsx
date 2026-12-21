import { Box, Stack, useTheme } from '@mui/material';
import TuneIcon from '@mui/icons-material/Tune';
import Typography from '@mui/material/Typography';
import React, { ReactNode } from 'react';
import { FormikProps, FormikValues, useFormikContext } from 'formik';
import ToolOptionGroups, { ToolOptionGroup } from './ToolOptionGroups';

export type UpdateField<T> = <Y extends keyof T>(field: Y, value: T[Y]) => void;
type NonEmptyArray<T> = [T, ...T[]];
export type GetGroupsType<T> = (
  formikProps: FormikProps<T> & { updateField: UpdateField<T> }
) => NonEmptyArray<ToolOptionGroup>;

export default function ToolOptions<T extends FormikValues>({
  children,
  getGroups,
  vertical
}: {
  children?: ReactNode;
  getGroups: GetGroupsType<T> | null;
  vertical?: boolean;
}) {
  const theme = useTheme();
  const formikContext = useFormikContext<T>();

  if (!getGroups) {
    return null;
  }

  const updateField: UpdateField<T> = (field, value) => {
    formikContext.setFieldValue(field as string, value);
  };

  const groups = getGroups({ ...formikContext, updateField });
  if (!groups || groups.length === 0) {
    return null;
  }

  return (
    <Box
      component="section"
      aria-label="Tool settings"
      sx={{
        mt: 3,
        mb: 2,
        borderRadius: '12px',
        bgcolor: 'background.paper',
        border: `1px solid ${theme.palette.divider}`,
        overflow: 'hidden'
      }}
    >
      <Stack
        direction="row"
        spacing={1}
        alignItems="center"
        sx={{
          px: 2.5,
          py: 1.35,
          bgcolor: 'background.lightSecondary',
          borderBottom: `1px solid ${theme.palette.divider}`
        }}
      >
        <TuneIcon sx={{ fontSize: 17, color: 'primary.main' }} />
        <Typography
          component="h2"
          sx={{
            fontSize: '0.8125rem',
            fontWeight: 600,
            color: 'text.primary',
            lineHeight: 1.3
          }}
        >
          Settings
        </Typography>
      </Stack>

      <Box sx={{ p: { xs: 2, md: 2.5 } }}>
        <ToolOptionGroups groups={groups} vertical={vertical} />
        {children && <Box mt={2}>{children}</Box>}
      </Box>
    </Box>
  );
}
