import { Pending } from '../../components/experience/Feedback';
import { AgentPanel } from './AgentPanel';
import { address, cellAction } from './cellActions';
import type { Range } from './context';
import { intent, Config, defaults } from './packs';
import { capabilities } from './capabilities.mjs';
import { ContextMenu } from './ContextMenu';
import TuneOutlined from '@mui/icons-material/TuneOutlined';
import { sheetRequest } from './worksheets';
import { answer, askLocal } from './answers';
import { useEffect, useRef, useState } from 'react';
import { Button, Checkbox, FormControlLabel } from '@mui/material';
import AutoAwesomeOutlined from '@mui/icons-material/AutoAwesomeOutlined';
import ArrowUpward from '@mui/icons-material/ArrowUpward';
import AddCommentOutlined from '@mui/icons-material/AddCommentOutlined';
import { labels, Step, stepsOf } from './pipeline';
import { localPlan, validatePlan } from './workflows';
import { Grid, Rules } from './engine';
function why(s: Step) {
  switch (s.op) {
    case 'trim':
      return 'Remove edge spaces so equivalent values match.';
    case 'dedupe':
      return s.mode === 'latest'
        ? 'Compare dates and send unresolved ties for review.'
        : 'Keep one exact match and review conflicting keys.';
    case 'sort':
      return 'Move whole rows so all fields stay together.';
    case 'filter':
      return 'Exclude nonmatching rows from the output only.';
    case 'flag':
      return 'Find missing values without replacing them.';
    default:
      return capabilities[s.op].split('.')[0];
  }
}
type Props = {
  agentApply: (grid: Grid) => void;
  agentKeys: string[];
  agentOther?: Grid;
  agentDisabled: string;
  grid: Grid;
  issues: string[];
  cellPreview: (
    target: Range,
    value: string,
    fill: boolean
  ) => { count: number; affected: number; apply: () => void };
  deselect: () => void;
  clearPack: () => void;
  launch: (config: Config) => void;
  run?: React.ReactNode;
  before: number;
  after: number;
  canUndo: boolean;
  undo: () => void;
  range?: import('./context').Range;
  split: (prompt: string) => void;
  unavailable: boolean;
  data: Grid;
  output: Grid;
  headers: string[];
  types: string[];
  selection: string[];
  rules: Rules;
  dirty: boolean;
  blocked: boolean;
  counts: number[];
  summary: string;
  preview: (s: Step[]) => void;
  apply: () => void;
  discard: () => void;
  review: () => void;
  recipe: () => void;
  show: () => void;
  suggest: () => void;
};
export function Assistant(p: Props) {
  const [agent, openAgent] = useState(false);
  const [receipt, logReceipt] = useState(''),
    [offer, propose] = useState<Step[]>([]);
  const [pending, setPending] = useState<{
    target: Range;
    value: string;
    fill: boolean;
    count: number;
    affected: number;
  }>();
  const [focus, setFocus] = useState<Range>();
  useEffect(() => {
    setPending(undefined);
    setFocus(undefined);
  }, [p.grid, p.range, p.dirty, p.run != null]);
  function localEdit(scoped = false) {
    setPending(undefined);
    const action = cellAction(
      draft,
      p.grid,
      scoped ? p.range : focus ?? p.range,
      scoped
    );
    if (!action) return false;
    const { target } = action;
    setFocus(action.ask || !action.fill ? target : undefined);
    remember('');
    if (action.ask) {
      say((v) => [
        ...v,
        'What should ' +
          address(target) +
          ' (' +
          target.grid[0][target.left] +
          ') contain? Try “Set it to TBD” or “Clear it”.'
      ]);
      return true;
    }
    const { value, fill } = action;
    const { count, affected } = p.cellPreview(target, value, fill);
    setPending({ target, value, fill, count, affected });
    return true;
  }
  const [menu, showMenu] = useState(false);
  const [draft, type] = useState(''),
    [chat, say] = useState<string[]>([]),
    [cloud, allow] = useState(false),
    [ready, status] = useState(false),
    [busy, wait] = useState(false),
    [context, remember] = useState(''),
    [replace, revise] = useState(false);
  const controller = useRef<AbortController>(),
    log = useRef<HTMLDivElement>(null);
  const steps = stepsOf(p.rules);
  const cancel = () => {
    controller.current?.abort();
    wait(false);
  };
  useEffect(() => {
    fetch('/api/tables/plan')
      .then((r) => r.json())
      .then((v) => status(v.available === true))
      .catch(() => {});
    return () => controller.current?.abort();
  }, []);
  useEffect(() => {
    cancel();
    showMenu(false);
    propose([]);
    remember('');
  }, [p.data, p.rules]);
  const runningPack = !!p.run;
  useEffect(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [chat, busy, p.dirty, runningPack]);
  const payload = {
    instruction: draft.trim(),
    headers: p.headers,
    selection: p.selection.filter((h) => p.headers.includes(h)),
    context: JSON.stringify({
      clarification: context.slice(-1250),
      priorSteps: steps.slice(-4).map((s) => ({
        op: s.op,
        mode: s.mode,
        column: s.column,
        columns: s.columns?.slice(0, 3)
      })),
      types: p.types.slice(0, 40),
      replaceLast: replace
    })
  };
  async function analyze(body: string, label: string) {
    if (busy) return;
    const ctrl = new AbortController();
    controller.current = ctrl;
    showMenu(false);
    wait(true);
    remember('');
    type('');
    propose([]);
    const shared = JSON.parse(body).analysis;
    setPending(undefined);
    if (shared.mode === 'selection') {
      try {
        if (localEdit(true)) {
          logReceipt('Local edit · No cells sent to Groq');
          say((v) => [...v, 'You · ' + label + ' · ' + draft]);
          wait(false);
          return;
        }
      } catch (e) {
        logReceipt('Local · No cells sent');
        say((v) => [...v, 'You · ' + draft, (e as Error).message]);
        wait(false);
        return;
      }
    }
    logReceipt(
      label +
        ' · ' +
        (shared.rows?.length ?? shared.rowCount) +
        ' rows × ' +
        shared.headers.length +
        ' columns · ' +
        (shared.mode === 'summary' ? 'Counts only' : 'Values') +
        ' sent once to Groq'
    );
    say((v) => [...v.slice(-28), 'You · ' + label + ' · ' + draft]);
    try {
      const res = await fetch('/api/tables/plan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body,
        signal: ctrl.signal
      });
      const result = await res.json();
      ctrl.signal.throwIfAborted();
      if (
        !res.ok ||
        result.kind !== 'analysis' ||
        typeof result.message !== 'string'
      )
        throw Error(
          res.status === 429
            ? 'Groq request limit reached.'
            : res.status === 413
              ? 'Choose a smaller selection.'
              : 'Analysis failed. Review the context to retry.'
        );
      say((v) => [
        ...v,
        'Groq · ' + result.message,
        ...(shared.mode === 'selection'
          ? [
              'Analysis only · No changes made. To edit this selection, type “Set it to TBD” or “Clear it”.'
            ]
          : [])
      ]);
      if (shared.mode !== 'selection' && result.steps?.length)
        propose(result.steps);
    } catch (e) {
      if (!ctrl.signal.aborted) {
        say((v) => [
          ...v,
          e instanceof Error ? e.message : 'Analysis unavailable.'
        ]);
        type(draft);
      }
    } finally {
      if (!ctrl.signal.aborted) wait(false);
    }
  }
  function prepare(raw: Step[], replacing: boolean) {
    const plan = raw.map((s) =>
      Object.fromEntries(
        Object.entries(s).filter(
          ([, v]) => v !== '' && (!Array.isArray(v) || v.length)
        )
      )
    ) as Step[];
    const tool = plan.find((s) =>
      ['sku', 'json', 'ledger', 'sheets'].includes(s.op)
    );
    if (tool) {
      if (
        plan.length > 1 &&
        plan.at(-1) === tool &&
        String(tool.op) !== 'sheets'
      ) {
        prepare(plan.slice(0, -1), replacing);
      }
      if (
        plan.at(-1) !== tool ||
        (plan.length > 1 && String(tool.op) === 'sheets') ||
        p.unavailable ||
        p.blocked
      )
        throw Error(
          'Finish the current recipe first, then run one workbook tool.'
        );
      if (String(tool.op) === 'sheets')
        p.split('Split into sheets by ' + (tool.column || ''));
      else
        p.launch({
          kind: tool.op as unknown as Config['kind'],
          fields: {
            ...defaults(p.headers),
            ...(tool.column ? { json: tool.column } : {})
          },
          mode: ['count', 'first', 'last'].includes(tool.mode || '')
            ? tool.mode!
            : 'all'
        });
      return;
    }
    if (
      plan.some(
        (s) =>
          s.op === 'dedupe' && s.mode && !['review', 'latest'].includes(s.mode)
      )
    )
      throw Error('Review duplicate choices manually.');
    const candidate = [...(replacing ? steps.slice(0, -1) : steps), ...plan];
    validatePlan({ steps: candidate }, p.data[0]);
    p.preview(candidate);
    remember('');
    revise(false);
    say((v) => [
      ...v,
      'Preview ready · ' + plan.map((s) => labels[s.op]).join(' → ')
    ]);
  }
  async function send() {
    if (!payload.instruction || busy) return;
    const ctrl = new AbortController();
    controller.current = ctrl;
    let replacing = replace;
    const msg = (s: string) => say((v) => [...v.slice(-29), s]);
    propose([]);
    logReceipt('Local · No sheet data sent');
    msg('You · ' + draft);
    type('');
    try {
      if (
        /^(hi|hello|hey|help|good (morning|evening|afternoon))[\s!,.?]*$/i.test(
          payload.instruction
        )
      ) {
        remember('');
        msg(
          'Hi! I can clean this table, calculate totals or create Excel worksheets. Try “Split into sheets by ' +
            p.headers[0] +
            '” or “Count rows”.'
        );
        return;
      }
      if (localEdit()) return;
      setFocus(undefined);
      if (
        /\bwhat (?:should|needs? to|can) (?:i |be )?(?:fix|clean|improve)/i.test(
          draft
        )
      ) {
        remember('');
        msg(
          p.after +
            ' rows flagged. ' +
            (p.issues.join(' · ') || 'No issues detected by local checks.') +
            ' Open Review for details. To fill blanks, try “Fill empty cells with TBD”.'
        );
        return;
      }
      const segments = draft
        .split(/;|\bthen\b/i)
        .map((v) => v.trim())
        .filter(Boolean);
      const pack = intent(segments.at(-1) || draft, p.output, p.selection);
      if (pack) {
        if (segments.length > 1)
          prepare(
            stepsOf(localPlan(segments.slice(0, -1).join(';'), p.headers)),
            false
          );
        remember('');
        p.launch(pack);
        msg('Preparing ' + capabilities[pack.kind]);
        return;
      }
      if (sheetRequest(payload.instruction)) {
        remember('');
        if (p.unavailable || p.dirty || p.blocked) {
          msg(
            'Finish source edits, resolve conflicts and apply or discard any pending preview first. Splitting works with a single table.'
          );
          type(draft);
          return;
        }
        msg(
          'Review the worksheet tabs and row counts, then download one Excel workbook. You can reopen this from Export.'
        );
        p.split(payload.instruction);
        return;
      }
      const local = askLocal(p.output, draft);
      if (local && !context) {
        msg(local);
        return;
      }
      let plan: Step[];
      try {
        if (context) throw Error();
        const previous = steps.at(-1);
        if (
          previous?.op === 'sort' &&
          /^(actually )?(ascending|descending)( instead)?$/i.test(draft.trim())
        ) {
          replacing = true;
          plan = [
            { ...previous, mode: /descending/i.test(draft) ? 'desc' : 'asc' }
          ];
        } else plan = stepsOf(localPlan(draft, p.headers));
      } catch {
        if (!ready || !cloud) {
          type(draft);
          msg(
            ready
              ? 'Enable Groq under Private for natural language, or try “trim; remove duplicates”.'
              : 'Local commands available. Try “trim; remove duplicates” or “sort by ' +
                  p.headers[0] +
                  ' desc”.'
          );
          return;
        }
        wait(true);
        logReceipt('Groq planner · Instructions and metadata only');
        const r = await fetch('/api/tables/plan', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
          signal: ctrl.signal
        });
        if (!r.ok) {
          const detail = await r.json().catch(() => ({}));
          if (detail.error === 'invalid_plan' || detail.error === 'decode')
            throw Error(
              'I could not translate that request into supported steps. Try one change at a time.'
            );
          if (r.status === 413)
            throw Error(
              'The request is too long. Shorten the instructions or column names.'
            );
          if (r.status === 400)
            throw Error(
              'Check the instruction and headings. Cloud commands support up to 100 columns.'
            );
          if (r.status === 429)
            throw Error(
              'AI request limit reached. Local commands are still available.'
            );
          throw Error(
            'Cloud planning is unavailable. Try again or use a local command.'
          );
        }
        const result = await r.json();
        ctrl.signal.throwIfAborted();
        if (result.kind === 'metric') {
          if (result.steps?.length !== 1 || result.steps[0].op !== 'metric')
            throw Error('Choose one metric at a time.');
          msg(answer(p.output, result.steps[0].mode, result.steps[0].column));
          remember('');
          return;
        }
        if (result.kind === 'clarify' || result.kind === 'unsupported') {
          msg(String(result.message));
          remember(
            result.kind === 'clarify'
              ? (context + ' ' + draft + ' ' + result.message).slice(-2200)
              : ''
          );
          return;
        }
        if (
          result.kind !== 'plan' ||
          !Array.isArray(result.steps) ||
          !result.steps.length ||
          result.steps.length > 10
        )
          throw Error(
            'What would you like to change? Include a column name and the action, such as “Sort by ' +
              p.headers[0] +
              ' asc”.'
          );
        if (result.replaceLast === true) replacing = true;
        plan = result.steps;
      }
      prepare(plan, replacing);
    } catch (e) {
      if (!ctrl.signal.aborted) {
        msg(e instanceof Error ? e.message : 'Unable to plan.');
        type(draft);
      }
    } finally {
      if (!ctrl.signal.aborted) wait(false);
    }
  }
  if (agent)
    return (
      <AgentPanel
        source={{
          grid: p.output,
          selection: p.range ? address(p.range) : undefined,
          keys: p.agentKeys,
          other: p.agentOther
        }}
        initial={draft}
        close={() => {
          openAgent(false);
          type('');
        }}
        apply={p.agentApply}
        canUndo={p.canUndo}
        undo={p.undo}
        disabled={p.agentDisabled}
      />
    );
  return (
    <div className="ts-assistant">
      <div ref={log} className="ts-log" aria-live="polite">
        {!p.run && !chat.length && !p.dirty && (
          <>
            <AutoAwesomeOutlined color="primary" sx={{ fontSize: 30 }} />
            <h2>What needs cleaning?</h2>
            <p>
              Ask for a calculation or describe a change. Review the result
              before applying it.
            </p>
            <Button variant="outlined" onClick={p.suggest}>
              Suggest fixes
            </Button>
            {[
              'Split into worksheets',
              'Remove exact duplicates',
              'Trim spaces',
              'Sort by ' + (p.selection[0] || p.headers[0]) + ' asc',
              'Count missing ' + (p.selection[0] || p.headers[0])
            ].map((v) => (
              <button className="ts-prompt" key={v} onClick={() => type(v)}>
                {v}
              </button>
            ))}
          </>
        )}
        {chat.map((v, i) => (
          <p key={i} className={v.startsWith('You ·') ? 'ts-user' : ''}>
            {v}
          </p>
        ))}
        {receipt && <small className="ts-proof">{receipt}</small>}
        {busy && <Pending kind="result" label="Preparing preview" />}
        {!!offer.length && (
          <Button
            onClick={() => {
              try {
                prepare(offer, false);
              } catch (e) {
                say((v) => [...v, (e as Error).message]);
              }
              propose([]);
            }}
          >
            Preview suggested actions
          </Button>
        )}
        {p.run}
        {pending && pending.target.grid === p.grid && !p.dirty && !p.run && (
          <div className="ts-plan">
            <strong>
              {pending.fill
                ? 'Fill blanks'
                : pending.value
                  ? 'Set cells'
                  : 'Clear cells'}{' '}
              · {address(pending.target)}
            </strong>
            <p>
              {pending.target.left === pending.target.right &&
              pending.target.top === pending.target.bottom
                ? JSON.stringify(
                    p.grid[pending.target.top][pending.target.left]
                  ) + ' → '
                : 'New value · '}
              {pending.value
                ? JSON.stringify(pending.value)
                : 'Blank (CSV empty field)'}
            </p>
            <p>
              {pending.count} {pending.count === 1 ? 'cell' : 'cells'} will
              change · Rows flagged {p.after} → {pending.affected}
            </p>
            <Button
              variant="contained"
              onClick={() => {
                try {
                  const { target, value, fill } = pending;
                  p.cellPreview(target, value, fill).apply();
                  say((v) => [
                    ...v,
                    'Applied · ' +
                      address(target) +
                      ' · ' +
                      pending.count +
                      (pending.count === 1 ? ' cell changed' : ' cells changed')
                  ]);
                  setPending(undefined);
                } catch (e) {
                  say((v) => [...v, (e as Error).message]);
                  setPending(undefined);
                }
              }}
            >
              Apply edit
            </Button>
            <Button onClick={() => setPending(undefined)}>Discard edit</Button>
          </div>
        )}
        {!pending && !p.dirty && !p.run && !!chat.length && (
          <div className="ts-check">
            <small>Local checks · {p.after} rows flagged</small>
            {!!steps.length && <div>Recipe · {p.summary}</div>}
            {p.canUndo && (
              <Button
                onClick={() => {
                  p.undo();
                  say((v) => [...v, 'Reverted the last change.']);
                }}
              >
                Revert last change
              </Button>
            )}
          </div>
        )}
        {p.dirty && (
          <div className="ts-plan">
            <strong>Review changes</strong>
            <p>
              Rows flagged · {p.before} → {p.after}
            </p>
            <small>Tools used · All rows · Counts per step</small>
            {steps.map((s, i) => (
              <button key={i} onClick={p.recipe}>
                {i + 1}. {labels[s.op]}{' '}
                {[
                  s.columns?.join(', '),
                  s.column,
                  s.mode,
                  s.find,
                  s.value,
                  s.name
                ]
                  .filter(Boolean)
                  .join(' · ')}{' '}
                ({s.off ? 'skipped' : p.counts[i] ?? 0})<br />
                {why(s)}
              </button>
            ))}
            <p>{p.summary}</p>
            <Button onClick={p.show}>Show changes</Button>
            {p.blocked ? (
              <Button onClick={p.review}>Resolve issues</Button>
            ) : (
              <Button
                variant="contained"
                onClick={() => {
                  p.apply();
                  say((v) => [
                    ...v,
                    'Applied · ' +
                      p.summary +
                      ' · ' +
                      p.after +
                      ' rows flagged.'
                  ]);
                }}
              >
                Apply cleanup
              </Button>
            )}
            <Button onClick={p.discard}>Revert preview</Button>
          </div>
        )}
      </div>
      <div className="ts-compose">
        <div className="ts-inline">
          {ready && (
            <button
              className="ts-agent-open"
              disabled={busy}
              onClick={() => {
                showMenu(false);
                setPending(undefined);
                openAgent(true);
              }}
            >
              <AutoAwesomeOutlined sx={{ fontSize: 15 }} /> Agent
            </button>
          )}
          {ready ? (
            <button
              aria-label="Assistant context"
              title="Assistant context"
              disabled={busy}
              aria-expanded={menu}
              onClick={() => showMenu(!menu)}
            >
              <TuneOutlined fontSize="small" />
              Private{cloud ? ' · Groq' : ' · Local'} ⌄
            </button>
          ) : (
            <small>Local commands · Cloud AI offline</small>
          )}
          <button
            aria-label="New conversation"
            title="New conversation"
            onClick={() => {
              cancel();
              p.clearPack();
              setPending(undefined);
              setFocus(undefined);
              p.deselect();
              logReceipt('');
              propose([]);
              showMenu(false);
              allow(false);
              say([]);
              remember('');
              type('');
              revise(false);
            }}
          >
            <AddCommentOutlined fontSize="small" />
          </button>
        </div>
        {!!p.selection.length && !menu && (
          <button
            className="ts-scope"
            title="Remove column context"
            onClick={p.deselect}
          >
            {p.selection.slice(0, 2).join(', ')}
            {p.selection.length > 2 ? ' …' : ''} ·{' '}
            {p.range
              ? address(p.range) + ' · Recipes use all rows'
              : 'All rows'}{' '}
            ×
          </button>
        )}
        {menu && !!steps.length && (
          <FormControlLabel
            control={
              <Checkbox
                size="small"
                checked={replace}
                onChange={(e) => revise(e.target.checked)}
              />
            }
            label="Replace last step"
          />
        )}
        {menu && (
          <ContextMenu
            cloud={cloud}
            allow={allow}
            close={() => showMenu(false)}
            draft={draft}
            type={type}
            grid={p.output}
            range={p.range}
            submit={analyze}
            metadata={payload}
          />
        )}
        {!menu && (
          <div className="ts-input">
            <textarea
              aria-label="Ask Tables"
              placeholder="Ask about this sheet…"
              rows={2}
              maxLength={1200}
              value={draft}
              onChange={(e) => type(e.target.value)}
              onKeyDown={(e) => {
                if (
                  e.key === 'Enter' &&
                  !e.shiftKey &&
                  !e.nativeEvent.isComposing
                ) {
                  e.preventDefault();
                  void send();
                }
              }}
            />
            <button
              aria-label={busy ? 'Stop' : 'Send'}
              disabled={!busy && !draft.trim()}
              onClick={busy ? cancel : send}
            >
              {busy ? 'Stop' : <ArrowUpward fontSize="small" />}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
