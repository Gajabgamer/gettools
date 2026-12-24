import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { request } from 'node:http';

// Run against wrangler dev --local --port 8791, never against a production store.
function local(host, path, payload) {
  return new Promise((resolve, reject) => {
    const req = request({
      hostname: '127.0.0.1', port: 8791, path, method: payload ? 'POST' : 'GET',
      headers: { Host: host, 'Content-Type': 'application/json' }
    }, res => {
      let body = '';
      res.on('data', data=>body+=data);
      res.on('end',()=>resolve({status:res.statusCode,headers:res.headers,body}));
    });
    req.on('error',reject);
    req.end(payload && JSON.stringify(payload));
  });
}
const old = 'gettools.tech';
const sitemap = readFileSync('dist/sitemap.xml','utf8');
const paths = [...sitemap.matchAll(/<loc>https:\/\/toolso\.me([^<]+)<\/loc>/g)].map(m=>m[1]);
assert(paths.length>=187);
const redirects = readFileSync('dist/_redirects','utf8').trim().split(/\r?\n/).map(line=>line.split(' '));
const query = '?code=123456&ref=a%2Fb';
for (const host of [old,'www.gettools.tech','www.toolso.me']) {
  for(const [path,to] of [...paths.map(path=>[path,path]),...redirects]) {
    const r = await local(host,path+query);
    assert.equal(r.status,301,path);
    assert.equal(r.headers.location,'https://toolso.me'+to+query,path);
  }
  assert.equal((await local(host,'/missing-xyz')).status,404);
  console.log(host, paths.length,'pages and',redirects.length,'aliases passed');
}
assert.equal((await local(old,'/sitemap.xml')).body.replaceAll(old,'toolso.me').replaceAll('\r',''),sitemap.replaceAll('\r',''));
assert.match((await local(old,'/robots.txt')).body,/Sitemap: https:\/\/gettools\.tech\/sitemap.xml/);
for(const zip of readdirSync('dist/downloads').filter(n=>n.endsWith('.zip'))) {
  const r=await local(old,'/downloads/'+zip.replace('toolsome-','gettools-'));
  assert.equal(r.status,200);
  assert(r.body.startsWith('PK'));
}
const clip = await local(old,'/api/clip',{text:'local smoke test',burnAfterRead:true});
const path = '/api/clip/'+JSON.parse(clip.body).code;
assert.equal(JSON.parse((await local('toolso.me',path)).body).text,'local smoke test');
assert([404,410].includes((await local(old,path)).status));
console.log('Legacy discovery files, ZIPs and cross-host burn-after-read passed');
