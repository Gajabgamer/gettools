import { Resolver, lookup } from 'node:dns/promises';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const domains = ['toolso.me', 'www.toolso.me'];
const checks = [];
async function check(name, test) {
  try {
    await test();
    console.log('PASS', name);
  } catch (e) {
    console.error('FAIL', name, e.message);
    process.exitCode = 1;
  }
}

const resolve = async (server, host) => {
  const dns = new Resolver({ timeout: 5000, tries: 2 });
  dns.setServers([server]);
  return dns.resolve4(host);
};

for (const host of domains) {
  const authority = (await lookup('ben.ns.cloudflare.com', { family: 4 })).address;
  const expected = await resolve(authority, host);
  for (const server of ['system', '1.1.1.1', '8.8.8.8', '8.8.4.4', '9.9.9.9']) {
    checks.push(check(host + ' via ' + server, async () => {
      const ips = server === 'system'
        ? (await lookup(host, { all: true, family: 4 })).map(row=>row.address)
        : await resolve(server, host);
      assert(ips.length && ips.every(ip=>expected.includes(ip)), 'Different from authoritative DNS ' + ips.join(', '));
    }));
  }
  checks.push(check('HTTPS ' + host, async () => {
    const r = await fetch('https://' + host + '/online-clipboard', { redirect: 'manual', signal: AbortSignal.timeout(15000) });
    if (host === 'www.toolso.me') {
      assert.equal(r.status, 301);
      assert.equal(r.headers.get('location'), 'https://toolso.me/online-clipboard');
    } else {
      assert.equal(r.status, 200);
      assert.match(await r.text(), /<link rel="canonical"[^>]*href="https:\/\/toolso\.me\/online-clipboard"/);
      assert.doesNotMatch(r.headers.get('x-robots-tag') || '', /noindex/i);
    }
    const stats = await fetch('https://' + host + '/api/stats/extensions', { signal: AbortSignal.timeout(15000) });
    assert.equal(stats.status, 200);
    assert((await stats.json()).counts);
  }));
}

for (const scheme of ['http', 'https']) {
  for (const host of ['gettools.tech', 'www.gettools.tech']) {
    for (const path of ['/', '/audio/loop?ref=move%2Ftest']) {
      const url = scheme + '://' + host + path;
      checks.push(check(url, async () => {
        const r = await fetch(url, { redirect: 'manual', signal: AbortSignal.timeout(15000) });
        assert.equal(r.status, 301);
        assert.equal(r.headers.get('location'), 'https://toolso.me' + path);
      }));
    }
  }
}

checks.push(check('Production URL coverage', async () => {
  const live = await fetch('https://gettools.tech/sitemap.xml', { signal: AbortSignal.timeout(15000) });
  assert.equal(live.status, 200);
  const sitemap = readFileSync('dist/sitemap.xml', 'utf8');
  const urls = [...(await live.text()).matchAll(/<loc>https:\/\/gettools\.tech([^<]+)<\/loc>/g)];
  assert(urls.length >= 187);
  for (const [,path] of urls) assert(sitemap.includes('<loc>https://toolso.me'+path+'</loc>'), path);
}));
await Promise.all(checks);
