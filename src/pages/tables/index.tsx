import { useProgress } from '../../components/experience/Feedback';
import { PackList, PackRun } from './PackPanel';
import { Config, defaults, detect } from './packs';
import type { Part } from './worksheets';
import { Portal, ThemeProvider, useTheme, createTheme } from '@mui/material';
import { Workbook } from './Workbook';
import { patchCells } from './cellActions';
import { Assistant } from './Assistant';
import { Spreadsheet } from './Grid';
import Undo from '@mui/icons-material/Undo';
import Redo from '@mui/icons-material/Redo';
import AutoAwesomeOutlined from '@mui/icons-material/AutoAwesomeOutlined';
import Close from '@mui/icons-material/Close';
import './workspace.css';
import { Builder, Quality, Resolve } from './Builder';
import { Step, Decision, stepsOf } from './pipeline';
import { inspect, template } from './quality';
import { useNavigate } from 'react-router-dom';
import Papa from 'papaparse';
import { sendTable } from './transfer';
import { Columns } from './Columns';
import { snapshot, restore, project } from './workflows';
import { Planner, Recipes } from './Automation';
import { fromCells, append } from './workflows';
import { useEffect, useMemo, useState, useRef } from 'react';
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
function Excluded({ source, kept }: { source: Grid; kept: number[] }) {
  const ids = new Set(kept);
  const lost = source.map((_, i) => i).filter((i) => i && !ids.has(i));
  return lost.length ? (
    <Sheet data={[source[0], ...lost.map((i) => source[i])]} indices={lost} />
  ) : (
    <Typography variant="caption">No source rows excluded.</Typography>
  );
}
export default function Tables() {
  const base = useTheme();
  const theme = useMemo(
    () =>
      createTheme(base, {
        components: {
          MuiButton: {
            styleOverrides: {
              root: {
                '&.MuiButton-containedPrimary:not(.Mui-disabled)': {
                  backgroundColor:
                    base.palette.mode === 'dark' ? '#74D99F' : '#107C41',
                  color: base.palette.mode === 'dark' ? '#111b16' : 'white',
                  '&:hover': {
                    backgroundColor:
                      base.palette.mode === 'dark' ? '#96e6b7' : '#095c32'
                  }
                },
                '&.MuiButton-outlinedPrimary:not(.Mui-disabled)': {
                  borderColor:
                    base.palette.mode === 'dark' ? '#427458' : '#a4ceaf',
                  color: base.palette.mode === 'dark' ? '#74D99F' : '#095c32'
                }
              }
            }
          }
        },
        palette: {
          primary: {
            main: base.palette.mode === 'dark' ? '#74D99F' : '#107C41',
            light: '#51a779',
            dark: '#095C32',
            contrastText: base.palette.mode === 'dark' ? '#111b16' : '#fff'
          }
        }
      }),
    [base]
  );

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

  return (
    <ThemeProvider theme={theme}>
      <Workspace />
    </ThemeProvider>
  );
}
function Workspace() {
  const themeMode = useTheme().palette.mode;
  const [secondary, setSecondary] = useState('');
  const [excluded, exclude] = useState<string[]>([]);
  const [order, setOrder] = useState<string[]>([]);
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
  const [modal, show] = useState<
      '' | 'import' | 'compare' | 'append' | 'recipe' | 'save'
    >(''),
    [text, write] = useState(''),
    [sep, delimiter] = useState(''),
    [incoming, stage] = useState<Grid>(),
    [mapping, map] = useState<string[]>([]);
  const [workbook, splitWorkbook] = useState('');
  const [format, output] = useState('xlsx'),
    [editing, edit] = useState(false),
    [original, backup] = useState<Grid>();
  const file = useRef<HTMLInputElement>(null);
  const [busy, wait] = useState(''),
    [sheets, options] = useState<string[]>([]),
    [sheet, pick] = useState(0),
    [warning, warn] = useState(''),
    [image, picture] = useState('');
  useProgress(!!busy);
  const [ack, check] = useState(false);
  const current = useRef<AbortController>();
  const book = useRef<File>();
  const [prior, undoAppend] = useState<Grid>();
  const [query, search] = useState('');

  const [dock, open] = useState(''),
    [width, resize] = useState(360),
    [selected, select] = useState<string[]>([]),
    [range, setRange] = useState<import('./context').Range>(),
    [jump, focusChanges] = useState(0);
  const [help, toggleHelp] = useState(false),
    [title, setTitle] = useState('Spreadsheet'),
    filename = useRef('');
  const [hover, peek] = useState(false);
  useEffect(() => {
    if (data && innerWidth >= 1280) {
      try {
        localStorage.setItem(
          'tables.dock',
          JSON.stringify({ width, collapsed: !dock })
        );
      } catch {
        /* Preferences are optional in private browsing. */
      }
    }
  }, [data, dock, width]);
  const [pack, startPack] = useState<Config>(),
    [part, view] = useState<Part>(),
    [locate, goTo] = useState<number>();
  const [find, showFind] = useState(false);
  type Entry = {
    data: Grid;
    rules: Rules;
    choices: Record<string, Decision>;
    order: string[];
    excluded: string[];
  };
  const [past, back] = useState<Entry[]>([]),
    [future, forward] = useState<Entry[]>([]);
  function capture(): Entry {
    return { data: data!, rules: applied, choices, order, excluded };
  }
  function checkpoint() {
    back([...past.slice(-14), capture()]);
    forward([]);
  }
  function restoreEntry(v: Entry) {
    load(v.data);
    setRules(v.rules);
    apply(v.rules);
    decide(v.choices);
    setOrder(v.order);
    exclude(v.excluded);
    select([]);
    setRange(undefined);
    remember([]);
    clear();
  }
  function undo() {
    if (!past.length || dirty) return;
    forward([...future, capture()]);
    restoreEntry(past[past.length - 1]);
    back(past.slice(0, -1));
  }
  function redo() {
    if (!future.length || dirty) return;
    back([...past, capture()]);
    restoreEntry(future[future.length - 1]);
    forward(future.slice(0, -1));
  }
  function commit() {
    if (blocked || !dirty) return;
    edit(false);
    checkpoint();
    apply(rules);
    clear();
    remember([]);
  }
  function discard() {
    setRules(applied);
    remember([]);
    clear();
  }
  function change(r: number, c: number, values: Grid) {
    if (
      !data ||
      !values.length ||
      r + values.length > data.length ||
      values.some((v) => v.length + c > data[0].length)
    )
      return fail('Paste inside the existing table boundaries.');
    const copy = data.slice();
    values.forEach((v, i) => {
      copy[r + i] = copy[r + i].slice();
      copy[r + i].splice(c, v.length, ...v);
    });
    checkpoint();
    load(copy);
    clear();
  }
  function showChanges() {
    goTo(undefined);
    edit(false);
    filterIssue('');
    search('');
    focusChanges((v) => v + 1);
    if (innerWidth < 1024) open('');
  }
  useEffect(() => {
    if (!data) return;
    const old = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const keyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && document.querySelector('.ts-context')) {
        document
          .querySelector<HTMLButtonElement>('.ts-context button')
          ?.click();
        return;
      }
      if (
        modal ||
        workbook ||
        (e.target as HTMLElement)?.matches(
          'input,textarea,select,[contenteditable]'
        )
      )
        return;
      if (e.key === 'Escape') {
        if (document.querySelector('.ts-context')) return;
        if (help || hover) {
          toggleHelp(false);
          peek(false);
        } else open('');
      }
      if (e.ctrlKey || e.metaKey) {
        if (e.key === 'f') {
          e.preventDefault();
          showFind(true);
        }
        if (e.key.toLowerCase() === 'z' && !dirty) {
          e.preventDefault();
          if (e.shiftKey) redo();
          else undo();
        }
      }
    };
    window.addEventListener('keydown', keyDown);
    return () => {
      document.body.style.overflow = old;
      window.removeEventListener('keydown', keyDown);
    };
  });
  useEffect(() => {
    if (location.hash !== '#capture') return;
    function receive(e: MessageEvent) {
      if (
        e.source !== window ||
        e.origin !== location.origin ||
        e.data?.type !== 'tables:import'
      )
        return;
      dispose();
      history.replaceState(null, '', location.pathname);
      try {
        const value = fromCells(e.data.grid);
        show('import');
        write(value);
        delimiter('\t');
        warn(
          'Review the captured rows and edit any duplicate or missing headings. Only rendered rows were captured.'
        );
      } catch {
        fail(
          'Capture expired or unavailable. Return to the source tab and capture again.'
        );
      }
    }
    function ready() {
      window.postMessage('tables:ready', location.origin);
    }
    window.addEventListener('message', receive);
    ready();
    const interval = setInterval(ready, 350);
    const timeout = setTimeout(() => {
      dispose();
      fail('Capture timed out. Please try again.');
    }, 22000);
    function dispose() {
      clearTimeout(timeout);
      clearInterval(interval);
      window.removeEventListener('message', receive);
    }
    return dispose;
  }, []);
  useEffect(
    () => () => {
      if (image) URL.revokeObjectURL(image);
    },
    [image]
  );
  useEffect(() => () => current.current?.abort(), []);
  const navigate = useNavigate();
  const [choices, decide] = useState<Record<string, Decision>>({});
  const [issue, filterIssue] = useState('');
  const [historySteps, remember] = useState<Rules[]>([]);
  function replaceSteps(steps: Step[]) {
    clear();
    filterIssue('');
    remember((h) => [...h.slice(-18), rules]);
    setRules({ ...empty, steps });
  }
  const before = useMemo(
    () => data && inspect(data, [key, secondary]),
    [data, key, secondary]
  );
  const preview = useMemo(
    () => (data ? clean(data, rules, choices) : undefined),
    [data, rules, choices]
  );
  const next = useMemo(
    () => (second ? clean(second, rules, choices, 'B') : undefined),
    [second, rules, choices]
  );
  const after = useMemo(
    () => preview && inspect(preview.out, [key, secondary]),
    [preview, key, secondary]
  );
  const conflicts = [...(preview?.conflicts || []), ...(next?.conflicts || [])];
  const blocked = !!(
    preview?.problem ||
    next?.problem ||
    conflicts.some((c) => !c.decision)
  );
  const jsonColumns = useMemo(
    () => (preview ? detect(preview.out) : []),
    [preview]
  );
  const [bookStatus, reportBook] = useState('');
  const [actionKey, refreshPack] = useState(0);
  function inspectPart(sheet: Part) {
    view(sheet);
    if (innerWidth < 1024) open('');
  }
  function launch(c: Config) {
    refreshPack((v) => v + 1);
    reportBook('');
    view(undefined);
    startPack(c);
    open('Ask Tables');
  }
  function stopPack() {
    startPack(undefined);
    view(undefined);
  }
  const outHeaders = preview?.out[0] || [];
  const extra = outHeaders.slice(data?.[0].length || 0);
  const exportOrder = [
    ...order.filter((c) => outHeaders.includes(c)),
    ...extra.filter((c) => !order.includes(c) && !excluded.includes(c))
  ];
  const diff = useMemo(() => {
    if (!preview || !next) return;
    try {
      return compare(preview.out, next.out, key, secondary);
    } catch (e) {
      return message(e);
    }
  }, [preview, next, key, secondary]);
  const dirty = JSON.stringify(applied) !== JSON.stringify(rules);
  function clear() {
    fail('');
    note('');
  }
  const changes = useMemo(() => {
    if (!preview || !dirty || !data) return;
    const baseline = clean(data, applied, choices);
    const previous = new Map(baseline.indexes.map((id, i) => [id, i]));
    let cells = 0,
      moved = 0,
      added = 0;
    const cols = preview.out[0].map((h) => baseline.out[0].indexOf(h));
    preview.indexes.forEach((id, i) => {
      const j = previous.get(id);
      if (j === undefined) {
        added++;
        return;
      }
      if (j !== i) moved++;
      preview.out[i + 1].forEach((value, k) => {
        if (cols[k] >= 0 && value !== baseline.out[j + 1][cols[k]]) cells++;
      });
    });
    const removed = previous.size + added - preview.indexes.length;
    const fields = cols.filter((k) => k < 0).length;
    return {
      affected: inspect(baseline.out, [key, secondary]).affected,
      summary: [
        cells + ' cells changed',
        removed + ' rows excluded',
        added && added + ' rows restored',
        fields && fields + ' columns added',
        moved && !removed && !added && moved + ' rows moved'
      ]
        .filter(Boolean)
        .join(' · ')
    };
  }, [preview, dirty, data, applied, choices, key, secondary]);
  const visible = useMemo(() => {
    const only = after?.issues.get(issue);
    if (!preview || (!query.trim() && !only)) return preview;
    const q = query.trim().toLowerCase();
    const matching = preview.indexes
      .map((_, i) => i)
      .filter(
        (i) =>
          (!only || only.has(i)) &&
          preview.out[i + 1].some((cell) => cell.toLowerCase().includes(q))
      );
    return {
      ...preview,
      out: [preview.out[0], ...matching.map((i) => preview.out[i + 1])],
      indexes: matching.map((i) => preview.indexes[i])
    };
  }, [preview, query, issue, after]);
  function close() {
    current.current?.abort();
    wait('');
    options([]);
    book.current = undefined;
    pick(0);
    picture('');
    warn('');
    check(false);
    filename.current = '';
    show('');
    stage(undefined);
    write('');
    delimiter('');
    clear();
  }
  function start(grid: Grid, sample = false, recipe?: Recipe) {
    setTitle(
      sample ? 'Weekly suppliers.csv' : filename.current || 'Pasted table'
    );
    filename.current = '';
    back([]);
    forward([]);
    select([]);
    setRange(undefined);
    startPack(undefined);
    view(undefined);
    goTo(undefined);
    showFind(false);
    toggleHelp(false);
    let showAssistant = innerWidth >= 1280;
    try {
      const config = JSON.parse(localStorage.getItem('tables.dock') || '{}');
      if (Number.isFinite(config.width))
        resize(Math.min(520, Math.max(320, config.width)));
      if (config.collapsed) showAssistant = false;
    } catch {
      /* Preferences are optional in private browsing. */
    }
    open(recipe ? 'Recipes' : showAssistant ? 'Ask Tables' : '');
    close();
    search('');
    undoAppend(undefined);
    load(grid);
    backup(grid);
    pair(undefined);
    setDemo(sample);
    edit(false);
    setRules(recipe?.rules || empty);
    apply(empty);
    setKey(recipe?.key || grid[0][0]);
    setSecondary(recipe?.secondary || '');
    setOrder(grid[0]);
    exclude([]);
    remember([]);
    decide({});
    filterIssue('');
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
        if (modal === 'append') {
          const combined = append(data!, result);
          back([]);
          forward([]);
          undoAppend(data);
          load(combined);
          backup(combined);
          search('');
          close();
          note(
            'Added ' +
              (result.length - 1) +
              ' rows. The active cleanup applies to both files.'
          );
        } else if (modal === 'recipe') start(result, false, chosen);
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
  async function read(f?: File, index = 0) {
    if (!f) return;
    clear();

    if (!data) filename.current = f.name;
    current.current?.abort();
    const controller = new AbortController();
    current.current = controller;
    const signal = controller.signal;
    wait('Reading file…');
    write('');
    picture('');
    warn('');
    check(false);
    pick(index);
    if (f !== book.current) {
      options([]);
      book.current = undefined;
    }
    try {
      if (f.size > 5000000) throw Error('Choose a file under 5 MB.');
      if (f.name.toLowerCase().endsWith('.tables.json')) {
        if (modal !== 'import')
          throw Error('Open a snapshot as your first table.');
        const saved = restore(await f.text());
        signal.throwIfAborted();
        start(saved.grid, false, saved.recipe);
        note(
          'Snapshot restored. Review your saved steps, then compare a new file.'
        );
      } else if (/\.xlsx$/i.test(f.name)) {
        book.current = f;
        const buffer = await f.arrayBuffer();
        signal.throwIfAborted();
        const result = await new Promise<{
          names: string[];
          grid: Grid;
          formulas: number;
          error?: string;
        }>((resolve, reject) => {
          const w = new Worker(
            new URL('./workbook.worker.ts', import.meta.url),
            { type: 'module' }
          );
          const timer = setTimeout(() => {
            w.terminate();
            reject(Error('Workbook timed out. Export a smaller file.'));
          }, 20000);
          const stop = () => {
            clearTimeout(timer);
            w.terminate();
          };
          signal.addEventListener(
            'abort',
            () => {
              stop();
              reject(Error('Cancelled'));
            },
            { once: true }
          );
          w.onmessage = (e) => {
            stop();
            resolve(e.data);
          };
          w.onerror = () => {
            stop();
            reject(Error('Workbook could not be read.'));
          };
          w.postMessage({ buffer, index }, [buffer]);
        });
        signal.throwIfAborted();
        if (result.names) options(result.names);
        if (result.error) throw Error(result.error);
        write(fromCells(result.grid));
        delimiter('\t');
        warn(
          'Using displayed cell values from this worksheet. Check hidden rows and headings.' +
            (result.formulas
              ? ' ' +
                result.formulas +
                ' formulas use cached results only. Missing results may be blank.'
              : '')
        );
      } else if (/^image\/(png|jpeg|webp)$/.test(f.type)) {
        wait(
          'Reading screenshot locally. The first run loads the English recognition model…'
        );
        picture(URL.createObjectURL(f));
        const { scan } = await import('./ocr');
        signal.throwIfAborted();
        const result = await Promise.race([
          scan(f, signal),
          new Promise<never>((_, reject) => {
            const timer = setTimeout(
              () =>
                reject(
                  Error(
                    'Recognition timed out. Try a smaller crop or paste cells.'
                  )
                ),
              45000
            );
            signal.addEventListener('abort', () => clearTimeout(timer), {
              once: true
            });
          })
        ]);
        signal.throwIfAborted();
        write(fromCells(result.grid));
        delimiter('\t');
        warn(
          'Check all numbers and column boundaries against the screenshot. ' +
            (result.uncertain.length
              ? 'Low confidence row/column positions: ' +
                result.uncertain.slice(0, 18).join(', ')
              : 'OCR can miss cells even at high confidence.')
        );
      } else {
        const s = new TextDecoder('utf-8', { fatal: true }).decode(
          await f.arrayBuffer()
        );
        signal.throwIfAborted();
        if (s.includes('\0')) throw Error('Use UTF-8 text, XLSX or an image.');

        if (!data && /\.(csv|tsv)$/i.test(f.name)) {
          try {
            const parsed = parse(s, /\.tsv$/i.test(f.name) ? '\t' : '');
            start(parsed);
            return;
          } catch {
            /* allow manual delimiter recovery */
          }
        }
        write(s);
        delimiter(f.name.toLowerCase().endsWith('.tsv') ? '\t' : '');
      }
    } catch (e) {
      if (!signal.aborted) fail(message(e));
    } finally {
      if (!signal.aborted) wait('');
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
    setRange(undefined);
    startPack(undefined);
    view(undefined);
    goTo(undefined);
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
        {!data && (
          <>
            {' '}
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
                  ? 'Review each change before you apply it.'
                  : 'Clean your spreadsheet, compare versions and save the steps for next time.'}
              </Typography>
            </Stack>
          </>
        )}{' '}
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
                    Drop a spreadsheet or screenshot
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    CSV, TSV, XLSX or a clear English table image. You can also
                    paste cells with headings or reopen a .tables.json snapshot.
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
                Local by default. You choose what to share with Groq.
              </Typography>
            </Stack>
            <Box sx={{ ...line, justifyContent: 'center' }}>
              <Button href="/extensions?ext=tables">
                Get the table capture extension ↗
              </Button>
            </Box>
            <Recipes
              items={saved}
              importOne={(r) => {
                if (
                  saved.some((v) => v.name === r.name) &&
                  !confirm('Replace this recipe?')
                )
                  return;
                if (store([r, ...saved.filter((v) => v.name !== r.name)]))
                  note('Recipe imported.');
              }}
            />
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
            <Card sx={panel}>
              <Typography component="h2" variant="h6" fontWeight={700} mb={1}>
                Getting more from Tables
              </Typography>
              {[
                [
                  'How do I clean a contact list?',
                  'Select the Contacts template to trim spaces, normalize email and phone fields and format names. Check the highlighted cells before applying. Save your steps to run on another list.'
                ],
                [
                  'What if two rows share an ID?',
                  'Add Remove duplicates and choose one or more key columns. Review keeps conflicting values visible. Merge only fills empty fields when the remaining values agree.'
                ],
                [
                  'Why does the order matter?',
                  'Trim spaces before removing duplicates to match rows that differ only by extra spaces. Move a step up or down and the preview recalculates.'
                ],
                [
                  'Can I compare two spreadsheets?',
                  'Pick a unique identifier or a pair of columns. Match the second file’s headings and export an Excel workbook with a separate Changes sheet.'
                ],
                [
                  'What stays on my device?',
                  'Processing runs locally by default. Optional Groq planning sends instructions and metadata. Sharing statistics or cell values requires a separate confirmation for each question. Saved recipes include headings, conditions and replacement values. A snapshot contains your source rows. Review both before sharing.'
                ]
              ].map(([title, body]) => (
                <Box
                  component="details"
                  key={title}
                  sx={{ py: 1.5, borderTop: 1, borderColor: 'divider' }}
                >
                  <Box
                    component="summary"
                    sx={{ cursor: 'pointer', fontWeight: 600 }}
                  >
                    {title}
                  </Box>
                  <Typography variant="body2" color="text.secondary" mt={1}>
                    {body}
                  </Typography>
                </Box>
              ))}
              <Box sx={line}>
                <Button href="/csv/csv-to-json">CSV to JSON</Button>
                <Button href="/string/table-text-converter">
                  Table converter
                </Button>
                <Button href="/csv/transpose-csv">Transpose CSV</Button>
              </Box>
            </Card>
          </>
        ) : null}
        {data && preview && (
          <Portal>
            <Box
              className={
                'ts-app ' +
                (dock ? 'ts-open ' : '') +
                (themeMode === 'dark' ? 'ts-dark' : '')
              }
              style={{ '--dock': width + 'px' } as React.CSSProperties}
            >
              <header className="ts-head">
                <TableChartOutlined color="primary" />
                <strong>Tables</strong>
                <span className="ts-title" title={title}>
                  {title}
                </span>
                <button
                  title="Undo"
                  aria-label="Undo"
                  disabled={dirty || !past.length}
                  onClick={undo}
                >
                  <Undo fontSize="small" />
                </button>
                <button
                  title="Redo"
                  aria-label="Redo"
                  disabled={dirty || !future.length}
                  onClick={redo}
                >
                  <Redo fontSize="small" />
                </button>
                {['Recipes', 'Review', 'Ask Tables', 'Export'].map((v) => (
                  <button
                    key={v}
                    className={
                      v === 'Export'
                        ? 'ts-primary'
                        : dock === v
                          ? 'ts-active'
                          : ''
                    }
                    onClick={() => {
                      if (part && v === 'Export') {
                        open('Ask Tables');
                        return;
                      }
                      open(dock === v ? '' : v);
                    }}
                  >
                    {v === 'Ask Tables' && (
                      <AutoAwesomeOutlined fontSize="small" />
                    )}
                    {v}
                    {v === 'Review' && blocked ? ' •' : ''}
                  </button>
                ))}
                <button
                  title={demo ? 'Exit demo' : 'Close tables'}
                  aria-label={demo ? 'Exit demo' : 'Close tables'}
                  onClick={reset}
                >
                  <Close fontSize="small" />
                </button>
              </header>
              {!modal && info}
              <section className="ts-body">
                <main className="ts-main">
                  {part ? (
                    <div className="ts-tools">
                      <strong>
                        {part.name} · {part.rows.length - 1} rows
                      </strong>
                      <button onClick={() => view(undefined)}>
                        Back to source
                      </button>
                      <button onClick={() => open('Ask Tables')}>
                        Workbook options
                      </button>
                    </div>
                  ) : (
                    <div className="ts-tools">
                      <button
                        className={editing ? 'ts-active' : ''}
                        disabled={dirty}
                        onClick={() => edit(!editing)}
                      >
                        {editing ? 'Done editing' : 'Edit source'}
                      </button>
                      {editing ? (
                        <button
                          onClick={() => {
                            checkpoint();
                            load(original);
                          }}
                        >
                          Restore original cells
                        </button>
                      ) : (
                        <>
                          <button onClick={() => showFind(!find)}>Find</button>
                          <button onClick={() => open('Recipes')}>
                            Transform
                          </button>
                          <button
                            onClick={() => {
                              replaceSteps(
                                template('Suggested', data, before!.types)
                              );
                              open('Recipes');
                            }}
                          >
                            Clean up
                          </button>
                          {!second && (
                            <button onClick={() => show('append')}>
                              Append
                            </button>
                          )}
                          <button
                            className="ts-desktop"
                            onClick={() => show('save')}
                          >
                            Save recipe
                          </button>
                        </>
                      )}
                      {dirty && (
                        <>
                          <b>Preview</b>
                          <button onClick={discard}>Cancel preview</button>
                          <button
                            className="ts-primary"
                            onClick={commit}
                            disabled={editing || blocked}
                          >
                            Apply
                          </button>
                        </>
                      )}
                      {blocked && (
                        <button onClick={() => open('Review')}>
                          Review issues
                        </button>
                      )}
                    </div>
                  )}
                  {find && (
                    <div className="ts-inline">
                      <input
                        autoFocus
                        placeholder="Find rows · exports include all rows"
                        aria-label="Search first table"
                        value={query}
                        onChange={(e) => search(e.target.value)}
                      />
                      <button
                        onClick={() => {
                          showFind(false);
                          search('');
                        }}
                      >
                        Close
                      </button>
                    </div>
                  )}
                  {issue && (
                    <Chip label={issue} onDelete={() => filterIssue('')} />
                  )}
                  {preview.problem && (
                    <Alert severity="warning">{preview.problem}</Alert>
                  )}
                  {part ? (
                    <div className="ts-output">
                      <table>
                        <thead>
                          <tr>
                            {part.rows[0].map((v, i) => (
                              <th key={i}>{v}</th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {part.rows.slice(1, 201).map((r, i) => (
                            <tr key={i}>
                              {r.map((v, j) => (
                                <td key={j}>{v}</td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                      {part.rows.length > 201 && (
                        <p>
                          Showing first 200 rows. Workbook includes all rows.
                        </p>
                      )}
                    </div>
                  ) : (
                    <Spreadsheet
                      locate={locate}
                      json={jsonColumns}
                      pack={(column, mode) =>
                        launch({
                          kind: 'json',
                          mode,
                          fields: { ...defaults(outHeaders), json: column }
                        })
                      }
                      key={editing ? 'source' : 'output'}
                      rows={editing ? data : visible!.out}
                      ids={
                        editing
                          ? data.slice(1).map((_, i) => i + 1)
                          : visible!.indexes
                      }
                      raw={data}
                      change={editing ? change : undefined}
                      jump={jump}
                      select={(headings, area) => {
                        select(headings);
                        setRange(area);
                      }}
                      ask={() => open('Ask Tables')}
                      add={(s) => {
                        if (editing) edit(false);
                        replaceSteps([...stepsOf(rules), s]);
                        open('Recipes');
                      }}
                    />
                  )}
                </main>
                <aside
                  hidden={!dock}
                  className="ts-side"
                  aria-label="Tools panel"
                >
                  <div
                    role="separator"
                    tabIndex={0}
                    aria-label="Resize panel"
                    aria-orientation="vertical"
                    className="ts-grip"
                    onKeyDown={(e) => {
                      if (e.key.startsWith('Arrow'))
                        resize(
                          Math.max(
                            320,
                            Math.min(
                              520,
                              width + (e.key === 'ArrowLeft' ? 20 : -20)
                            )
                          )
                        );
                    }}
                    onDoubleClick={() => resize(360)}
                    onPointerDown={(e) =>
                      e.currentTarget.setPointerCapture(e.pointerId)
                    }
                    onPointerMove={(e) => {
                      if (e.currentTarget.hasPointerCapture(e.pointerId))
                        resize(
                          Math.min(520, Math.max(320, innerWidth - e.clientX))
                        );
                    }}
                  />
                  <div className="ts-tabs">
                    <strong>{dock}</strong>
                    {dock !== 'Ask Tables' && (
                      <button onClick={() => open('Ask Tables')}>
                        Ask Tables
                      </button>
                    )}
                    <button aria-label="Show sheet" onClick={() => open('')}>
                      <Close fontSize="small" />
                    </button>
                  </div>
                  <div hidden={dock !== 'Ask Tables'} className="ts-chat">
                    {workbook && (
                      <Workbook
                        grid={preview.out}
                        order={exportOrder}
                        prompt={workbook}
                        close={() => splitWorkbook('')}
                      />
                    )}
                    <Assistant
                      agentKeys={[key, secondary]}
                      agentOther={next?.out}
                      agentDisabled={
                        dirty || blocked || editing || pack || part || workbook
                          ? 'Finish the current preview, edit or workbook task first.'
                          : visible!.out !== preview.out
                            ? 'Clear Find and issue filters to use the agent on the full sheet.'
                            : ''
                      }
                      agentApply={(grid) => {
                        checkpoint();
                        load(grid);
                        setRules(empty);
                        apply(empty);
                        decide({});
                        remember([]);
                        setOrder([
                          ...exportOrder,
                          ...grid[0].filter(
                            (h) =>
                              !exportOrder.includes(h) && !excluded.includes(h)
                          )
                        ]);
                        select([]);
                        setRange(undefined);
                        clear();
                      }}
                      launch={launch}
                      grid={editing ? data : visible!.out}
                      issues={Array.from(
                        after!.issues,
                        ([name, rows]) => name + ' · ' + rows.size + ' rows'
                      )}
                      cellPreview={(target, value, fill) => {
                        if (dirty || blocked || second || pack || part)
                          throw Error(
                            'Finish the current preview or workbook task before editing cells.'
                          );
                        const { copy, count } = patchCells(
                          data,
                          editing ? undefined : visible!.indexes,
                          target,
                          value,
                          fill
                        );
                        if (!count)
                          throw Error(
                            fill
                              ? 'No blank cells in this range. A dash is a value. Select it and say “Set it to TBD”.'
                              : 'Those cells already have that value.'
                          );
                        const result = clean(copy, rules, choices);
                        if (
                          !editing &&
                          (result.problem ||
                            result.conflicts.some((c) => !c.decision) ||
                            result.indexes.length !== preview.indexes.length ||
                            result.indexes.some(
                              (id, i) =>
                                id !== preview.indexes[i] ||
                                result.out[i + 1].some(
                                  (v, j) =>
                                    v !==
                                    (copy[id][j] !== data[id][j]
                                      ? value
                                      : preview.out[i + 1][j])
                                )
                            ))
                        )
                          throw Error(
                            'This edit would affect other recipe results. Review the recipe or edit the source directly.'
                          );
                        return {
                          count,
                          affected: inspect(result.out, [key, secondary])
                            .affected,
                          apply: () => {
                            checkpoint();
                            load(copy);
                            clear();
                            select([]);
                            setRange(undefined);
                          }
                        };
                      }}
                      clearPack={stopPack}
                      deselect={() => {
                        select([]);
                        setRange(undefined);
                      }}
                      canUndo={!!past.length && !dirty}
                      undo={undo}
                      before={changes?.affected ?? before!.affected}
                      after={after!.affected}
                      run={
                        pack ? (
                          <PackRun
                            key={actionKey}
                            onView={inspectPart}
                            report={reportBook}
                            initial={pack}
                            grid={preview.out}
                            ids={preview.indexes}
                            view={view}
                            source={(n) => {
                              view(undefined);
                              search('');
                              filterIssue('');
                              goTo(n);
                              if (innerWidth < 1024) open('');
                            }}
                            done={stopPack}
                            blocked={dirty || blocked || editing || !!second}
                          />
                        ) : undefined
                      }
                      split={splitWorkbook}
                      unavailable={editing || !!second}
                      output={preview.out}
                      data={data}
                      headers={outHeaders}
                      selection={selected}
                      range={
                        range?.grid === (editing ? data : visible!.out)
                          ? range
                          : undefined
                      }
                      types={before!.types}
                      rules={rules}
                      dirty={dirty}
                      blocked={blocked}
                      counts={preview.counts}
                      summary={
                        preview.problem ||
                        changes?.summary ||
                        preview.changed +
                          ' cells changed · ' +
                          (preview.removed + preview.filtered) +
                          ' rows excluded'
                      }
                      preview={(s) => {
                        edit(false);
                        replaceSteps(s);
                      }}
                      apply={commit}
                      discard={discard}
                      review={() => open('Review')}
                      recipe={() => open('Recipes')}
                      show={showChanges}
                      suggest={() => {
                        edit(false);
                        replaceSteps(
                          template('Suggested', data, before!.types)
                        );
                      }}
                    />
                  </div>
                  <div className="ts-scroll" hidden={dock !== 'Review'}>
                    <Box id="quality" sx={{ scrollMarginTop: 125 }}>
                      {before && after && (
                        <Quality
                          before={before}
                          after={after}
                          filter={issue}
                          select={(v) => {
                            filterIssue(v);
                            search('');
                          }}
                        />
                      )}
                    </Box>
                    {conflicts.length > 0 && (
                      <Resolve
                        items={conflicts}
                        decide={(id, d) => decide((v) => ({ ...v, [id]: d }))}
                      />
                    )}
                    {(preview.filtered > 0 ||
                      preview.removed > 0 ||
                      preview.changed > 0 ||
                      dirty) && (
                      <Card sx={{ ...panel, py: 1.75 }}>
                        <Box sx={{ ...line, justifyContent: 'space-between' }}>
                          <Typography variant="body2" fontWeight={600}>
                            {data.length - 1} → {preview.out.length - 1} rows ·{' '}
                            {header.length} → {preview.out[0].length} columns ·{' '}
                            {preview.changed} changed cells
                          </Typography>
                          <Chip
                            size="small"
                            color={dirty ? 'primary' : 'success'}
                            label={dirty ? 'Preview' : 'Applied'}
                          />
                        </Box>
                        <Box component="details" sx={{ mt: 1 }}>
                          <Box
                            component="summary"
                            sx={{ fontSize: 13, cursor: 'pointer' }}
                          >
                            Review excluded source rows
                          </Box>
                          <Excluded source={data} kept={preview.indexes} />
                          {second && next && (
                            <>
                              <Typography variant="body2">
                                Second file
                              </Typography>
                              <Excluded source={second} kept={next.indexes} />
                            </>
                          )}
                        </Box>
                      </Card>
                    )}
                    {blocked && (
                      <Alert severity="warning">
                        {preview.problem ||
                          next?.problem ||
                          'Resolve the highlighted duplicate groups before applying or downloading.'}
                      </Alert>
                    )}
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
                              disabled={dirty || blocked}
                              onClick={() => downloadData(diff.report, 'csv')}
                            >
                              Download changes CSV
                            </Button>
                          </Stack>
                        </Card>
                      )
                    )}
                    {(preview.flagged > 0 || !!next?.flagged) && (
                      <Alert severity={preview.flagged ? 'warning' : 'success'}>
                        {preview.flagged} required values missing
                        {next ? ' · ' + next.flagged + ' in second table' : ''}
                      </Alert>
                    )}
                    {preview.invalid > 0 && (
                      <Alert severity="warning">
                        {preview.invalid} unrecognized values left unchanged.{' '}
                        {preview.warnings.join(', ')}
                      </Alert>
                    )}
                    {second && next && (
                      <Card sx={panel}>
                        <Stack spacing={2}>
                          <Box
                            sx={{ ...line, justifyContent: 'space-between' }}
                          >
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
                            {next.removed} duplicates removed · {next.changed}{' '}
                            cells changed · {next.missing} empty cells
                          </Typography>
                          {next.invalid > 0 && (
                            <Alert severity="warning">
                              {next.invalid} unrecognized values left unchanged.{' '}
                              {next.warnings.join(', ')}
                            </Alert>
                          )}
                        </Stack>
                      </Card>
                    )}
                  </div>
                  <div className="ts-scroll" hidden={dock !== 'Recipes'}>
                    <Card id="recipe" sx={{ ...panel, scrollMarginTop: 125 }}>
                      <Stack spacing={1.75}>
                        <PackList
                          heads={outHeaders}
                          columns={jsonColumns}
                          start={launch}
                        />
                        <Typography variant="h6" fontWeight={700}>
                          Cleanup recipe
                        </Typography>
                        <Button
                          startIcon={<AutoFixHighOutlined />}
                          variant="outlined"
                          disabled={editing}
                          onClick={() => {
                            replaceSteps(
                              template('Suggested', data, before!.types)
                            );
                            clear();
                          }}
                        >
                          Suggest fixes
                        </Button>
                        {!editing && (
                          <Planner
                            columns={header}
                            preview={(r) => replaceSteps(stepsOf(r))}
                          />
                        )}
                        {!editing && (
                          <Builder
                            steps={stepsOf(rules)}
                            set={replaceSteps}
                            grid={data}
                            report={preview}
                            types={before!.types}
                          />
                        )}
                        {historySteps.length > 0 && !editing && (
                          <Button
                            onClick={() => {
                              setRules(historySteps[historySteps.length - 1]);
                              remember(historySteps.slice(0, -1));
                              clear();
                            }}
                          >
                            Undo last step edit
                          </Button>
                        )}
                        {conflicts.some((c) => !c.decision) && (
                          <Button
                            color="warning"
                            variant="outlined"
                            onClick={() => open('Review')}
                          >
                            Review conflicting records ↑
                          </Button>
                        )}
                        {dirty ? (
                          <>
                            <Button
                              variant="contained"
                              disabled={blocked || editing}
                              onClick={commit}
                            >
                              Apply cleanup
                            </Button>
                            <Button onClick={discard}>Cancel preview</Button>
                          </>
                        ) : (
                          <Button
                            disabled={
                              editing ||
                              JSON.stringify(rules) === JSON.stringify(empty)
                            }
                            onClick={() => {
                              setRules(empty);
                              remember([]);
                              decide({});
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
                          set={(value) => {
                            setKey(value);
                            if (secondary === value) setSecondary('');
                          }}
                        />
                        <Select
                          label="Second key (optional)"
                          value={secondary}
                          set={setSecondary}
                          items={header.filter((h) => h !== key)}
                          optional
                        />
                        <Button
                          disabled={dirty || editing || blocked}
                          variant="outlined"
                          onClick={() => show('save')}
                        >
                          Save recipe
                        </Button>
                        <Box component="details">
                          <Box
                            component="summary"
                            sx={{ cursor: 'pointer', fontWeight: 600 }}
                          >
                            Keep a snapshot
                          </Box>
                          <Typography variant="caption">
                            Downloads all source columns and your recipe,
                            including excluded rows. Keep this file private.
                            Open it next time to compare a new version.
                          </Typography>
                          <Button
                            disabled={dirty || editing || blocked}
                            onClick={() => {
                              try {
                                snapshot(second || data, {
                                  name: name.trim() || 'Saved table',
                                  headers: header,
                                  version: 1,
                                  key,
                                  secondary,
                                  rules
                                });
                              } catch (e) {
                                fail(message(e));
                              }
                            }}
                          >
                            Save {second ? 'second' : 'current'} snapshot
                          </Button>
                        </Box>
                        {!second && (
                          <Button
                            variant="outlined"
                            disabled={dirty || editing || blocked}
                            onClick={() => {
                              clear();
                              show('append');
                            }}
                          >
                            Append another file
                          </Button>
                        )}
                        {prior && !second && !editing && (
                          <Button
                            onClick={() => {
                              back([]);
                              forward([]);
                              load(prior);
                              backup(prior);
                              undoAppend(undefined);
                              clear();
                            }}
                          >
                            Undo last append
                          </Button>
                        )}
                        {!second && (
                          <Button
                            disabled={dirty || editing || blocked}
                            variant="contained"
                            onClick={() => {
                              clear();
                              show('compare');
                              if (demo) prepare(parse(weekTwo), header);
                            }}
                          >
                            {demo
                              ? 'Try next week’s file'
                              : 'Compare another file'}
                          </Button>
                        )}
                      </Stack>
                    </Card>
                  </div>
                  <div className="ts-scroll" hidden={dock !== 'Export'}>
                    <Button
                      fullWidth
                      disabled={dirty || blocked || editing || !!second}
                      onClick={() => splitWorkbook('Split into sheets')}
                    >
                      Split into worksheets
                    </Button>
                    <Card id="export" sx={{ ...panel, scrollMarginTop: 125 }}>
                      <Stack spacing={1.5}>
                        <Box sx={{ ...line, justifyContent: 'space-between' }}>
                          <Typography fontWeight={700}>
                            {next ? 'Export second table' : 'Export table'}
                          </Typography>
                          <Box sx={line}>
                            <Box width={120}>
                              <Select
                                label="Format"
                                items={['xlsx', 'csv', 'tsv', 'json', 'md']}
                                value={format}
                                set={output}
                              />
                            </Box>
                            <Button
                              disabled={
                                dirty ||
                                blocked ||
                                editing ||
                                typeof diff === 'string' ||
                                (!second && !exportOrder.length)
                              }
                              startIcon={<DownloadOutlined />}
                              variant="contained"
                              onClick={() =>
                                downloadData(
                                  next?.out ||
                                    project(preview.out, exportOrder),
                                  format,
                                  typeof diff === 'object'
                                    ? diff.report
                                    : undefined
                                )
                              }
                            >
                              Download
                            </Button>
                          </Box>
                        </Box>
                        {!dirty &&
                          !editing &&
                          !blocked &&
                          !second &&
                          exportOrder.length > 0 && (
                            <Box sx={line}>
                              {['/csv/transpose-csv', '/json/prettify'].map(
                                (path) => (
                                  <Button
                                    key={path}
                                    onClick={() => {
                                      if (
                                        !confirm(
                                          'Open the result in another tool? Download a snapshot first if you need to reopen this workspace.'
                                        )
                                      )
                                        return;
                                      const grid = project(
                                        preview.out,
                                        exportOrder
                                      );
                                      sendTable(
                                        path,
                                        path.startsWith('/csv')
                                          ? Papa.unparse(grid)
                                          : JSON.stringify(
                                              grid
                                                .slice(1)
                                                .map((row) =>
                                                  Object.fromEntries(
                                                    grid[0].map((h, i) => [
                                                      h,
                                                      row[i]
                                                    ])
                                                  )
                                                )
                                            )
                                      );
                                      navigate(path);
                                    }}
                                  >
                                    {path.startsWith('/csv')
                                      ? 'Open in Transpose CSV'
                                      : 'Open in JSON formatter'}
                                  </Button>
                                )
                              )}
                            </Box>
                          )}
                        {!second && (
                          <Columns
                            columns={outHeaders}
                            order={exportOrder}
                            set={(v) => {
                              setOrder(v);
                              exclude(outHeaders.filter((h) => !v.includes(h)));
                            }}
                          />
                        )}
                        <Typography variant="caption" color="text.secondary">
                          {dirty
                            ? 'Apply or cancel the preview to export.'
                            : format === 'xlsx'
                              ? 'Excel stores values as text to preserve IDs. Comparisons include a Changes sheet.'
                              : format === 'json'
                                ? 'All values export as strings.'
                                : format === 'md'
                                  ? 'Markdown table for documents and notes.'
                                  : 'Spreadsheet formulas are escaped. Use Excel format to preserve leading zeros.'}
                        </Typography>
                      </Stack>
                    </Card>
                  </div>
                </aside>
              </section>
              <footer className="ts-foot">
                {part ? (
                  <>
                    <strong>{part.name}</strong>
                    <span>
                      {part.rows.length - 1} rows · {part.rows[0].length}{' '}
                      columns
                    </span>
                    <button onClick={() => open('Ask Tables')}>
                      {bookStatus}
                    </button>
                  </>
                ) : (
                  <>
                    <strong>
                      {editing ? 'Source' : dirty ? 'Preview' : 'Sheet 1'}
                    </strong>
                    <span>
                      {visible!.out.length - 1} rows · {outHeaders.length}{' '}
                      columns
                    </span>
                    <button onClick={() => open('Review')}>
                      <span title="All preview rows checked for empty values, duplicates and format issues. Click to review.">
                        {preview.problem
                          ? 'Check incomplete'
                          : preview.out.length === 1
                            ? 'No rows to check'
                            : after!.affected
                              ? after!.affected +
                                (after!.affected === 1
                                  ? ' row flagged'
                                  : ' rows flagged')
                              : '0 issues found'}{' '}
                        · {preview.changed} cell changes
                        {preview.removed + preview.filtered
                          ? ' · ' +
                            (preview.removed + preview.filtered) +
                            ' excluded'
                          : ''}
                      </span>
                    </button>
                  </>
                )}
                <div
                  className="ts-faq"
                  onMouseEnter={() => {
                    if (matchMedia('(hover:hover)').matches) peek(true);
                  }}
                  onMouseLeave={() => peek(false)}
                >
                  <button
                    onClick={() => {
                      toggleHelp(!help);
                      peek(false);
                    }}
                    aria-expanded={help || hover}
                  >
                    Help & FAQ {help ? '⌄' : '⌃'}
                  </button>
                  {(help || hover) && (
                    <div className="ts-help">
                      <strong>Working with Tables</strong>
                      <p>
                        Choose Edit source, then double-click a cell or press
                        Enter. Drag to select. Use the column menu to sort,
                        filter or ask about a column.
                      </p>
                      <p>
                        Ctrl/⌘ + F finds rows. Ctrl/⌘ + Z undoes an applied
                        change. Resize columns by dragging their edges.
                      </p>
                      <p>
                        Recipes save steps. Snapshots contain source data. Groq
                        can plan with instructions and metadata. Use Assistant
                        context to share counts or values for one analysis
                        reply.
                      </p>
                      <button
                        onClick={() => {
                          toggleHelp(false);
                          peek(false);
                        }}
                      >
                        Close help
                      </button>
                    </div>
                  )}
                </div>
              </footer>
            </Box>
          </Portal>
        )}
      </Stack>
      <input
        ref={file}
        hidden
        type="file"
        accept=".csv,.tsv,.txt,.xlsx,.tables.json,image/png,image/jpeg,image/webp"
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
              : modal === 'append'
                ? 'Append rows'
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
                  disabled={!!busy}
                  aria-busy={!!busy}
                  data-gt-busy={busy ? '' : undefined}
                  onClick={() => file.current?.click()}
                >
                  Browse files
                </Button>
                {sheets.length > 0 && (
                  <TextField
                    select
                    label="Worksheet"
                    SelectProps={{ native: true }}
                    value={sheet}
                    disabled={!!busy}
                    onChange={(e) => read(book.current, Number(e.target.value))}
                  >
                    {sheets.map((s, i) => (
                      <option key={s} value={i}>
                        {s}
                      </option>
                    ))}
                  </TextField>
                )}
                {busy && <Alert severity="info">{busy}</Alert>}
                {image && (
                  <Box
                    component="img"
                    alt="Source table"
                    src={image}
                    sx={{
                      maxWidth: '100%',
                      maxHeight: 270,
                      objectFit: 'contain'
                    }}
                  />
                )}
                {warning && <Alert severity="warning">{warning}</Alert>}
                {image && !busy && (
                  <FormControlLabel
                    label="I checked the recognized cells"
                    control={
                      <Checkbox
                        checked={ack}
                        onChange={(e) => check(e.target.checked)}
                      />
                    }
                  />
                )}
                <TextField
                  disabled={!!busy}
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
                  Include a header row · 5 MB · up to 20,000 rows, 100 columns
                  and 250,000 cells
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
                      secondary,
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
              disabled={
                !!busy || (!!image && !ack) || (!incoming && !text.trim())
              }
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
