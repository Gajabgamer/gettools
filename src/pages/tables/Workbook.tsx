import { withActivity } from '../../components/experience/activity';
import { useMemo, useState } from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  TextField,
  Stack,
  Alert,
  Tab,
  Tabs,
  Typography,
  Box
} from '@mui/material';
import { download, Grid } from './engine';
import { project } from './workflows';
import { partition, suggestColumn } from './worksheets';
export function Workbook({
  grid,
  order,
  prompt,
  close
}: {
  grid: Grid;
  order: string[];
  prompt: string;
  close: () => void;
}) {
  const [heading, set] = useState(() => suggestColumn(grid, prompt)),
    [mode, choose] = useState(/complet/i.test(prompt) ? 'status' : 'values'),
    [tab, go] = useState(0),
    [error, fail] = useState(''),
    [busy, wait] = useState(false);
  const result = useMemo(() => {
    try {
      return { parts: partition(grid, heading, mode) };
    } catch (e) {
      return { message: (e as Error).message };
    }
  }, [grid, heading, mode]);
  const parts = result.parts;
  const current = parts?.[tab];
  const sample =
    current && order.length ? project(current.rows.slice(0, 9), order) : [];
  function reset() {
    go(0);
    fail('');
  }
  async function save() {
    if (!parts) return;
    wait(true);
    try {
      await download(
        grid,
        'xlsx',
        undefined,
        'toolso-me-sheets',
        parts.map((p) => ({ name: p.name, rows: project(p.rows, order) }))
      );
    } catch (e) {
      fail((e as Error).message);
    } finally {
      wait(false);
    }
  }
  return (
    <Dialog
      open
      onClose={close}
      fullWidth
      maxWidth="md"
      aria-labelledby="book-title"
    >
      <DialogTitle id="book-title">Split into worksheets</DialogTitle>
      <DialogContent>
        <Stack spacing={2} pt={1}>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
            <TextField
              fullWidth
              select
              SelectProps={{ native: true }}
              label="Group rows by"
              value={mode}
              onChange={(e) => {
                choose(e.target.value);
                reset();
              }}
            >
              <option value="status">Complete / Incomplete labels</option>
              <option value="values">Each distinct value</option>
              <option value="blanks">Any blank cell means incomplete</option>
            </TextField>
            {mode !== 'blanks' && (
              <TextField
                fullWidth
                select
                SelectProps={{ native: true }}
                label="Grouping column"
                InputLabelProps={{ shrink: true }}
                value={heading}
                onChange={(e) => {
                  set(e.target.value);
                  reset();
                }}
              >
                <option value="">Choose a column</option>
                {grid[0].map((h) => (
                  <option key={h}>{h}</option>
                ))}
              </TextField>
            )}
          </Stack>
          {result.message && <Alert severity="info">{result.message}</Alert>}
          {parts && (
            <>
              <Typography>
                {grid.length - 1} rows · {parts.length} worksheets · One Excel
                file
              </Typography>
              {mode === 'status' && parts.length > 2 && (
                <Alert severity="warning">
                  Unrecognized or blank statuses go to Review. Every row is
                  included.
                </Alert>
              )}
              <Tabs variant="scrollable" value={tab} onChange={(_, v) => go(v)}>
                {parts.map((p) => (
                  <Tab
                    key={p.name}
                    label={p.name + ' (' + (p.rows.length - 1) + ')'}
                  />
                ))}
              </Tabs>
              <Box
                sx={{
                  overflow: 'auto',
                  maxHeight: '36vh',
                  '& td,& th': {
                    borderBottom: 1,
                    borderColor: 'divider',
                    p: 1,
                    textAlign: 'left',
                    whiteSpace: 'nowrap',
                    maxWidth: 270,
                    overflow: 'hidden',
                    textOverflow: 'ellipsis'
                  }
                }}
              >
                <table style={{ borderCollapse: 'collapse', width: '100%' }}>
                  <tbody>
                    {sample.map((r, i) => (
                      <tr key={i}>
                        {r.map((v, j) =>
                          i ? <td key={j}>{v}</td> : <th key={j}>{v}</th>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </Box>
              <Typography variant="caption">
                Preview shows up to eight rows per sheet. Includes all rows in
                the applied table and the columns selected in Export. Your
                source stays unchanged.
              </Typography>
            </>
          )}
          {(!order.length || error) && (
            <Alert severity="error">
              {error || 'Select columns in Export first.'}
            </Alert>
          )}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={close}>Close</Button>
        <Button
          disabled={busy || !parts || !order.length}
          variant="contained"
          onClick={withActivity(save)}
        >
          Download workbook
        </Button>
      </DialogActions>
    </Dialog>
  );
}
