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
type Props = {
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
    remember('');
  }, [p.data, p.rules]);
  useEffect(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [chat, busy, p.dirty]);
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
      say((v) => [...v, 'Groq · ' + result.message]);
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
  async function send() {
    if (!payload.instruction || busy) return;
    const ctrl = new AbortController();
    controller.current = ctrl;
    let replacing = replace;
    const msg = (s: string) => say((v) => [...v.slice(-29), s]);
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
        plan = result.steps.map((s: Step) =>
          Object.fromEntries(
            Object.entries(s).filter(
              ([, v]) => v !== '' && (!Array.isArray(v) || v.length)
            )
          )
        );
        if (
          plan.some(
            (s) =>
              s.op === 'dedupe' &&
              s.mode &&
              !['latest', 'review'].includes(s.mode)
          )
        )
          throw Error('Review duplicate choices manually.');
      }
      const candidate = [...(replacing ? steps.slice(0, -1) : steps), ...plan];
      validatePlan({ steps: candidate }, p.data[0]);
      p.preview(candidate);
      remember('');
      revise(false);
      msg('Preview ready · ' + plan.map((s) => labels[s.op]).join(' → '));
    } catch (e) {
      if (!ctrl.signal.aborted) {
        msg(e instanceof Error ? e.message : 'Unable to plan.');
        type(draft);
      }
    } finally {
      if (!ctrl.signal.aborted) wait(false);
    }
  }
  return (
    <div className="ts-assistant">
      <div ref={log} className="ts-log" aria-live="polite">
        {!chat.length && !p.dirty && (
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
        {busy && <p>Working…</p>}
        {p.dirty && (
          <div className="ts-plan">
            <strong>Proposed recipe</strong>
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
                ({p.counts[i] ?? 0})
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
                    'Applied to this sheet. Use Undo to revert.'
                  ]);
                }}
              >
                Apply cleanup
              </Button>
            )}
            <Button onClick={p.discard}>Discard</Button>
          </div>
        )}
      </div>
      <div className="ts-compose">
        <div className="ts-inline">
          {ready ? (
            <button
              aria-label="Assistant context"
              title="Assistant context"
              disabled={busy}
              onClick={() => showMenu(true)}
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
        {!!steps.length && (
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
      </div>
    </div>
  );
}
