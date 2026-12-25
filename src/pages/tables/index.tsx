import { useMemo, useState, useRef } from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  Chip,
  Checkbox,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  FormControlLabel,
  Stack,
  TextField,
  Typography,
  alpha
} from '@mui/material';
import { Helmet } from 'react-helmet';
import TableChartOutlined from '@mui/icons-material/TableChartOutlined';
import FileUploadOutlined from '@mui/icons-material/FileUploadOutlined';
import AutoFixHighOutlined from '@mui/icons-material/AutoFixHighOutlined';
import DownloadOutlined from '@mui/icons-material/DownloadOutlined';
import ArrowForward from '@mui/icons-material/ArrowForward';
import LockOutlined from '@mui/icons-material/LockOutlined';
import ContentPasteOutlined from '@mui/icons-material/ContentPasteOutlined';
import {
  Grid,
  Rules,
  Recipe,
  empty,
  parse,
  clean,
  recommend,
  align,
  compare,
  download,
  weekOne,
  weekTwo
} from './engine';

const storage = 'toolso.tables.recipes.v1';
const panel = {
  p: { xs: 2, sm: 3 },
  borderRadius: 3,
  border: 1,
  borderColor: 'divider',
  boxShadow: 'none',
  minWidth: 0
};
const line = {
  display: 'flex',
  gap: 1,
  alignItems: 'center',
  flexWrap: 'wrap'
};
const message = (e: unknown) =>
  e instanceof Error ? e.message : 'Please try again.';
function recipes(): Recipe[] {
  try {
    return JSON.parse(localStorage.getItem(storage) || '[]').filter(
      (r: Recipe) =>
        r.version === 1 &&
        r.headers.includes(r.key) &&
        r.rules &&
        typeof r.name === 'string'
    );
  } catch {
    return [];
  }
}
function Select({
  label,
  value,
  items,
  set,
  optional = false
}: {
  label: string;
  value: string;
  items: string[];
  set: (s: string) => void;
  optional?: boolean;
}) {
  return (
    <TextField
      fullWidth
      size="small"
      select
      label={label}
      value={value}
      onChange={(e) => set(e.target.value)}
      SelectProps={{ native: true }}
      InputLabelProps={{ shrink: true }}
    >
      {optional && <option value="">Off</option>}
      {items.map((x) => (
        <option key={x} value={x}>
          {x}
        </option>
      ))}
    </TextField>
  );
}
function Sheet({
  data,
  indices,
  raw,
  edit
}: {
  data: Grid;
  indices?: number[];
  raw?: Grid;
  edit?: (r: number, c: number, s: string) => void;
}) {
  const [page, go] = useState(0);
  const last = Math.max(0, Math.ceil((data.length - 1) / 30) - 1),
    current = Math.min(page, last),
    offset = current * 30;
  return (
    <Stack spacing={1.5} minWidth={0}>
      <Box
        sx={{
          overflow: 'auto',
          maxHeight: '55vh',
          border: 1,
          borderColor: 'divider',
          borderRadius: 2,
          '& th,& td': {
            textAlign: 'left',
            px: 1.5,
            py: 1.2,
            borderBottom: 1,
            borderColor: 'divider',
            maxWidth: 340,
            overflowWrap: 'anywhere',
            whiteSpace: 'pre-wrap'
          },
          '& th': {
            position: 'sticky',
            top: 0,
            bgcolor: 'background.default',
            zIndex: 1
          },
          '& textarea': {
            background: 'none',
            color: 'inherit',
            font: 'inherit',
            width: '100%',
            minWidth: 112,
            border: 0,
            p: 0
          }
        }}
      >
        <Box
          component="table"
          sx={{ width: '100%', borderSpacing: 0, fontSize: 14 }}
        >
          <thead>
            <tr>
              <th>#</th>
              {data[0].map((h, i) => (
                <th key={i}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data.slice(offset + 1, offset + 31).map((row, i) => {
              const r = indices?.[offset + i] ?? offset + i + 1;
              return (
                <tr key={r}>
                  <td>{r}</td>
                  {row.map((v, c) => {
                    const prev = raw?.[r]?.[c],
                      changed = prev !== undefined && prev !== v;
                    return (
                      <Box
                        component="td"
                        key={c}
                        sx={{
                          bgcolor: changed
                            ? 'action.selected'
                            : !v
                              ? 'action.hover'
                              : undefined
                        }}
                      >
                        {edit ? (
                          <textarea
                            rows={2}
                            aria-label={data[0][c] + ' row ' + r}
                            value={v}
                            onChange={(e) => edit(r, c, e.target.value)}
                          />
                        ) : (
                          <>
                            {changed && (
                              <Typography
                                component="del"
                                display="block"
                                variant="caption"
                                color="text.secondary"
                              >
                                {prev}
                              </Typography>
                            )}
                            {v || <em>Empty</em>}
                          </>
                        )}
                      </Box>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </Box>
      </Box>
      {last > 0 && (
        <Box sx={line}>
          <Button disabled={!current} onClick={() => go(current - 1)}>
            Previous
          </Button>
          Page {current + 1} of {last + 1}
          <Button disabled={current === last} onClick={() => go(current + 1)}>
            Next
          </Button>
        </Box>
      )}
    </Stack>
  );
}
export default function Tables() {
  if (
    import.meta.env.PROD &&
    document.querySelector('script[src*="pagead2.googlesyndication.com"]')
  ) {
    return (
      <Alert severity="info">
        Open the <a href="/tables/">dedicated Tables workspace</a> to keep table
        data separate from advertising scripts.
      </Alert>
    );
  }
  return <Workspace />;
}
function Workspace() {
  const [data, load] = useState<Grid>(),
    [second, pair] = useState<Grid>(),
    [demo, setDemo] = useState(false);
  const [rules, setRules] = useState<Rules>(empty),
    [applied, apply] = useState<Rules>(empty),
    [key, setKey] = useState('');
  const [error, fail] = useState(''),
    [notice, note] = useState('');
  const [saved, save] = useState(recipes),
    [chosen, choose] = useState<Recipe>(),
    [name, rename] = useState('');
  const [modal, show] = useState<'' | 'import' | 'compare' | 'recipe' | 'save'>(
      ''
    ),
    [text, write] = useState(''),
    [sep, delimiter] = useState(''),
    [incoming, stage] = useState<Grid>(),
    [mapping, map] = useState<string[]>([]);
  const [format, output] = useState('xlsx'),
    [editing, edit] = useState(false),
    [original, backup] = useState<Grid>();
  const file = useRef<HTMLInputElement>(null);
  const preview = useMemo(
    () => (data ? clean(data, rules) : undefined),
    [data, rules]
  );
  const next = useMemo(
    () => (second ? clean(second, rules) : undefined),
    [second, rules]
  );
  const diff = useMemo(() => {
    if (!preview || !next) return;
    try {
      return compare(preview.out, next.out, key);
    } catch (e) {
      return message(e);
    }
  }, [preview, next, key]);
  const dirty = JSON.stringify(applied) !== JSON.stringify(rules);
  function clear() {
    fail('');
    note('');
  }
  function close() {
    show('');
    stage(undefined);
    write('');
    delimiter('');
    clear();
  }
  function start(grid: Grid, sample = false, recipe?: Recipe) {
    close();
    load(grid);
    backup(grid);
    pair(undefined);
    setDemo(sample);
    edit(false);
    setRules(recipe?.rules || empty);
    apply(empty);
    setKey(recipe?.key || grid[0][0]);
    rename(recipe?.name || (sample ? 'Weekly supplier update' : ''));
    choose(undefined);
    if (recipe) note('Recipe loaded. Review the preview before applying.');
  }
  function prepare(grid: Grid, expected: string[]) {
    if (grid[0].length !== expected.length)
      throw Error(
        'Expected ' +
          expected.length +
          ' columns. Check your separator or file.'
      );
    stage(grid);
    map(expected.map((c) => (grid[0].includes(c) ? c : '')));
  }
  const expected = modal === 'recipe' ? chosen?.headers : data?.[0];
  function accept() {
    clear();
    try {
      if (incoming && expected) {
        const result = align(incoming, expected, mapping);
        if (modal === 'recipe') start(result, false, chosen);
        else {
          pair(result);
          window.scrollTo(0, 0);
          close();
        }
        return;
      }
      const grid = parse(text, sep);
      if (modal === 'import') start(grid);
      else if (expected) prepare(grid, expected);
    } catch (e) {
      fail(message(e));
    }
  }
  async function read(f?: File) {
    if (!f) return;
    clear();
    try {
      if (f.size > 5000000) throw Error('Choose a file under 5 MB.');
      const s = new TextDecoder('utf-8', { fatal: true }).decode(
        await f.arrayBuffer()
      );
      if (s.includes('\0')) throw Error('Use a UTF-8 CSV or TSV file.');
      write(s);
      delimiter(f.name.endsWith('.tsv') ? '\t' : '');
    } catch (e) {
      fail(message(e));
    }
  }
  function store(items: Recipe[]) {
    try {
      localStorage.setItem(storage, JSON.stringify(items));
      save(items);
      return true;
    } catch {
      fail('Browser storage is unavailable. You can still export your table.');
      return false;
    }
  }
  function reset() {
    if (
      !demo &&
      !confirm(
        'Close these tables? Download any results you want to keep first.'
      )
    )
      return;
    load(undefined);
    backup(undefined);
    pair(undefined);
    choose(undefined);
    clear();
  }
  const header = data?.[0] || [];
  const info = (
    <>
      {error && <Alert severity="error">{error}</Alert>}
      {notice && <Alert severity="success">{notice}</Alert>}
    </>
  );
  const downloadData = (grid: Grid, type: string, report?: Grid) => {
    clear();
    download(grid, type, report).catch((e) => fail(message(e)));
  };
  return (
    <Box
      sx={{
        maxWidth: data ? 1320 : 810,
        mx: 'auto',
        py: { xs: 2, md: 4 },
        width: '100%',
        minWidth: 0,
        overflowWrap: 'anywhere'
      }}
    >
      <Helmet>
        <title>Tables – Clean and compare CSV files | Toolso.me</title>
        <link rel="canonical" href="https://toolso.me/tables" />
        <meta
          name="description"
          content="Clean messy CSV and TSV files, save repeatable recipes, compare rows by key and export changes to Excel. Process tables in your browser without an account."
        />
      </Helmet>
      <Stack spacing={2.5}>
        <Stack alignItems="center" spacing={1.25} textAlign="center">
          {!data && (
            <Box
              sx={{
                display: 'grid',
                placeItems: 'center',
                width: 60,
                height: 60,
                borderRadius: 4,
                bgcolor: (t) => alpha(t.palette.primary.main, 0.11),
                color: 'primary.main'
              }}
            >
              <TableChartOutlined sx={{ fontSize: 34 }} />
            </Box>
          )}
          <Typography
            component="h1"
            variant="h3"
            fontWeight={800}
            sx={{
              fontSize: { xs: 32, md: data ? 36 : 44 },
              letterSpacing: '-.04em'
            }}
          >
            Tables
          </Typography>
          <Typography color="text.secondary">
            {data
              ? 'Review your data and export the result.'
              : 'Clean a table once. Reuse the steps and see what changed next time.'}
          </Typography>
        </Stack>
        {!modal && info}
        {!data ? (
          <>
            <Card sx={{ ...panel, p: { xs: 2, sm: 3 } }}>
              <Stack spacing={2.5}>
                <Stack
                  alignItems="center"
                  textAlign="center"
                  spacing={1.75}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    show('import');
                    read(e.dataTransfer.files[0]);
                  }}
                  sx={{
                    border: '1.5px dashed',
                    borderColor: (t) => alpha(t.palette.primary.main, 0.5),
                    bgcolor: (t) => alpha(t.palette.primary.main, 0.035),
                    borderRadius: 3,
                    px: 2,
                    py: { xs: 3, sm: 5 }
                  }}
                >
                  <FileUploadOutlined color="primary" sx={{ fontSize: 38 }} />
                  <Typography variant="h6" fontWeight={700}>
                    Drop a CSV or TSV file here
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    Or paste a table copied from a spreadsheet. Include the
                    column names.
                  </Typography>
                  <Box sx={{ ...line, justifyContent: 'center' }}>
                    <Button
                      variant="contained"
                      onClick={() => {
                        show('import');
                        file.current?.click();
                      }}
                    >
                      Choose file
                    </Button>
                    <Button
                      variant="outlined"
                      startIcon={<ContentPasteOutlined />}
                      onClick={() => show('import')}
                    >
                      Paste data
                    </Button>
                  </Box>
                </Stack>
                <Box sx={{ ...line, justifyContent: 'space-between' }}>
                  <Box>
                    <Typography fontWeight={700}>
                      Try the two-week demo
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      Clean a supplier list and spot a price drop.
                    </Typography>
                  </Box>
                  <Button
                    endIcon={<ArrowForward />}
                    onClick={() => start(parse(weekOne), true)}
                  >
                    Try demo
                  </Button>
                </Box>
              </Stack>
            </Card>
            <Stack
              direction="row"
              alignItems="center"
              justifyContent="center"
              spacing={1}
              color="text.secondary"
            >
              <LockOutlined fontSize="small" />
              <Typography variant="body2">
                Data stays in this tab. Only recipes you save are kept on this
                device.
              </Typography>
            </Stack>
            {saved.length > 0 && (
              <Card sx={panel}>
                <Typography variant="h6">Saved recipes</Typography>
                {saved.map((r) => (
                  <Box key={r.name} sx={{ ...line, mt: 2 }}>
                    <Box flex={1}>
                      <Typography fontWeight={600}>{r.name}</Typography>
                      <Typography variant="caption">
                        {r.headers.length} columns · Key {r.key}
                      </Typography>
                    </Box>
                    <Button
                      variant="outlined"
                      onClick={() => {
                        choose(r);
                        show('recipe');
                      }}
                    >
                      Run recipe
                    </Button>
                    <Button
                      color="error"
                      onClick={() => {
                        if (confirm('Delete this recipe?'))
                          store(saved.filter((v) => v !== r));
                      }}
                    >
                      Delete
                    </Button>
                  </Box>
                ))}
              </Card>
            )}
            <Box
              sx={{
                display: 'grid',
                gridTemplateColumns: { xs: '1fr', sm: 'repeat(3,1fr)' },
                gap: 2
              }}
            >
              {[
                [
                  '01',
                  'Clean',
                  'Remove exact duplicates and review changes before applying.'
                ],
                [
                  '02',
                  'Compare',
                  'Match records by ID even if rows or columns move.'
                ],
                [
                  '03',
                  'Export',
                  'Get Excel with a changes sheet, or download CSV, TSV or JSON.'
                ]
              ].map(([id, h, p]) => (
                <Box key={id} sx={{ p: 1 }}>
                  <Typography color="primary" fontWeight={700}>
                    {id} · {h}
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    {p}
                  </Typography>
                </Box>
              ))}
            </Box>
          </>
        ) : null}

        {data && preview && (
          <>
            {demo && (
              <Alert severity="info">
                {second
                  ? 'Look for the price drop on 0012 and the restocked hub on 0014.'
                  : dirty
                    ? 'Review the highlighted changes, then apply the cleanup.'
                    : applied.unique
                      ? 'Try next week’s file. Match SKU to Item ID to compare the lists.'
                      : 'Select Suggest fixes to remove the repeated stand, clean prices and standardize availability.'}
              </Alert>
            )}
            <Box sx={{ ...line, justifyContent: 'space-between' }}>
              <Box sx={line}>
                <Chip
                  label={demo ? 'Supplier demo' : 'Current table'}
                  color="primary"
                  variant="outlined"
                />
                <Typography variant="body2">
                  {data.length - 1} rows · {header.length} columns
                </Typography>
              </Box>
              <Button onClick={reset}>
                {demo ? 'Exit demo' : 'Close tables'}
              </Button>
            </Box>
            {typeof diff === 'string' ? (
              <Alert severity="warning">{diff}</Alert>
            ) : (
              diff && (
                <Card sx={panel}>
                  <Stack spacing={2}>
                    <Typography variant="h6" fontWeight={700}>
                      {dirty ? 'Change preview' : 'What changed'}
                    </Typography>
                    <Box sx={line}>
                      {Object.entries(diff.totals).map(([k, v]) => (
                        <Chip
                          key={k}
                          color={
                            k === 'added'
                              ? 'success'
                              : k === 'removed'
                                ? 'error'
                                : k === 'changed'
                                  ? 'primary'
                                  : 'default'
                          }
                          variant="outlined"
                          label={v + ' ' + k}
                        />
                      ))}
                    </Box>
                    {diff.report.length > 1 ? (
                      <Sheet data={diff.report} />
                    ) : (
                      <Typography>No differences found.</Typography>
                    )}
                    <Button
                      disabled={dirty}
                      onClick={() => downloadData(diff.report, 'csv')}
                    >
                      Download changes CSV
                    </Button>
                  </Stack>
                </Card>
              )
            )}
            <Box
              sx={{
                display: 'grid',
                gridTemplateColumns: {
                  xs: 'minmax(0,1fr)',
                  md: 'minmax(0,1fr) 300px'
                },
                alignItems: 'start',
                gap: 2
              }}
            >
              <Stack spacing={2} minWidth={0}>
                <Card sx={panel}>
                  <Stack spacing={2} minWidth={0}>
                    <Box sx={{ ...line, justifyContent: 'space-between' }}>
                      <Typography variant="h6" fontWeight={700}>
                        {editing
                          ? 'Edit source'
                          : dirty
                            ? 'Cleanup preview'
                            : 'First table'}
                      </Typography>
                      {!second && (
                        <Button onClick={() => edit(!editing)}>
                          {editing ? 'Done editing' : 'Edit source'}
                        </Button>
                      )}
                    </Box>
                    {editing ? (
                      <>
                        <Typography variant="caption">
                          Changes affect this run only. Restore the imported
                          cells at any time.
                        </Typography>
                        <Sheet
                          data={data}
                          edit={(r, c, s) =>
                            load(
                              data.map((row, i) =>
                                i === r
                                  ? row.map((v, j) => (c === j ? s : v))
                                  : row
                              )
                            )
                          }
                        />
                        <Button onClick={() => load(original)}>
                          Restore original cells
                        </Button>
                      </>
                    ) : (
                      <>
                        <Sheet
                          data={preview.out}
                          indices={preview.indexes}
                          raw={data}
                        />
                        <Box sx={line}>
                          <Chip
                            size="small"
                            label={preview.removed + ' duplicates removed'}
                          />
                          <Chip
                            size="small"
                            label={preview.changed + ' cells changed'}
                          />
                          <Chip
                            size="small"
                            label={preview.missing + ' empty cells'}
                          />
                        </Box>
                      </>
                    )}
                    {preview.invalid > 0 && (
                      <Alert severity="warning">
                        {preview.invalid} unrecognized prices left unchanged.
                      </Alert>
                    )}
                  </Stack>
                </Card>
                {second && next && (
                  <Card sx={panel}>
                    <Stack spacing={2}>
                      <Box sx={{ ...line, justifyContent: 'space-between' }}>
                        <Typography variant="h6">Second table</Typography>
                        <Button onClick={() => pair(undefined)}>
                          Remove second file
                        </Button>
                      </Box>
                      <Sheet
                        data={next.out}
                        indices={next.indexes}
                        raw={second}
                      />
                      <Typography variant="body2">
                        {next.removed} duplicates removed · {next.changed} cells
                        changed · {next.missing} empty cells
                      </Typography>
                      {next.invalid > 0 && (
                        <Alert severity="warning">
                          {next.invalid} unrecognized prices left unchanged.
                        </Alert>
                      )}
                    </Stack>
                  </Card>
                )}
              </Stack>
              <Card sx={panel}>
                <Stack spacing={1.75}>
                  <Typography variant="h6" fontWeight={700}>
                    Cleanup recipe
                  </Typography>
                  <Button
                    startIcon={<AutoFixHighOutlined />}
                    variant="outlined"
                    disabled={editing}
                    onClick={() => {
                      setRules(recommend(header));
                      clear();
                    }}
                  >
                    Suggest fixes
                  </Button>
                  <Box>
                    {(
                      [
                        ['unique', 'Remove exact duplicates'],
                        ['trim', 'Trim outer spaces']
                      ] as const
                    ).map(([k, label]) => (
                      <FormControlLabel
                        key={k}
                        control={
                          <Checkbox
                            size="small"
                            checked={rules[k]}
                            onChange={(e) => {
                              clear();
                              setRules({ ...rules, [k]: e.target.checked });
                            }}
                          />
                        }
                        label={<Typography variant="body2">{label}</Typography>}
                      />
                    ))}
                  </Box>
                  <Select
                    optional
                    label="Clean INR prices"
                    value={rules.price}
                    items={header.filter((h) => h !== rules.stock)}
                    set={(price) => {
                      clear();
                      setRules({ ...rules, price });
                    }}
                  />
                  {rules.price && (
                    <Typography variant="caption">
                      Remove ₹, INR and grouping commas. Treat “—” as empty.
                    </Typography>
                  )}
                  <Select
                    optional
                    label="Replace values in"
                    value={rules.stock}
                    items={header.filter((h) => h !== rules.price)}
                    set={(stock) => {
                      clear();
                      setRules({ ...rules, stock });
                    }}
                  />
                  {rules.stock && (
                    <>
                      <TextField
                        size="small"
                        label="Find whole cell"
                        value={rules.find}
                        onChange={(e) =>
                          setRules({ ...rules, find: e.target.value })
                        }
                      />
                      <TextField
                        size="small"
                        label="Replace with"
                        value={rules.replacement}
                        onChange={(e) =>
                          setRules({ ...rules, replacement: e.target.value })
                        }
                      />
                      <Typography variant="caption">
                        Ignores letter case. Leave the replacement blank to
                        clear matching cells.
                      </Typography>
                    </>
                  )}
                  {dirty ? (
                    <>
                      <Button
                        disabled={editing}
                        variant="contained"
                        onClick={() => {
                          apply(rules);
                          clear();
                        }}
                      >
                        Apply cleanup
                      </Button>
                      <Button
                        onClick={() => {
                          setRules(applied);
                          clear();
                        }}
                      >
                        Cancel preview
                      </Button>
                    </>
                  ) : (
                    <Button
                      disabled={
                        editing ||
                        JSON.stringify(rules) === JSON.stringify(empty)
                      }
                      onClick={() => {
                        setRules(empty);
                        apply(empty);
                        clear();
                      }}
                    >
                      Undo cleanup
                    </Button>
                  )}
                  <Divider />
                  <Select
                    label="Unique comparison key"
                    items={header}
                    value={key}
                    set={setKey}
                  />
                  <Button
                    disabled={dirty || editing}
                    variant="outlined"
                    onClick={() => show('save')}
                  >
                    Save recipe
                  </Button>
                  {!second && (
                    <Button
                      disabled={dirty || editing}
                      variant="contained"
                      onClick={() => {
                        clear();
                        show('compare');
                        if (demo) prepare(parse(weekTwo), header);
                      }}
                    >
                      {demo ? 'Try next week’s file' : 'Compare another file'}
                    </Button>
                  )}
                </Stack>
              </Card>
            </Box>
            <Card sx={panel}>
              <Stack spacing={1.5}>
                <Box sx={{ ...line, justifyContent: 'space-between' }}>
                  <Typography fontWeight={700}>
                    {next ? 'Export second table' : 'Export table'}
                  </Typography>
                  <Box sx={line}>
                    <Box width={120}>
                      <Select
                        label="Format"
                        items={['xlsx', 'csv', 'tsv', 'json']}
                        value={format}
                        set={output}
                      />
                    </Box>
                    <Button
                      disabled={dirty || editing || typeof diff === 'string'}
                      startIcon={<DownloadOutlined />}
                      variant="contained"
                      onClick={() =>
                        downloadData(
                          next?.out || preview.out,
                          format,
                          typeof diff === 'object' ? diff.report : undefined
                        )
                      }
                    >
                      Download
                    </Button>
                  </Box>
                </Box>
                <Typography variant="caption" color="text.secondary">
                  {dirty
                    ? 'Apply or cancel the preview to export.'
                    : format === 'xlsx'
                      ? 'Excel stores values as text to preserve IDs. Comparisons include a Changes sheet.'
                      : format === 'json'
                        ? 'All values export as strings.'
                        : 'Spreadsheet formulas are escaped. Use Excel format to preserve leading zeros.'}
                </Typography>
              </Stack>
            </Card>
          </>
        )}
      </Stack>
      <input
        ref={file}
        hidden
        type="file"
        accept=".csv,.tsv,.txt"
        onChange={(e) => {
          read(e.target.files?.[0]);
          e.target.value = '';
        }}
      />
      <Dialog fullWidth maxWidth="sm" open={!!modal} onClose={close}>
        <DialogTitle>
          {modal === 'save'
            ? 'Save recipe'
            : incoming
              ? 'Match columns'
              : modal === 'compare'
                ? 'Import second table'
                : modal === 'recipe'
                  ? 'Run ' + chosen?.name
                  : 'Import table'}
        </DialogTitle>
        <DialogContent>
          <Stack spacing={2} pt={1}>
            {info}
            {modal === 'save' ? (
              <>
                <TextField
                  label="Recipe name"
                  value={name}
                  inputProps={{ maxLength: 65 }}
                  onChange={(e) => rename(e.target.value)}
                />
                <Typography variant="body2">
                  Save column names, key, replacement text and cleanup settings
                  in this browser. No rows or files are saved.
                </Typography>
              </>
            ) : incoming && expected ? (
              <>
                <Typography variant="body2">
                  Match each original column to its heading in the new file.
                  Confirm new names before continuing.
                </Typography>
                {expected.map((h, i) => (
                  <TextField
                    key={h}
                    select
                    label={h}
                    value={mapping[i] || ''}
                    SelectProps={{ native: true }}
                    InputLabelProps={{ shrink: true }}
                    onChange={(e) =>
                      map(mapping.map((v, j) => (i === j ? e.target.value : v)))
                    }
                  >
                    <option value="">Choose column</option>
                    {incoming[0].map((x) => (
                      <option key={x} value={x}>
                        {x}
                      </option>
                    ))}
                  </TextField>
                ))}
                <Typography variant="caption">
                  {incoming.length - 1} incoming rows
                </Typography>
              </>
            ) : (
              <>
                <Button
                  variant="outlined"
                  onClick={() => file.current?.click()}
                >
                  Browse files
                </Button>
                <TextField
                  label="Paste CSV or spreadsheet data"
                  multiline
                  minRows={6}
                  maxRows={10}
                  value={text}
                  onChange={(e) => write(e.target.value)}
                  placeholder={'ID,Product,Price\n0012,Stand,1299'}
                />
                <TextField
                  select
                  label="Separator"
                  value={sep}
                  SelectProps={{ native: true }}
                  InputLabelProps={{ shrink: true }}
                  onChange={(e) => delimiter(e.target.value)}
                >
                  {[
                    ['', 'Auto detect'],
                    [',', 'Comma'],
                    ['\t', 'Tab'],
                    [';', 'Semicolon'],
                    ['|', 'Pipe']
                  ].map(([v, l]) => (
                    <option key={l} value={v}>
                      {l}
                    </option>
                  ))}
                </TextField>
                <Typography variant="caption">
                  UTF-8 with a header row · 5 MB · up to 20,000 rows, 100
                  columns and 250,000 cells
                </Typography>
              </>
            )}
          </Stack>
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button onClick={close}>Cancel</Button>
          {modal === 'save' ? (
            <Button
              variant="contained"
              disabled={!name.trim()}
              onClick={() => {
                if (
                  saved.some((r) => r.name === name.trim()) &&
                  !confirm('Replace the existing recipe?')
                )
                  return;
                if (
                  store([
                    {
                      version: 1,
                      name: name.trim(),
                      headers: header,
                      key,
                      rules
                    },
                    ...saved.filter((r) => r.name !== name.trim())
                  ])
                ) {
                  close();
                  note('Recipe saved on this device.');
                }
              }}
            >
              Save on device
            </Button>
          ) : (
            <Button
              variant="contained"
              disabled={!incoming && !text.trim()}
              onClick={accept}
            >
              {incoming ? 'Confirm mapping' : 'Import'}
            </Button>
          )}
        </DialogActions>
      </Dialog>
    </Box>
  );
}
