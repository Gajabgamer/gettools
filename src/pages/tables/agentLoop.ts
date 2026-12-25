import { labels, Op } from './pipeline';
import {
  Mode,
  Source,
  Proposal,
  Report,
  profile,
  observe,
  validateCalls,
  Call
} from './agent';
export type Turn = Proposal & {
  kind:
    | 'inspect'
    | 'answer'
    | 'clarify'
    | 'implement'
    | 'plan'
    | 'revise'
    | 'verified';
};
type Options = {
  source: Source;
  mode: Mode;
  instruction: string;
  history: string[];
  proposal?: Proposal;
  report?: Report;
  failure?: string;
  signal: AbortSignal;
  event: (s: string) => void;
};
export const describe = (s: Call) =>
  [
    Object.hasOwn(labels, s.op)
      ? labels[s.op as Op]
      : (
          {
            rangeTransform: 'Transform range',
            calculate: 'Calculate',
            assign: 'Set matching cells',
            edit: 'Set cells',
            sheets: 'Split worksheets',
            json: 'Extract JSON',
            ledger: 'Reconcile ledger',
            sku: 'Check SKUs'
          } as Record<string, string>
        )[s.op] || s.op,
    ...Object.entries(s)
      .filter(([k]) => k !== 'op')
      .map(([k, v]) => k + ' ' + JSON.stringify(v))
  ].join(' · ');
export function runLocal(
  source: Source,
  proposal: Proposal,
  signal: AbortSignal,
  event: (s: string) => void
) {
  return new Promise<Report>((resolve, reject) => {
    signal.throwIfAborted();
    const worker = new Worker(new URL('./agent.worker.ts', import.meta.url), {
      type: 'module'
    });
    const stop = () => {
      worker.terminate();
      clearTimeout(timer);
      signal.removeEventListener('abort', abort);
    };
    const fail = (e: string) => {
      stop();
      reject(Error(e));
    };
    const abort = () => fail('Stopped.');
    const timer = setTimeout(
      () => fail('Execution time limit reached.'),
      20000
    );
    signal.addEventListener('abort', abort, { once: true });
    worker.onerror = () => fail('Local execution failed.');
    worker.onmessage = ({ data }) => {
      if (data.error) return fail(data.error);
      if (data.index !== undefined)
        return event(
          'Running ' + (data.index + 1) + ' · ' + proposal.steps[data.index].op
        );
      stop();
      resolve(data.result);
    };
    worker.postMessage({ source, steps: proposal.steps });
  });
}
export async function loop({
  source,
  mode,
  instruction,
  history,
  proposal,
  report,
  failure,
  signal,
  event
}: Options): Promise<Turn> {
  const phase = report || failure ? 'verify' : 'plan';
  const observations: unknown[] = [];
  const seen = new Set<string>();
  const base = {
    mode,
    phase,
    instruction,
    history: history.slice(-8).map((x) => x.slice(0, 650)),
    proposal,
    sheet: profile(source),
    execution: failure
      ? { failed: failure }
      : report
        ? {
            after: report.after,
            steps: report.stats,
            changed: report.changed,
            removed: report.removed,
            moved: report.moved,
            worksheetSizes: report.parts?.map((p) => p.rows.length - 1)
          }
        : undefined
  };
  for (let round = 0; round < 5; round++) {
    signal.throwIfAborted();
    const body = JSON.stringify({ agent: { ...base, observations } });
    if (new TextEncoder().encode(body).length > 24000)
      throw Error(
        'Context exceeds 24 KB. Start a new conversation or narrow the request.'
      );
    event(
      phase === 'verify'
        ? 'Checking the result with Groq…'
        : round
          ? 'Reviewing tool results…'
          : 'Inspecting the workbook…'
    );
    const response = await fetch('/api/tables/plan', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body,
      signal
    });
    if (response.status === 422 && round < 3) {
      observations.push({
        error: 'Return a valid JSON tool decision with kind, message and steps.'
      });
      continue;
    }
    if (!response.ok)
      throw Error(
        response.status === 429
          ? 'Agent request limit reached. Try later or use local tools.'
          : 'Groq could not complete this turn. Retry when ready.'
      );
    const turn: Turn = await response.json();
    signal.throwIfAborted();
    if (typeof turn.message !== 'string' || !Array.isArray(turn.steps))
      throw Error('Invalid agent response.');
    if (turn.kind === 'inspect') {
      if (
        !turn.steps.length ||
        turn.steps.length > 4 ||
        observations.length + turn.steps.length > 12
      )
        throw Error('Inspection limit reached. Narrow your request.');
      for (const call of turn.steps) {
        const key = JSON.stringify(call);
        let result: unknown;
        try {
          if (seen.has(key))
            throw Error('Already inspected. Use the previous result.');
          seen.add(key);
          result = observe(report?.grid ?? source.grid, call, mode);
          if (JSON.stringify(result).length > 3800)
            throw Error('Request a smaller excerpt.');
          event(
            'Inspected · ' +
              describe(call) +
              (call.op === 'metric' ? ' · ' + result : '')
          );
        } catch (e) {
          result = { error: (e as Error).message };
          event('Inspection limited · ' + (e as Error).message);
        }
        observations.push({ call, result });
      }
      continue;
    }
    if (turn.kind === 'plan' || turn.kind === 'revise') {
      try {
        validateCalls(turn.steps, source);
        if (
          phase === 'verify' &&
          JSON.stringify(turn.steps) === JSON.stringify(proposal?.steps)
        )
          throw Error('Propose a different fix or explain the limitation.');
      } catch (e) {
        if (round === 4 || observations.length >= 12) throw e;
        event('Checking a revised tool choice…');
        observations.push({
          invalid: turn.steps,
          reason: (e as Error).message
        });
        continue;
      }
    }
    if (turn.kind === 'implement' && (!proposal || phase !== 'plan'))
      throw Error('Request a plan first.');
    if (turn.kind === 'verified' && !report)
      throw Error('No completed result to verify.');
    return turn;
  }
  throw Error('Inspection stopped after five rounds. Try a narrower goal.');
}
