import { withActivity } from '../../components/experience/activity';
import { useEffect, useRef, useState } from 'react';
import { Button } from '@mui/material';
import ArrowUpward from '@mui/icons-material/ArrowUpward';
import AutoAwesomeOutlined from '@mui/icons-material/AutoAwesomeOutlined';
import { Mode, Source, Proposal, Report } from './agent';
import { describe, loop, runLocal } from './agentLoop';
import { download, Grid } from './engine';

type Props = {
  source: Source;
  close: () => void;
  apply: (grid: Grid) => void;
  undo: () => void;
  canUndo: boolean;
  disabled: string;
  initial: string;
};
export function AgentPanel({
  source,
  close,
  apply,
  undo,
  canUndo,
  disabled,
  initial
}: Props) {
  const [mode, setMode] = useState<Mode>('smart'),
    [draft, type] = useState(initial),
    [chat, say] = useState<string[]>([]),
    [plan, propose] = useState<Proposal>(),
    [report, show] = useState<Report>(),
    [verified, verify] = useState(false),
    [events, trace] = useState<string[]>([]),
    [busy, wait] = useState(false),
    [error, fail] = useState(''),
    [goal, setGoal] = useState(''),
    [retry, setRetry] = useState(false);
  const ctrl = useRef<AbortController>(),
    log = useRef<HTMLDivElement>(null);
  const event = (s: string) => trace((v) => [...v.slice(-26), s]);
  function stop() {
    ctrl.current?.abort();
    wait(false);
  }
  function reset() {
    stop();
    propose(undefined);
    show(undefined);
    verify(false);
    trace([]);
    fail('');
    setRetry(false);
    setGoal('');
  }
  useEffect(() => {
    reset();
    return () => ctrl.current?.abort();
  }, [
    source.grid,
    source.other,
    source.selection,
    source.keys.join('\n'),
    disabled,
    mode
  ]);
  useEffect(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [chat, events, report, error, plan, busy]);
  const append = (s: string) => say((v) => [...v.slice(-27), s]);
  async function act(action: 'send' | 'implement' | 'verify') {
    if (busy || disabled) return;
    const request = draft.trim();
    if (action === 'send' && !request) return;
    const controller = new AbortController(),
      signal = controller.signal;
    ctrl.current = controller;
    wait(true);
    fail('');
    trace([]);
    setRetry(false);
    let result = action === 'verify' ? report : undefined;
    let executing = action !== 'send';
    try {
      if (action === 'send') {
        type('');
        append('You · ' + request);
        const turn = await loop({
          source,
          mode,
          instruction: request,
          proposal: plan,
          history: chat,
          signal,
          event
        });
        signal.throwIfAborted();
        if (turn.kind !== 'implement') {
          append('Groq · ' + turn.message);
          if (turn.kind === 'plan' || turn.kind === 'revise') {
            setGoal(request);
            propose({ message: turn.message, steps: turn.steps });
            show(undefined);
            verify(false);
          } else if (turn.kind === 'clarify') {
            propose(undefined);
            show(undefined);
            verify(false);
          }
          return;
        }
        executing = true;
      }
      if (!plan) throw Error('Request a plan first.');
      verify(false);
      let failure: string | undefined;
      if (!result) {
        show(undefined);
        append('You · Implement this plan');
        try {
          result = await runLocal(source, plan, signal, event);
          signal.throwIfAborted();
          show(result);
          event('Local checks passed · dimensions and row identities');
        } catch (e) {
          signal.throwIfAborted();
          failure = (e as Error).message;
          event('Stopped · ' + failure);
        }
      }
      const review = await loop({
        source,
        mode,
        instruction: goal,
        history: chat,
        proposal: plan,
        report: result,
        failure,
        signal,
        event
      });
      signal.throwIfAborted();
      append('Groq · ' + review.message);
      if (review.kind === 'verified' && result) {
        verify(true);
      } else if (review.kind === 'revise' || review.kind === 'plan') {
        show(undefined);
        propose({ message: review.message, steps: review.steps });
        event('Revised plan · Approval needed');
      } else {
        show(undefined);
        propose(undefined);
        event('No changes applied.');
      }
    } catch (e) {
      if (!signal.aborted) {
        fail((e as Error).message);
        if (!executing) type(request);
        if (result) setRetry(true);
      }
    } finally {
      if (!signal.aborted) wait(false);
    }
  }
  const changed = report && (report.changed || report.moved || report.removed);
  return (
    <div className="ts-assistant ts-agent">
      <div className="ts-log" ref={log} aria-live="polite">
        <div className="ts-agent-title">
          <AutoAwesomeOutlined fontSize="small" /> Tables agent
        </div>
        {!chat.length && (
          <>
            <h2>What’s the goal?</h2>
            <p>
              Groq can inspect your active sheet and build a plan. Review the
              tools, then choose Implement plan to run them on a copy.
            </p>
            <small>
              {source.grid.length - 1} rows · {source.grid[0].length} columns
              {source.selection ? ' · Selected ' + source.selection : ''}
            </small>
          </>
        )}
        {chat.map((line, i) => (
          <p key={i} className={line.startsWith('You ·') ? 'ts-user' : ''}>
            {line}
          </p>
        ))}
        {!!events.length && (
          <details open={busy} className="ts-agent-trace">
            <summary>
              {busy ? events.at(-1) : 'Activity · ' + events.length + ' events'}
            </summary>
            {events.map((s, i) => (
              <div key={i}>{s}</div>
            ))}
          </details>
        )}
        {error && <p role="alert">{error}</p>}
        {plan && (
          <div className="ts-plan">
            <strong>{report ? 'Execution report' : 'Proposed plan'}</strong>
            <ol>
              {plan.steps.map((s, i) => (
                <li key={i}>
                  {describe(s)}
                  {s.range === 'selection' && ' (' + source.selection + ')'}
                  {report && (
                    <small>
                      {' '}
                      · {report.stats[i].affected} affected ·{' '}
                      {report.stats[i].invalid} flagged
                    </small>
                  )}
                </li>
              ))}
            </ol>
            {!report && (
              <>
                <small>
                  {source.other
                    ? 'Two tables loaded. Results are exported separately.'
                    : 'Active sheet including hidden rows. No changes yet.'}
                </small>
                <br />
                <Button
                  variant="contained"
                  disabled={busy || !!disabled}
                  onClick={withActivity(() => act('implement'))}
                >
                  Implement plan
                </Button>
              </>
            )}
            {report && (
              <>
                <strong>
                  {verified ? 'Reviewed by Groq' : 'Awaiting review'}
                </strong>
                <p>
                  {report.changed} cells changed · {report.removed} rows
                  excluded · {report.moved} moved
                  <br />
                  Rows flagged · {report.beforeFlagged} →{' '}
                  {report.after.flaggedRows}
                </p>
                {!!report.examples.length && (
                  <details>
                    <summary>Sample changes on this device</summary>
                    {report.examples.map((s, i) => (
                      <div key={i}>{s}</div>
                    ))}
                  </details>
                )}
                {report.parts?.map((p, i) => (
                  <div key={i}>
                    {p.name} · {p.rows.length - 1} rows
                  </div>
                ))}
                {(retry || (!verified && !busy)) && (
                  <Button
                    disabled={busy}
                    onClick={withActivity(() => act('verify'))}
                  >
                    Retry verification
                  </Button>
                )}
                {verified &&
                  !busy &&
                  (report.parts || source.other ? (
                    <Button
                      variant="contained"
                      onClick={withActivity(() =>
                        download(
                          report.grid,
                          'xlsx',
                          undefined,
                          'Tables-agent.xlsx',
                          report.parts
                        ).catch((e) => fail(e.message))
                      )}
                    >
                      Download workbook
                    </Button>
                  ) : changed ? (
                    <>
                      <small>
                        Apply makes the result your working sheet. Current
                        recipe steps are baked into it. Undo restores them.
                      </small>
                      <br />
                      <Button
                        variant="contained"
                        onClick={() => {
                          apply(report.grid);
                          append(
                            'Applied · ' +
                              report.changed +
                              ' cells changed · ' +
                              report.removed +
                              ' rows excluded.'
                          );
                          reset();
                        }}
                      >
                        Apply changes
                      </Button>
                    </>
                  ) : (
                    <p>No cell or row changes to apply.</p>
                  ))}
              </>
            )}
            <Button
              disabled={busy}
              onClick={() => {
                reset();
                append('Discarded. The sheet is unchanged.');
              }}
            >
              Discard
            </Button>
          </div>
        )}
        {!busy && !plan && canUndo && (
          <Button
            onClick={() => {
              undo();
              append('Reverted the last change.');
            }}
          >
            Revert last change
          </Button>
        )}
      </div>
      <div className="ts-compose">
        {disabled && <p>{disabled}</p>}
        <div className="ts-inline">
          <button disabled={busy} onClick={close}>
            ← Local
          </button>
          <select
            aria-label="Agent access"
            value={mode}
            disabled={busy}
            onChange={(e) => {
              setMode(e.target.value as Mode);
              say([]);
              type('');
            }}
          >
            <option value="smart">Smart · Groq</option>
            <option value="full">Full · Groq</option>
          </select>
          <button
            disabled={busy}
            onClick={() => {
              reset();
              say([]);
              type('');
            }}
          >
            New chat
          </button>
        </div>
        <small>
          {mode === 'smart'
            ? 'Sends chat, headings, types and statistics. No row excerpts.'
            : 'Groq may read cell excerpts from any active sheet row, including hidden data.'}{' '}
          Multiple requests per task.
        </small>
        <div className="ts-input">
          <textarea
            rows={2}
            aria-label="Agent instruction"
            disabled={!!disabled || busy}
            maxLength={1200}
            value={draft}
            onChange={(e) => type(e.target.value)}
            placeholder={
              plan
                ? 'Revise the plan or ask a question…'
                : 'Describe your goal…'
            }
            onKeyDown={(e) => {
              if (
                e.key === 'Enter' &&
                !e.shiftKey &&
                !e.nativeEvent.isComposing
              ) {
                e.preventDefault();
                void act('send');
              }
            }}
          />
          <button
            aria-label={busy ? 'Stop agent' : 'Send to agent'}
            disabled={!busy && (!draft.trim() || !!disabled)}
            onClick={() => {
              if (busy) {
                stop();
                if (report) setRetry(true);
                event('Stopped. No changes applied.');
              } else void act('send');
            }}
          >
            {busy ? 'Stop' : <ArrowUpward fontSize="small" />}
          </button>
        </div>
      </div>
    </div>
  );
}
