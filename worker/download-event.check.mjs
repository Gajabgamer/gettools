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
