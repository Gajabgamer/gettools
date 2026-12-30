import { withActivity } from '../../components/experience/activity';
import { useState, useEffect, useRef } from 'react';
import { Button, Checkbox, FormControlLabel } from '@mui/material';
import { parse, download, csv, Grid } from './engine';
import { Config, defaults, Output, packs, Pack } from './packs';
import type { Part } from './worksheets';
import { fromCells } from './workflows';
const storage = 'tables.pack.v1.';
function read(kind: Pack): Config | undefined {
  try {
    const value = JSON.parse(localStorage.getItem(storage + kind) || 'null');
    if (
      value?.kind === kind &&
      value.fields &&
      typeof value.fields === 'object' &&
      (!value.keys || Array.isArray(value.keys))
    )
      return value;
  } catch {
    return;
  }
}
export function PackList({
  heads,
  columns,
  start
}: {
  heads: string[];
  columns: string[];
  start: (c: Config) => void;
}) {
  const fields = defaults(heads);
  if (columns.length === 1) fields.json = columns[0];
  const best = columns.length
    ? 'json'
    : fields.sku
      ? 'sku'
      : fields.invoice
        ? 'ledger'
        : '';
  return (
    <div className="ts-packs">
      <strong>Recipe packs</strong>
      {(Object.keys(packs) as Pack[])
        .sort((a, b) => Number(b === best) - Number(a === best))
        .map((kind) => {
          const saved = read(kind);
          return (
            <div key={kind}>
              <button onClick={() => start({ kind, fields, mode: 'all' })}>
                {packs[kind]}
              </button>
              {kind === best && (
                <small>
                  Suggested for{' '}
                  {kind === 'json'
                    ? columns.join(', ')
                    : fields[best === 'sku' ? 'sku' : 'invoice']}
                </small>
              )}
              {saved && (
                <button onClick={() => start(saved)}>
                  Reuse saved settings
                </button>
              )}
            </div>
          );
        })}
    </div>
  );
}
async function zip(parts: Part[]) {
  const Zip = (await import('jszip')).default,
    archive = new Zip();
  for (const p of parts)
    archive.file(p.name + '.csv', '\uFEFF' + csv(p.rows, ','));
  const a = document.createElement('a');
  a.download = 'toolso-me-tables.zip';
  a.href = URL.createObjectURL(await archive.generateAsync({ type: 'blob' }));
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
async function ledgerFile(f: File) {
  if (f.size > 5000000) throw Error('Use a file under 5 MB.');
  if (!/\.xlsx$/i.test(f.name))
    return parse(await f.text(), /\.tsv$/i.test(f.name) ? '\t' : '');
  const buffer = await f.arrayBuffer();
  return new Promise<Grid>((resolve, reject) => {
    const w = new Worker(new URL('./workbook.worker.ts', import.meta.url), {
      type: 'module'
    });
    const stop = () => {
      w.terminate();
      clearTimeout(timer);
    };
    const timer = setTimeout(() => {
      stop();
      reject(Error('Workbook timed out.'));
    }, 20000);
    w.onerror = () => {
      stop();
      reject(Error('Unable to read ledger.'));
    };
    w.onmessage = ({ data }) => {
      stop();
      try {
        if (data.error) throw Error(data.error);
        resolve(parse(fromCells(data.grid), '\t'));
      } catch (e) {
        reject(e);
      }
    };
    w.postMessage({ buffer, index: 0 }, [buffer]);
  });
}
export function PackRun({
  onView,
  report,
  initial,
  grid,
  ids,
  done,
  view,
  source,
  blocked
}: {
  onView: (p: Part) => void;
  report: (s: string) => void;
  initial: Config;
  grid: Grid;
  ids: number[];
  done: () => void;
  view: (p?: Part) => void;
  source: (n: number) => void;
  blocked: boolean;
}) {
  const [config, set] = useState(initial),
    [other, pair] = useState<Grid>(),
    [result, show] = useState<Output>(),
    [error, fail] = useState(''),
    [busy, wait] = useState(false),
    [applied, commit] = useState(false),
    [notice, note] = useState(''),
    [paths, keys] = useState<string[]>([]);
  const ref = useRef<Worker>();
  const { kind, fields } = config;
  const update = (v: Partial<Config>) => {
    set({ ...config, ...v });
    view();
    note('');
    show(undefined);
    commit(false);
  };
  useEffect(() => {
    show(undefined);
    commit(false);
    view();
    fail('');
    wait(false);
    if (blocked) {
      fail(
        'Apply pending recipe steps first. Finish source edits, resolve conflicts and close any second comparison table.'
      );
      return;
    }
    if (kind === 'ledger' && !other) return;
    const worker = new Worker(new URL('./packs.worker.ts', import.meta.url), {
      type: 'module'
    });
    ref.current = worker;
    wait(true);
    worker.onmessage = ({ data }) => {
      wait(false);
      worker.terminate();
      if (data.error) {
        fail(data.error);
        return;
      }
      report(data.result.issues + ' flagged · ' + data.result.changes);
      show(data.result);
      keys(data.result.paths || []);
    };
    worker.onerror = () => {
      fail('Processing failed. Try a smaller input.');
      wait(false);
      worker.terminate();
    };
    worker.postMessage({ grid, ids, config, other });
    return () => worker.terminate();
  }, [config, other, grid, ids, blocked, kind, view, report]);
  const map = (k: string, title: string, table = grid) => (
    <label key={k}>
      {title}
      <select
        aria-label={title}
        value={fields[k] || ''}
        onChange={(e) =>
          update({
            fields: { ...fields, [k]: e.target.value },
            ...(k === 'json' ? { keys: undefined } : {})
          })
        }
      >
        <option value="">Choose column</option>
        {table[0].map((h) => (
          <option key={h}>{h}</option>
        ))}
      </select>
    </label>
  );
  const ledger = (prefix: string, table: Grid) =>
    ['invoice', 'vendor', 'currency', 'amount'].map((k) =>
      map(prefix + k, (prefix ? 'Ledger ' : 'Invoice file ') + k, table)
    );
  function save() {
    try {
      localStorage.setItem(
        storage + kind,
        JSON.stringify({
          ...config,
          keys:
            config.keys ?? (config.mode !== 'count' ? result?.paths : undefined)
        })
      );
      note('Settings saved here. Reuse from Recipes.');
    } catch {
      fail('Browser storage unavailable.');
    }
  }
  return (
    <section className="ts-run">
      <div className="ts-inline">
        <strong>{packs[kind]}</strong>
        <button onClick={done}>Close</button>
      </div>
      <small>
        Local · All preview rows and columns, including hidden fields
      </small>
      <details open={!!error || (kind === 'ledger' && !other)}>
        <summary>Mappings and options</summary>
        {kind === 'json' ? (
          <>
            {map('json', 'JSON column')}
            {map('parent', 'Parent ID (optional)')}
            <label>
              Output
              <select
                value={config.mode}
                onChange={(e) =>
                  update({ mode: e.target.value, keys: undefined })
                }
              >
                <option value="all">Expand to Steps</option>
                <option value="count">Count items</option>
                <option value="first">Extract first</option>
                <option value="last">Extract last</option>
                <option value="index">Extract by index</option>
              </select>
            </label>
            {config.mode === 'index' && (
              <label>
                Item number
                <input
                  type="number"
                  min="1"
                  value={fields.index || ''}
                  onChange={(e) =>
                    update({ fields: { ...fields, index: e.target.value } })
                  }
                />
              </label>
            )}
            <label>
              Nested JSON pointer
              <input
                placeholder="/events/0/steps"
                value={config.path || ''}
                onChange={(e) =>
                  update({ path: e.target.value, keys: undefined })
                }
              />
            </label>
            <button onClick={() => update({ keys: undefined })}>
              Refresh all keys
            </button>
          </>
        ) : kind === 'sku' ? (
          ['sku', 'variant', 'price', 'quantity', 'currency'].map((k) =>
            map(k, k === 'sku' ? 'SKU' : k + ' (optional)')
          )
        ) : (
          <>
            {ledger('', grid)}
            <label>
              Tolerance per currency
              <input
                value={config.tolerance || '0'}
                onChange={(e) => update({ tolerance: e.target.value })}
              />
            </label>
            <label>
              Ledger · CSV, TSV or first Excel sheet
              <input
                type="file"
                accept=".xlsx,.tsv,.csv"
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  if (!f) return;
                  pair(undefined);
                  fail('');
                  try {
                    const g = await ledgerFile(f);
                    pair(g);
                    update({
                      fields: {
                        ...fields,
                        ...defaults(g[0], 'other_'),
                        ...Object.fromEntries(
                          Object.entries(fields).filter(
                            ([k, v]) =>
                              k.startsWith('other_') && g[0].includes(v)
                          )
                        )
                      }
                    });
                  } catch (e) {
                    fail((e as Error).message);
                  }
                }}
              />
            </label>
            {other && ledger('other_', other)}
          </>
        )}
      </details>
      {kind === 'json' && paths.length > 0 && (
        <details>
          <summary>
            Extract keys · {config.keys?.length ?? paths.length} of{' '}
            {paths.length}
          </summary>
          {paths.map((k) => (
            <FormControlLabel
              key={k}
              label={k}
              control={
                <Checkbox
                  size="small"
                  checked={(config.keys || paths).includes(k)}
                  onChange={(e) =>
                    update({
                      keys: e.target.checked
                        ? [...(config.keys || []), k]
                        : (config.keys || paths).filter((x) => x !== k)
                    })
                  }
                />
              }
            />
          ))}
        </details>
      )}
      {busy && (
        <button
          onClick={() => {
            ref.current?.terminate();
            wait(false);
            fail('Cancelled. Change options to retry.');
          }}
        >
          Preparing workbook · Cancel
        </button>
      )}
      {error && <p role="alert">{error}</p>}
      {result && (
        <>
          <p>
            {kind === 'json'
              ? 'Keep each item linked to its original row.'
              : kind === 'sku'
                ? 'Keep identifiers as text and isolate uncertain products.'
                : 'Only unique keys match. Totals include duplicates and exclude unparseable amounts.'}
          </p>
          <details>
            <summary>Tools used · {result.tools.length}</summary>
            <ol>
              {result.tools.map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ol>
          </details>
          <strong>
            {result.issues} {result.issues === 1 ? 'exception' : 'exceptions'} ·{' '}
            {result.changes}
          </strong>
          <small>
            {applied ? 'Applied workbook' : 'Preview worksheets'} · Source
            unchanged
          </small>
          {result.parts.map((p) => (
            <button className="ts-tab" key={p.name} onClick={() => onView(p)}>
              {p.name} ({p.rows.length - 1})
            </button>
          ))}
          {kind !== 'ledger' && result.issues > 0 && (
            <details>
              <summary>Locate flagged rows</summary>
              {result.parts
                .at(-1)!
                .rows.slice(1, 51)
                .map((r) => (
                  <button key={r[0]} onClick={() => source(+r[0])}>
                    Row {r[0]} · {r[1]}
                  </button>
                ))}
            </details>
          )}
          {!applied ? (
            <Button
              variant="contained"
              onClick={() => {
                commit(true);
                view(result.parts[0]);
              }}
            >
              Apply workbook
            </Button>
          ) : (
            <>
              <Button
                variant="contained"
                onClick={withActivity(() =>
                  download(
                    grid,
                    'xlsx',
                    undefined,
                    'toolso-me-' + kind,
                    result.parts
                  ).catch((e) => fail(e.message))
                )}
              >
                Download Excel
              </Button>
              <Button
                onClick={withActivity(() =>
                  zip(result.parts).catch((e) => fail(e.message))
                )}
              >
                Download CSV zip
              </Button>
              <Button onClick={save}>Save pack settings</Button>
            </>
          )}
          <Button onClick={done}>Revert</Button>
          {notice && <small>{notice}</small>}
        </>
      )}
    </section>
  );
}
