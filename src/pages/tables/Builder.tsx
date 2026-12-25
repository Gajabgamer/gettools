import { useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Chip,
  Stack,
  TextField,
  Typography,
  Checkbox,
  FormControlLabel,
  IconButton,
  Tooltip
} from '@mui/material';
import Up from '@mui/icons-material/KeyboardArrowUp';
import Down from '@mui/icons-material/KeyboardArrowDown';
import Close from '@mui/icons-material/Close';
import {
  labels,
  Op,
  Step,
  tests,
  locales,
  currencies,
  Conflict,
  Decision,
  execute
} from './pipeline';
import { inspect, template } from './quality';
import type { Grid } from './engine';

const row = {
  display: 'flex',
  alignItems: 'center',
  gap: 0.5,
  flexWrap: 'wrap'
};
function Choice({
  title,
  items,
  value,
  set,
  blank
}: {
  title: string;
  items: string[];
  value: string;
  set: (v: string) => void;
  blank?: string;
}) {
  return (
    <TextField
      fullWidth
      size="small"
      select
      SelectProps={{ native: true }}
      InputLabelProps={{ shrink: true }}
      label={title}
      value={value}
      onChange={(e) => set(e.target.value)}
    >
      {blank && <option value="">{blank}</option>}
      {items.map((x) => (
        <option key={x} value={x}>
          {x}
        </option>
      ))}
    </TextField>
  );
}
export function initial(op: Op, heads: string[]): Step {
  const column = heads[0];
  switch (op) {
    case 'trim':
      return { op };
    case 'dedupe':
      return { op, columns: [], mode: 'review' };
    case 'join':
      return { op, columns: heads.slice(0, 2), name: 'Combined', value: ' ' };
    case 'constant':
      return { op, name: 'Label', value: '' };
    case 'split':
      return { op, column, name: 'First part', value: 'Remainder', find: ' ' };
    case 'shuffle':
      return { op, seed: Date.now() };
    case 'sort':
      return { op, columns: [column], mode: 'asc' };
    case 'date':
      return { op, column, mode: 'DMY', value: 'YMD' };
    case 'money':
      return { op, column, mode: 'USD', locale: 'en-US' };
    case 'filter':
      return { op, column, mode: 'not empty' };
    case 'case':
      return { op, column, mode: 'title' };
    case 'replace':
      return { op, column, mode: 'whole' };
    case 'regex':
      return { op, column, flags: 'g' };
    default:
      return { op, column };
  }
}
function Options({
  step: s,
  heads,
  update
}: {
  step: Step;
  heads: string[];
  update: (v: Partial<Step>) => void;
}) {
  const field = (
    title: string,
    k: 'name' | 'value' | 'find' | 'match' | 'flags'
  ) => (
    <TextField
      size="small"
      fullWidth
      label={title}
      value={s[k] ?? ''}
      inputProps={{ maxLength: 160 }}
      onChange={(e) => update({ [k]: e.target.value })}
    />
  );
  const multi = ['dedupe', 'join', 'sort'].includes(s.op);
  const mode = (title: string, items: string[]) => (
    <Choice
      title={title}
      items={items}
      value={s.mode || items[0]}
      set={(mode) => update({ mode })}
    />
  );
  const columns = s.columns || [];
  return (
    <Stack spacing={1.6} mt={1.5}>
      {multi ? (
        <Box>
          <Typography variant="caption">
            {s.op === 'dedupe'
              ? 'No selection matches the entire row. Blank keys stay separate.'
              : 'Select columns in the order you want.'}
          </Typography>
          <Box sx={{ ...row, mt: 0.75, maxHeight: 150, overflow: 'auto' }}>
            {heads.map((h) => (
              <Chip
                size="small"
                key={h}
                variant={columns.includes(h) ? 'filled' : 'outlined'}
                color={columns.includes(h) ? 'primary' : 'default'}
                label={
                  (columns.includes(h) ? columns.indexOf(h) + 1 + ' · ' : '') +
                  h
                }
                onClick={() =>
                  update({
                    columns: columns.includes(h)
                      ? columns.filter((x) => x !== h)
                      : [...columns, h]
                  })
                }
              />
            ))}
          </Box>
        </Box>
      ) : (
        !['constant', 'shuffle'].includes(s.op) && (
          <Choice
            title="Column"
            blank={s.op === 'trim' ? 'All columns' : undefined}
            items={heads}
            value={s.column || ''}
            set={(column) => update({ column })}
          />
        )
      )}
      {s.op === 'dedupe' && columns.length > 0 && (
        <>
          {mode('Different rows with the same key', [
            'review',
            'latest',
            'first',
            'last',
            'both',
            'merge'
          ])}
          {s.mode === 'latest' && (
            <Choice
              title="Latest date (YYYY-MM-DD)"
              items={heads}
              value={s.column || ''}
              set={(column) => update({ column })}
            />
          )}
          <Typography variant="caption">
            Exact matches collapse. Merge fills blanks only. Conflicting values
            require review.
          </Typography>
        </>
      )}
      {s.op === 'sort' && mode('Direction', ['asc', 'desc'])}
      {s.op === 'case' &&
        mode('Letter case', ['title', 'sentence', 'lower', 'upper'])}
      {s.op === 'replace' && (
        <>
          {mode('Match', ['whole', 'exact', 'literal'])}
          <Typography variant="caption">
            Whole ignores case. Exact matches the entire cell including case.
            Literal replaces each matching substring.
          </Typography>
        </>
      )}
      {['replace', 'regex'].includes(s.op) && (
        <>
          {field(
            s.op === 'regex'
              ? 'RE2 pattern'
              : s.mode === 'literal'
                ? 'Find text'
                : 'Find whole cell',
            'find'
          )}
          {field('Replace with', 'value')}
        </>
      )}
      {s.op === 'regex' && (
        <>
          {field('Flags (g, i, m)', 'flags')}
          <Typography variant="caption">
            Use $1 for a captured group. Lookarounds and backreferences in
            patterns are unsupported.
          </Typography>
        </>
      )}
      {['prefix', 'suffix', 'fill', 'constant', 'join'].includes(s.op) &&
        field(s.op === 'join' ? 'Separator' : 'Value', 'value')}
      {['constant', 'join'].includes(s.op) && field('New column name', 'name')}
      {s.op === 'split' && (
        <>
          {field('Split at first occurrence of', 'find')}
          {field('Left column', 'name')}
          {field('Right column', 'value')}
        </>
      )}
      {s.op === 'date' && (
        <>
          {mode('Input order', ['DMY', 'MDY', 'YMD'])}
          <Choice
            title="Output order"
            items={['YMD', 'DMY', 'MDY']}
            value={s.value || 'YMD'}
            set={(value) => update({ value })}
          />
          <Typography variant="caption">
            Use a four-digit year. Unrecognized dates stay unchanged.
          </Typography>
        </>
      )}
      {s.op === 'money' && (
        <>
          {mode('Currency', currencies)}
          <Choice
            title="Number locale"
            items={locales}
            value={s.locale || 'en-US'}
            set={(locale) => update({ locale })}
          />
          <Typography variant="caption">
            Input and output use the selected locale. No exchange-rate
            conversion.
          </Typography>
        </>
      )}
      {s.op === 'phone' && (
        <Typography variant="caption">
          Keep digits and an initial +. Invalid numbers stay unchanged.
        </Typography>
      )}
      {s.op === 'email' && (
        <Typography variant="caption">
          Trim and lowercase addresses with valid basic syntax.
        </Typography>
      )}
      {s.op === 'filter' && (
        <>
          {mode('Keep rows where value is', tests)}
          {!['empty', 'not empty'].includes(s.mode || '') &&
            field('Compare to', 'value')}
        </>
      )}
      {s.op === 'shuffle' && (
        <Button onClick={() => update({ seed: Date.now() })}>
          Shuffle again
        </Button>
      )}
      {!['sort', 'shuffle', 'filter'].includes(s.op) && (
        <>
          <Choice
            blank="All rows"
            title="Only when"
            items={heads}
            value={s.when || ''}
            set={(when) => update({ when })}
          />
          {s.when && (
            <>
              <Choice
                title="Condition"
                items={tests}
                value={s.test || 'equals'}
                set={(test) => update({ test })}
              />
              {!['empty', 'not empty'].includes(s.test || '') &&
                field('Condition value', 'match')}
            </>
          )}
        </>
      )}
    </Stack>
  );
}

export function Builder({
  steps,
  set,
  grid,
  report,
  types
}: {
  steps: Step[];
  set: (v: Step[]) => void;
  grid: Grid;
  report: ReturnType<typeof execute>;
  types: string[];
}) {
  const [open, expand] = useState(-1);
  const move = (i: number, j: number) => {
    const a = steps.slice();
    a.splice(j, 0, ...a.splice(i, 1));
    set(a);
    expand(j);
  };
  const change = (i: number, v: Partial<Step>) =>
    set(steps.map((s, j) => (i === j ? { ...s, ...v } : s)));
  const quick = (op: Op, title: string) => {
    const index = steps.findIndex(
      (s) => s.op === op && !s.column && !s.columns?.length && !s.when && !s.off
    );
    return (
      <FormControlLabel
        sx={{ m: 0 }}
        label={<Typography variant="body2">{title}</Typography>}
        control={
          <Checkbox
            size="small"
            checked={index >= 0}
            onChange={() => {
              if (index >= 0) set(steps.filter((_, j) => j !== index));
              else if (op === 'trim') set([{ op }, ...steps]);
              else set([...steps, { op }]);
              expand(-1);
            }}
          />
        }
      />
    );
  };
  return (
    <Stack spacing={1.4}>
      <Choice
        title="Start with a template"
        blank="Select a template"
        items={['Basic cleanup', 'Contacts', 'Mailing list', 'Catalogue']}
        value=""
        set={(kind) => {
          if (kind) {
            set(template(kind, grid, types));
            expand(-1);
          }
        }}
      />
      <Box>
        {quick('trim', 'Trim outer spaces')}
        {quick('dedupe', 'Remove exact duplicates')}
      </Box>
      <Typography variant="caption" color="text.secondary">
        Steps run from top to bottom. Select a step to edit it.
      </Typography>
      {steps.map((s, i) => (
        <Box
          key={i}
          sx={{
            border: 1,
            borderColor: open === i ? 'primary.main' : 'divider',
            borderRadius: 2,
            p: 1.25
          }}
        >
          <Box sx={row}>
            <Button
              size="small"
              sx={{
                flex: 1,
                justifyContent: 'flex-start',
                textAlign: 'left',
                textTransform: 'none'
              }}
              aria-expanded={open === i}
              onClick={() => expand(open === i ? -2 : i)}
            >
              {i + 1}. {labels[s.op]}
            </Button>
            <Tooltip title="Move up">
              <span>
                <IconButton
                  size="small"
                  aria-label={'Move step ' + (i + 1) + ' up'}
                  disabled={!i}
                  onClick={() => move(i, i - 1)}
                >
                  <Up />
                </IconButton>
              </span>
            </Tooltip>
            <Tooltip title="Move down">
              <span>
                <IconButton
                  size="small"
                  aria-label={'Move step ' + (i + 1) + ' down'}
                  disabled={i === steps.length - 1}
                  onClick={() => move(i, i + 1)}
                >
                  <Down />
                </IconButton>
              </span>
            </Tooltip>
            <IconButton
              size="small"
              aria-label={'Delete step ' + (i + 1)}
              onClick={() => {
                set(steps.filter((_, j) => j !== i));
                expand(-1);
              }}
            >
              <Close fontSize="small" />
            </IconButton>
          </Box>
          <Box sx={row}>
            <Checkbox
              size="small"
              sx={{ p: 0.5 }}
              inputProps={{ 'aria-label': 'Enable step ' + (i + 1) }}
              checked={!s.off}
              onChange={() => change(i, { off: !s.off })}
            />
            <Typography
              variant="caption"
              color="text.secondary"
              sx={{ flex: 1 }}
            >
              {[
                s.column || s.columns?.join(', ') || s.name,
                s.mode,
                s.when && 'if ' + s.when,
                s.off
                  ? 'Paused'
                  : !report.problem
                    ? report.counts[i] + ' affected'
                    : ''
              ]
                .filter(Boolean)
                .join(' · ')}
            </Typography>
          </Box>
          {(open === i ||
            (open === -1 && s.op === 'replace' && steps.length <= 4)) && (
            <Options
              step={s}
              heads={report.schemas[i] || grid[0]}
              update={(v) => change(i, v)}
            />
          )}
        </Box>
      ))}
      <TextField
        select
        size="small"
        SelectProps={{ native: true }}
        value=""
        onChange={(e) => {
          const key = e.target.value as Op;
          if (key) {
            set([...steps, initial(key, report.out[0])]);
            expand(steps.length);
          }
        }}
        inputProps={{ 'aria-label': 'Add transformation' }}
      >
        <option value="">＋ Add transformation</option>
        {Object.entries(labels).map(([key, title]) => (
          <option key={key} value={key}>
            {title}
          </option>
        ))}
      </TextField>
      {report.problem && <Alert severity="error">{report.problem}</Alert>}
    </Stack>
  );
}
export function Quality({
  before,
  after,
  filter,
  select
}: {
  before: ReturnType<typeof inspect>;
  after: ReturnType<typeof inspect>;
  filter: string;
  select: (s: string) => void;
}) {
  return (
    <Box
      sx={{
        p: 2,
        borderRadius: 3,
        bgcolor: 'background.paper',
        border: 1,
        borderColor: 'divider'
      }}
    >
      <Box sx={{ ...row, gap: 1.5 }}>
        <Typography fontWeight={750}>Data quality</Typography>
        <Typography fontWeight={700} color="primary">
          {before.score ?? '—'} → {after.score ?? '—'} / 100
        </Typography>
        <Typography variant="body2" color="text.secondary">
          {after.affected} rows to review
        </Typography>
        {Array.from(after.issues, ([k, v]) => (
          <Chip
            size="small"
            color={filter === k ? 'primary' : 'default'}
            label={k + ' · ' + v.size}
            key={k}
            onClick={() => select(k === filter ? '' : k)}
          />
        ))}
      </Box>
      <Box
        sx={{ mt: 1.5, height: 5, bgcolor: 'action.hover', borderRadius: 5 }}
      >
        <Box
          sx={{
            height: '100%',
            width: (after.score || 0) + '%',
            borderRadius: 5,
            bgcolor: after.score === 100 ? 'success.main' : 'primary.main'
          }}
        />
      </Box>
      <Box component="details" mt={1}>
        <Box component="summary" sx={{ cursor: 'pointer', fontSize: 13 }}>
          How the score works &amp; detected types
        </Box>
        <Typography variant="body2" my={1}>
          Percentage of rows without a detected issue before and after cleanup.
          Each affected row counts once. Counts on the buttons are rows, not
          cells. A repeated key flags later conflicting rows. Format checks are
          estimates. Select an issue to see matching rows in the first table.
        </Typography>
        <Box sx={row}>
          {after.types.map((t, i) => (
            <Chip
              key={i}
              size="small"
              variant="outlined"
              label={after.heads[i] + ' · ' + t}
            />
          ))}
        </Box>
      </Box>
    </Box>
  );
}
export function Resolve({
  items,
  decide
}: {
  items: Conflict[];
  decide: (id: string, d: Decision) => void;
}) {
  const [page, go] = useState(0);
  if (!items.length) return null;
  const index = Math.min(page, items.length - 1),
    c = items[index];
  return (
    <Box
      id="conflicts"
      sx={{
        scrollMarginTop: 125,
        border: 1,
        borderColor: 'divider',
        borderRadius: 3,
        p: 2,
        bgcolor: 'background.paper'
      }}
    >
      <Typography fontWeight={700}>
        Review duplicate keys · {items.filter((x) => !x.decision).length}{' '}
        unresolved
      </Typography>
      <Typography variant="body2">
        {c.side === 'B' ? 'Second table' : 'First table'} · Group {index + 1} of{' '}
        {items.length}. Choices made here apply to this run only.
      </Typography>
      <Box
        sx={{
          overflow: 'auto',
          maxHeight: 240,
          my: 1,
          '& td,& th': {
            textAlign: 'left',
            borderBottom: 1,
            borderColor: 'divider',
            p: 1,
            whiteSpace: 'pre'
          }
        }}
      >
        <table>
          <thead>
            <tr>
              <th>Row</th>
              {c.headers.map((h) => (
                <th key={h}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {c.rows.map((r, j) => (
              <tr key={j}>
                <td>{c.indices[j]}</td>
                {r.map((v, i) => (
                  <td key={i}>{v || '—'}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </Box>
      <Box sx={row}>
        {(['first', 'last', 'both', 'merge'] as Decision[]).map((d) => (
          <Button
            key={d}
            size="small"
            disabled={d === 'merge' && !c.mergeable}
            variant={c.decision === d ? 'contained' : 'outlined'}
            onClick={() => decide(c.id, d)}
          >
            {d === 'merge' ? 'Merge blanks' : 'Keep ' + d}
          </Button>
        ))}
        <Button disabled={index === 0} onClick={() => go(index - 1)}>
          Previous group
        </Button>
        <Button
          disabled={index === items.length - 1}
          onClick={() => go(index + 1)}
        >
          Next group
        </Button>
      </Box>
    </Box>
  );
}
