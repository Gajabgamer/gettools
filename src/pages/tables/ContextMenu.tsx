import { useMemo, useState } from 'react';
import {
  Box,
  Button,
  Checkbox,
  FormControlLabel,
  Radio,
  RadioGroup,
  Stack,
  TextField,
  Typography,
  Alert
} from '@mui/material';
import { attachment, Mode, Range } from './context';
import type { Grid } from './engine';
const options = [
  [
    'private',
    'Private',
    'Local commands by default. Optional Groq planning uses your prompt, headings, types and step context.'
  ],
  [
    'summary',
    'Smart context',
    'Send headings and counts of blank, numeric and distinct cells. No cell values.'
  ],
  [
    'selection',
    'Selected cells',
    'Direct edits like “Set it to TBD” preview locally. For questions, send only the highlighted values and headings.'
  ],
  [
    'sheet',
    'Full sheet',
    'Send all current preview values and headings, including rows hidden by Find and columns excluded from export.'
  ]
] as const;
export function ContextMenu({
  cloud,
  allow,
  close,
  draft,
  type,
  grid,
  range,
  submit,
  metadata
}: {
  cloud: boolean;
  allow: (v: boolean) => void;
  close: () => void;
  draft: string;
  type: (s: string) => void;
  grid: Grid;
  range?: Range;
  submit: (s: string, label: string) => void;
  metadata: object;
}) {
  const [hide, mute] = useState(() => {
    try {
      return localStorage.getItem('tables.hideReminder') === '1';
    } catch {
      return false;
    }
  });
  const [mode, set] = useState<Mode>('private');
  const data = useMemo(() => {
    try {
      return { value: attachment(mode, grid, range) };
    } catch (e) {
      return { error: (e as Error).message };
    }
  }, [mode, grid, range]);
  const body = JSON.stringify({
    instruction: draft.trim(),
    analysis: data.value
  });
  const issue =
    data.error ||
    (data.value &&
    (data.value.headers.length > 100 ||
      data.value.headers.some((h) => h.length > 120))
      ? 'Use up to 100 columns with headings under 121 characters.'
      : '') ||
    (data.value?.rows?.some((row) => row.length !== data.value?.headers.length)
      ? 'Select a new range.'
      : '') ||
    (new TextEncoder().encode(body).length > 24000
      ? 'This request exceeds 24 KB. Use fewer cells or a shorter question.'
      : '');
  return (
    <section
      className="ts-context"
      aria-label="Context options"
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          e.stopPropagation();
          close();
        }
      }}
    >
      <div className="ts-inline">
        <strong>Assistant context</strong>
        <button aria-label="Close options" onClick={close}>
          ×
        </button>
      </div>
      <Stack spacing={0.5}>
        <RadioGroup value={mode} onChange={(e) => set(e.target.value as Mode)}>
          {options.map(([id, name, desc]) => (
            <FormControlLabel
              key={id}
              value={id}
              control={<Radio size="small" />}
              sx={{ alignItems: 'flex-start', py: 0.1 }}
              label={
                <Box component="span" sx={{ display: 'block' }}>
                  <Typography component="span" display="block" fontWeight={600}>
                    {name}
                  </Typography>
                  <Typography
                    component="span"
                    display="block"
                    variant="body2"
                    color="text.secondary"
                  >
                    {id === mode ? desc : ''}
                  </Typography>
                </Box>
              }
            />
          ))}
        </RadioGroup>
        {mode === 'private' ? (
          <>
            <FormControlLabel
              control={
                <Checkbox
                  checked={cloud}
                  onChange={(e) => allow(e.target.checked)}
                />
              }
              label="Use Groq for natural language"
            />
            {cloud && (
              <details>
                <summary>Inspect planning request</summary>
                <pre
                  style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}
                >
                  {JSON.stringify(metadata, null, 2)}
                </pre>
              </details>
            )}
          </>
        ) : (
          <>
            <Typography variant="body2">
              One reply from Groq. Review proposed actions before applying.
            </Typography>
            <TextField
              multiline
              minRows={2}
              label="Question for Groq"
              value={draft}
              onChange={(e) => type(e.target.value)}
              inputProps={{ maxLength: 1200 }}
            />
            {issue ? (
              <Alert severity="warning">{issue}</Alert>
            ) : (
              <>
                <Typography variant="caption">
                  Sending once ·{' '}
                  {data.value?.rows?.length ?? data.value?.rowCount} rows ·{' '}
                  {data.value?.headers.length} columns
                </Typography>
                <details>
                  <summary>Inspect request before sending</summary>
                  <Box
                    component="pre"
                    sx={{
                      maxHeight: 170,
                      overflow: 'auto',
                      p: 1.5,
                      bgcolor: 'action.hover',
                      borderRadius: 2,
                      fontSize: 12,
                      whiteSpace: 'pre-wrap',
                      overflowWrap: 'anywhere'
                    }}
                  >
                    {JSON.stringify(JSON.parse(body), null, 2)}
                  </Box>
                </details>
              </>
            )}
          </>
        )}
      </Stack>
      {(mode !== 'private' || cloud) && !hide && (
        <div className="ts-reminder">
          Check for sensitive information before sharing with Groq.
          <button
            onClick={() => {
              mute(true);
              try {
                localStorage.setItem('tables.hideReminder', '1');
              } catch {
                /* per session only */
              }
            }}
          >
            Don’t show again
          </button>
        </div>
      )}
      <div className="ts-inline">
        <Button onClick={close}>
          {mode === 'private' ? 'Done' : 'Cancel'}
        </Button>
        {mode !== 'private' && (
          <Button
            variant="contained"
            disabled={!!issue || !draft.trim()}
            onClick={() => submit(body, options.find((o) => o[0] === mode)![1])}
          >
            Send once to Groq
          </Button>
        )}
      </div>
    </section>
  );
}
