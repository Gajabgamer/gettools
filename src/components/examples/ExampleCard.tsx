import {
  Box,
  Card,
  CardContent,
  Stack,
  Typography,
  useTheme
} from '@mui/material';
import ArrowDownwardIcon from '@mui/icons-material/ArrowDownward';
import ExampleOptions from './ExampleOptions';
import { GetGroupsType } from '@components/options/ToolOptions';

export interface ExampleCardProps<T> {
  title: string;
  description: string;
  sampleText?: string;
  sampleResult: string;
  sampleOptions: T;
  changeInputResult: (newInput: string | undefined, newOptions: T) => void;
  getGroups: GetGroupsType<T> | null;
}

export default function ExampleCard<T>({
  title,
  description,
  sampleText,
  sampleResult,
  sampleOptions,
  changeInputResult,
  getGroups
}: ExampleCardProps<T>) {
  const theme = useTheme();
  return (
    <Card
      onClick={() => changeInputResult(sampleText, sampleOptions)}
      sx={{
        bgcolor: 'background.paper',
        height: '100%',
        borderRadius: '12px',
        border: `1px solid ${theme.palette.divider}`,
        cursor: 'pointer',
        transition:
          'border-color 150ms ease-out, background-color 150ms ease-out',
        '&:hover': {
          borderColor: 'primary.main',
          bgcolor: 'background.lightSecondary'
        }
      }}
    >
      <CardContent sx={{ p: 2, '&:last-child': { pb: 2 } }}>
        <Typography
          component="h3"
          sx={{
            fontSize: '0.9rem',
            fontWeight: 600,
            color: 'text.primary',
            mb: 0.5
          }}
        >
          {title}
        </Typography>
        <Typography
          variant="body2"
          color="text.secondary"
          sx={{ fontSize: '0.78rem', mb: 1.5 }}
        >
          {description}
        </Typography>

        <Stack spacing={1} alignItems="stretch">
          {sampleText && (
            <Box
              component="pre"
              sx={{
                m: 0,
                p: 1.25,
                borderRadius: '8px',
                border: `1px solid ${theme.palette.divider}`,
                bgcolor: 'background.default',
                fontFamily: "'JetBrains Mono', monospace",
                fontSize: '0.75rem',
                color: 'text.primary',
                whiteSpace: 'pre-wrap',
                overflowWrap: 'anywhere',
                maxHeight: 110,
                overflow: 'auto'
              }}
            >
              {sampleText}
            </Box>
          )}

          <Box display="flex" justifyContent="center">
            <ArrowDownwardIcon sx={{ fontSize: 16, color: 'text.secondary' }} />
          </Box>

          <Box
            component="pre"
            sx={{
              m: 0,
              p: 1.25,
              borderRadius: '8px',
              border: `1px solid ${theme.palette.divider}`,
              bgcolor: 'background.default',
              fontFamily: "'JetBrains Mono', monospace",
              fontSize: '0.75rem',
              color: 'text.primary',
              whiteSpace: 'pre-wrap',
              overflowWrap: 'anywhere',
              maxHeight: 110,
              overflow: 'auto'
            }}
          >
            {sampleResult}
          </Box>

          <ExampleOptions options={sampleOptions} getGroups={getGroups} />
        </Stack>
      </CardContent>
    </Card>
  );
}
