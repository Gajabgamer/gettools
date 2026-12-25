import { tables } from '../worker/tables.js';
import assert from 'node:assert/strict';
const request = () => {
  const body = JSON.stringify({
    instruction: 'normalize names',
    headers: ['Name', 'Date'],
    selection: ['Name'],
    context: '',
    rows: [['do-not-send']]
  });
  return new Request('https://toolso.me/api/tables/plan', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Origin: 'https://toolso.me',
      'Content-Length': String(body.length)
    },
    body
  });
};
const enabled = { GROQ_API_KEY: 'test-only' };
const ok = async () => new Response(null, { status: 204 });
assert.equal((await tables(request(), {}, ok)).status, 503);
assert.equal(
  (
    await tables(
      request(),
      enabled,
      async () => new Response(null, { status: 429 })
    )
  ).status,
  429
);
const payload = {
  kind: 'plan',
  message: '',
  steps: [{ op: 'case', column: 'Name', mode: 'title' }]
};
const original = globalThis.fetch;
try {
  let sent;
  globalThis.fetch = async (url, init) => {
    sent = JSON.parse(init.body);
    return Response.json({
      choices: [{ message: { content: JSON.stringify(payload) } }]
    });
  };
  assert.deepEqual(
    await (await tables(request(), enabled, ok)).json(),
    payload
  );
  assert.equal(sent.response_format.json_schema.strict, true);
  assert(!JSON.stringify(sent).includes('do-not-send'));
  const analysisRequest = (mode, instruction = 'Explain the data') =>
    new Request('https://toolso.me/api/tables/plan', {
      method: 'POST',
      headers: request().headers,
      body: JSON.stringify({
        instruction,
        analysis: {
          mode,
          headers: ['Name'],
          rows: [['private-sample']],
          rowCount: 1,
          columns: [{ distinct: 1, numeric: 0, missing: 0 }]
        }
      })
    });
  assert.equal(
    (await tables(analysisRequest('summary'), enabled, ok)).status,
    200
  );
  assert(!JSON.stringify(sent).includes('private-sample'));
  assert.equal(
    (await tables(analysisRequest('selection'), enabled, ok)).status,
    200
  );
  assert(JSON.stringify(sent).includes('private-sample'));
  assert.equal(
    (await tables(analysisRequest('invalid'), enabled, ok)).status,
    400
  );
  payload.message = 'Clean up names';
  const proposal = await (
    await tables(analysisRequest('sheet'), enabled, ok)
  ).json();
  assert.deepEqual(proposal.steps, payload.steps);
  const subset = await (
    await tables(analysisRequest('selection'), enabled, ok)
  ).json();
  assert.deepEqual(subset.steps, []);
  const originalSteps = payload.steps;
  payload.steps = [];
  const fallback = await (
    await tables(
      analysisRequest('sheet', 'Please change the Name column to uppercase.'),
      enabled,
      ok
    )
  ).json();
  assert.deepEqual(fallback.steps, [
    { op: 'case', column: 'Name', mode: 'upper' }
  ]);
  const noGuess = await (
    await tables(
      analysisRequest(
        'sheet',
        'Please change the Unknown column to uppercase.'
      ),
      enabled,
      ok
    )
  ).json();
  assert.deepEqual(noGuess.steps, []);
  payload.steps = originalSteps;
  let calls = 0;
  globalThis.fetch = async (url, init) => {
    const config = JSON.parse(init.body);
    if (++calls === 1)
      return Response.json(
        { error: { message: 'schema unsupported' } },
        { status: 400 }
      );
    assert.equal(config.response_format.type, 'json_object');
    return Response.json({
      choices: [{ message: { content: JSON.stringify(payload) } }]
    });
  };
  assert.deepEqual(
    await (await tables(request(), enabled, ok)).json(),
    payload
  );
  assert.equal(calls, 2);
  globalThis.fetch = async () =>
    Response.json({
      choices: [{ message: { content: JSON.stringify(payload) } }]
    });
  const agentRequest = (overrides = {}) =>
    new Request('https://toolso.me/api/tables/plan', {
      method: 'POST',
      headers: request().headers,
      body: JSON.stringify({
        agent: {
          phase: 'plan',
          instruction: 'Prepare sheet',
          mode: 'smart',
          sheet: { headers: ['Name'] },
          observations: [],
          ...overrides
        }
      })
    });
  assert.equal((await tables(agentRequest(), enabled, ok)).status, 200);
  assert.equal(
    (await tables(agentRequest({ mode: 'invalid' }), enabled, ok)).status,
    400
  );
  assert.equal(
    (
      await tables(
        agentRequest(),
        enabled,
        async () => new Response(null, { status: 429 })
      )
    ).status,
    429
  );
  payload.kind = 'inspect';
  payload.steps = [
    { op: 'frequencies', arguments: JSON.stringify({ columns: ['Name'] }) }
  ];
  assert.deepEqual(
    (await (await tables(agentRequest(), enabled, ok)).json()).steps,
    [{ op: 'frequencies', column: 'Name' }]
  );
  payload.steps = [{ op: 'metric', arguments: '{"op":"edit"}' }];
  assert.equal((await tables(agentRequest(), enabled, ok)).status, 422);
  payload.kind = 'implement';
  payload.steps = [];
  assert.equal((await tables(agentRequest(), enabled, ok)).status, 422);
  payload.kind = 'verified';
  assert.equal((await tables(agentRequest(), enabled, ok)).status, 422);
  payload.kind = 'plan';
  payload.steps = [{ op: 'unsupported' }];
  assert.equal((await tables(agentRequest(), enabled, ok)).status, 422);
  assert.equal((await tables(request(), enabled, ok)).status, 422);
  console.log(
    'PASS planner configuration, quota, request minimization, simulated Groq and unknown operation handling'
  );
} finally {
  globalThis.fetch = original;
}
