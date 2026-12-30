import { withActivity } from '../../components/experience/activity';
import { labels, stepsOf } from './pipeline';
import { useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Stack,
  TextField,
  Typography
} from '@mui/material';
import { Grid, Rules, Recipe, download } from './engine';
import {
  aiPlan,
  languageModel,
  localPlan,
  batchItem,
  readRecipe
} from './workflows';

export function Planner({
  columns,
  preview
}: {
  columns: string[];
  preview: (rules: Rules) => void;
}) {
  const [text, write] = useState(''),
    [busy, wait] = useState(false),
    [error, fail] = useState('');
  const [proposal, propose] = useState<Rules>();
  async function run(ai: boolean) {
    wait(true);
    fail('');
    propose(undefined);
    try {
      propose(ai ? await aiPlan(text, columns) : localPlan(text, columns));
    } catch (e) {
      fail(e instanceof Error ? e.message : 'Try a different instruction.');
    } finally {
      wait(false);
    }
  }
  const examples = [
    'Trim; remove duplicates',
    'Sort by ' + columns[0] + ' asc',
    'Flag missing ' + columns[1],
    'Lowercase ' + columns[1],
    'Clean INR ' + (columns.find((c) => /price/i.test(c)) || columns[1]),
    'Replace Pending with Review in ' + columns[1]
  ];
  return (
    <Box component="details">
      <Box
        component="summary"
        sx={{ cursor: 'pointer', fontWeight: 650, color: 'primary.main' }}
      >
        Automate with instructions
      </Box>
      <Stack mt={2} spacing={1.3}>
        <TextField
          label="Describe your cleanup"
          value={text}
          onChange={(e) => {
            write(e.target.value);
            propose(undefined);
          }}
          multiline
          minRows={2}
          inputProps={{ maxLength: 500 }}
        />
        <Button
          variant="outlined"
          disabled={busy || !text.trim()}
          onClick={withActivity(() => run(false))}
        >
          Preview commands
        </Button>
        <Typography variant="caption">
          Tap an example to add it. Separate commands with semicolons.
        </Typography>
        {examples.map((s) => (
          <Button
            sx={{
              justifyContent: 'flex-start',
              textAlign: 'left',
              overflowWrap: 'anywhere'
            }}
            size="small"
            key={s}
            disabled={busy}
            onClick={() => {
              write(text ? text + '; ' + s : s);
              propose(undefined);
            }}
          >
            {s}
          </Button>
        ))}
        {languageModel() ? (
          <>
            <Button
              disabled={busy || !text.trim()}
              variant="outlined"
              onClick={withActivity(() => run(true))}
            >
              Ask on-device AI
            </Button>
            <Typography variant="caption">
              Uses the local model with your prompt and column names only.
              Requires a ready English model.
            </Typography>
          </>
        ) : (
          <Typography variant="caption">
            This browser has no on-device AI. Commands run locally.
          </Typography>
        )}
        {busy && <Typography>Preparing steps…</Typography>}
        {error && <Alert severity="warning">{error}</Alert>}
        {proposal && (
          <Box sx={{ overflowWrap: 'anywhere' }}>
            <Typography fontWeight={600}>Proposed recipe</Typography>
            {stepsOf(proposal).map((step, i) => (
              <Typography key={i} variant="body2">
                {i + 1}. {labels[step.op]} ·{' '}
                {[
                  step.column,
                  step.columns?.join(', '),
                  step.mode,
                  step.name,
                  step.find,
                  step.value
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </Typography>
            ))}
            <Button
              onClick={() => {
                preview(proposal);
                propose(undefined);
              }}
            >
              Replace preview steps
            </Button>
          </Box>
        )}
      </Stack>
    </Box>
  );
}
type Result = { name: string; summary: string; grid?: Grid };
export function Recipes({
  items,
  importOne
}: {
  items: Recipe[];
  importOne: (r: Recipe) => void;
}) {
  const [shared, paste] = useState('');
  const [name, setName] = useState(''),
    [reports, set] = useState<Result[]>([]),
    [busy, wait] = useState(false),
    [error, fail] = useState('');
  const recipe = items.find((r) => r.name === name) || items[0];
  async function batch(files: File[]) {
    fail('');
    set([]);
    if (files.length > 10 || files.reduce((n, f) => n + f.size, 0) > 10000000) {
      fail('Choose up to 10 files totalling 10 MB.');
      return;
    }
    wait(true);
    const results: Result[] = [];
    try {
      for (const f of files) {
        try {
          results.push({
            name: f.name,
            ...batchItem(
              new TextDecoder('utf-8', { fatal: true }).decode(
                await f.arrayBuffer()
              ),
              recipe,
              f.name.endsWith('.tsv') ? '\t' : ''
            )
          });
        } catch (e) {
          results.push({
            name: f.name,
            summary: e instanceof Error ? e.message : 'Check the file.'
          });
        }
      }
      set(results);
    } finally {
      wait(false);
    }
  }
  return (
    <Box
      component="details"
      sx={{
        border: 1,
        borderColor: 'divider',
        borderRadius: 3,
        p: 2,
        bgcolor: 'background.paper'
      }}
    >
      <Box component="summary" sx={{ cursor: 'pointer', fontWeight: 650 }}>
        Batch cleanup &amp; recipe files
      </Box>
      <Stack spacing={1.5} mt={1.5}>
        <Typography variant="body2">
          Recipes include column names and replacement text. Review these before
          sharing. Importing a recipe adds it to this browser.
        </Typography>
        <Button component="label" disabled={busy}>
          Import recipe JSON
          <input
            type="file"
            hidden
            accept=".json"
            onChange={async (e) => {
              const f = e.target.files?.[0];
              e.target.value = '';
              if (!f) return;
              try {
                fail('');
                if (f.size > 50000) throw Error('Choose a smaller recipe.');
                const r = readRecipe(await f.text());
                if (
                  !confirm(
                    'Import “' +
                      r.name +
                      '” with columns ' +
                      r.headers.join(', ') +
                      '?'
                  )
                )
                  return;
                importOne(r);
                set([]);
              } catch (err) {
                fail(err instanceof Error ? err.message : 'Invalid recipe.');
              }
            }}
          />
        </Button>
        <Box component="details">
          <Box component="summary" sx={{ cursor: 'pointer', fontWeight: 600 }}>
            Paste a shared recipe
          </Box>
          <TextField
            label="Recipe JSON"
            value={shared}
            onChange={(e) => paste(e.target.value)}
            multiline
            fullWidth
            minRows={2}
            maxRows={5}
            sx={{ mt: 2 }}
          />
          <Button
            disabled={!shared || busy}
            onClick={() => {
              try {
                const item = readRecipe(shared);
                if (
                  confirm(
                    'Save “' +
                      item.name +
                      '” for columns ' +
                      item.headers.join(', ') +
                      '?'
                  )
                ) {
                  importOne(item);
                  paste('');
                  set([]);
                  fail('');
                }
              } catch {
                fail('Invalid recipe. Check the JSON file or shared text.');
              }
            }}
          >
            Save shared recipe
          </Button>
        </Box>
        {recipe && (
          <>
            <TextField
              select
              disabled={busy}
              label="Saved recipe"
              value={recipe.name}
              SelectProps={{ native: true }}
              onChange={(e) => {
                setName(e.target.value);
                set([]);
              }}
            >
              {items.map((r) => (
                <option key={r.name}>{r.name}</option>
              ))}
            </TextField>
            <Button
              onClick={withActivity(async () => {
                try {
                  const text = JSON.stringify(recipe);
                  if (navigator.share && navigator.canShare?.({ text }))
                    await navigator.share({
                      title: 'Toolso.me Tables recipe',
                      text
                    });
                  else {
                    await navigator.clipboard.writeText(text);
                    window.alert(
                      'Recipe JSON copied. It contains settings, not rows.'
                    );
                  }
                } catch (e) {
                  if (!(e instanceof Error && e.name === 'AbortError'))
                    fail('Use Export recipe to share a JSON file.');
                }
              })}
            >
              Share recipe
            </Button>
            <Button
              onClick={() => {
                const a = document.createElement('a');
                a.href = URL.createObjectURL(
                  new Blob([JSON.stringify(recipe)], {
                    type: 'application/json'
                  })
                );
                a.download = 'tables-recipe.json';
                a.click();
                setTimeout(() => URL.revokeObjectURL(a.href), 10000);
              }}
            >
              Export recipe
            </Button>
            <Typography variant="body2">
              Run this recipe on up to ten CSV or TSV files with matching
              headers. Check each result before downloading.
            </Typography>
            <Button variant="outlined" component="label" disabled={busy}>
              Choose batch files
              <input
                hidden
                type="file"
                multiple
                accept=".csv,.tsv"
                onChange={(e) => {
                  batch(Array.from(e.target.files || []));
                  e.target.value = '';
                }}
              />
            </Button>
            {reports.map((r, i) => (
              <Box key={i}>
                <Typography fontWeight={600}>{r.name}</Typography>
                <Typography variant="body2">{r.summary}</Typography>
                {r.grid && (
                  <Button
                    onClick={withActivity(() =>
                      download(
                        r.grid!,
                        'xlsx',
                        undefined,
                        r.name.replace(/\.[^.]+$/, '') + '-clean'
                      ).catch((e) => fail(e.message))
                    )}
                  >
                    Download Excel
                  </Button>
                )}
              </Box>
            ))}
          </>
        )}
        {error && <Alert severity="error">{error}</Alert>}
      </Stack>
    </Box>
  );
}
