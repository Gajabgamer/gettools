import { test } from 'node:test';
import assert from 'node:assert/strict';
import { downloadEvent } from './download-event.mjs';

const slug = 'online-clipboard';
const click = crypto.randomUUID();
const url =
  'https://toolso.me/downloads/file.zip?via=hub&source=group_2&click=' + click;
function event({
  path = url,
  headers = {},
  cf = {},
  status = 200,
  method = 'GET'
} = {}) {
  const request = new Request(path, {
    method,
    headers: { 'user-agent': 'Mozilla/5.0', ...headers }
  });
  request.cf = cf;
  return downloadEvent(request, { status }, slug);
}

test('counts a marked click with limited attribution', () => {
  assert.deepEqual(event({ cf: { country: 'IN' } }), {
    slug,
    click,
    via: 'hub',
    source: 'group_2',
    country: 'IN'
  });
  assert.equal(
    event({ path: url.replace('group_2', 'unapproved') }).source,
    'direct-or-unknown'
  );
  assert.equal(
    event({ path: url.replace('hub', 'clipboard') }).via,
    'clipboard'
  );
});

test('excludes raw links, automation, partial responses and preloads', () => {
  for (const options of [
    { path: url.split('?')[0] },
    { method: 'HEAD' },
    { status: 206 },
    { status: 404 },
    { cf: { verifiedBotCategory: 'AI Search' } },
    { cf: { botManagement: { verifiedBot: true } } },
    { headers: { 'user-agent': 'ClaudeBot/1.0' } },
    { headers: { 'user-agent': 'GPTBot/1.4' } },
    { headers: { 'sec-purpose': 'prefetch' } },
    { headers: { range: 'bytes=1-' } },
    { headers: { 'sec-fetch-site': 'cross-site' } }
  ])
    assert.equal(event(options), null);
});

import { discoveryEvent } from './download-event.mjs';

function activity(fields, overrides = {}) {
  const body = JSON.stringify({
    slug,
    stage: 'view',
    source: 'google',
    via: 'home',
    ...fields
  });
  const req = new Request('https://toolso.me/api/stats/discovery', {
    method: 'POST',
    headers: {
      'user-agent': 'Mozilla/5.0',
      origin: 'https://toolso.me',
      'content-type': 'application/json',
      'content-length': String(body.length),
      ...overrides
    },
    body
  });
  return discoveryEvent(req, new Set([slug]));
}
test('only accepts known products and event types from the same site', async () => {
  for (const stage of ['view', 'open', 'detail', 'intent']) {
    assert.deepEqual(await activity({ stage }), {
      slug,
      stage,
      via: 'home',
      source: 'google',
      country: 'unknown'
    });
  }
  for (const fields of [
    { slug: 'missing' },
    { stage: 'served' },
    { stage: 'install' },
    { via: 'image' },
    { via: 'custom' }
  ]) {
    assert.equal(await activity(fields), null);
  }
  assert.equal(await activity({}, { origin: 'https://other.test' }), null);
  assert.equal(await activity({}, { 'user-agent': 'Googlebot' }), null);
  assert.equal(await activity({}, { 'content-length': '420' }), null);
  assert.equal(
    (await activity({ source: 'private data' })).source,
    'direct-or-unknown'
  );
});
test('download attribution preserves extensions discovered on the homepage, search and product pages', () => {
  for (const via of ['home', 'product', 'search', 'clipboard'])
    assert.equal(event({ path: url.replace('hub', via) }).via, via);
  assert.equal(event({ path: url.replace('hub', 'image') }), null);
});
