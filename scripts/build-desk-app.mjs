import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { build } from 'esbuild';
import { deskHeaders } from '../worker/desk-policy.mjs';
const read = (file) => readFileSync(file, 'utf8');
const hub = 'dist/extensions/desk/index.html';
const html = read(hub)
  .replace(
    /href="\/site\.webmanifest[^"]*"/,
    'href="/extensions/desk.webmanifest"'
  )
  .replace(
    /href="\/apple-touch-icon.png[^"]*"/,
    'href="/images/desk/app-180.png"'
  )
  .replace(
    'name="apple-mobile-web-app-title" content="Toolsome"',
    'name="apple-mobile-web-app-title" content="Desk"'
  )
  .replace(
    '</head>',
    '<script src="/extensions/install-desk.js"></script></head>'
  );
if (!html.includes('href="/extensions/desk.webmanifest"'))
  throw Error('Desk manifest missing');
writeFileSync(hub, html);
// Embed a static, non-personalized entry so no Desk document or API response needs to be cached.
// An incomplete set of shared chunks can strand the private app before React mounts.
// Keep the public site split, but ship one independent module to Board and offline Desk.
const documentPath = 'dist/desk-app.html';
const original = read(documentPath);
const entry = original.match(
  /<script type="module"[^>]* src="(\/assets\/desk-[\w-]+\.js)"><\/script>/
);
if (!entry) throw Error('Missing Desk module entry');
const app = await build({
  entryPoints: ['dist' + entry[1]],
  bundle: true,
  format: 'esm',
  target: 'es2020',
  minify: true,
  write: false,
  metafile: true
});
if (Object.values(app.metafile.outputs).some((out) => out.imports.length))
  throw Error('Standalone Desk still requires external modules');
function asset(name, data) {
  const digest = createHash('sha256').update(data).digest('hex').slice(0, 16);
  const url = '/assets/' + name + '-' + digest + '.js';
  writeFileSync('dist' + url, data);
  return url;
}
const modulePath = asset('workspace', app.outputFiles[0].contents);
const boot = asset(
  'workspace-start',
  read('scripts/desk-start.js').replace(
    "'__WORKSPACE_MODULE__'",
    JSON.stringify(modulePath)
  )
);
const standalone = original
  .replace(/<link rel="modulepreload"[^>]+>/g, '')
  .replace(
    entry[0],
    '<link rel="modulepreload" crossorigin href="' + modulePath + '">'
  )
  .replace(
    /<link rel="stylesheet"[^>]+href="(\/assets\/[\w.-]+\.css)"[^>]*>/g,
    (_, url) => {
      const css = read('dist' + url);
      if (/<\/style|url\((?!['"]?(?:\/|data:))/i.test(css))
        throw Error('Unexpected Desk stylesheet content');
      return '<style>' + css + '</style>';
    }
  )
  .replace('</body>', '<script src="' + boot + '"></script></body>');
writeFileSync(documentPath, standalone);
const shell = standalone.replace(
  '<html lang="en"',
  '<html lang="en" data-private-desk="yes"'
);
for (const suffix of ['', '.worker'])
  writeFileSync(
    'dist/assets/sticky-pdf' + (suffix ? '-worker' : '') + '.mjs',
    readFileSync('node_modules/pdfjs-dist/build/pdf' + suffix + '.min.mjs')
  );
writeFileSync(
  'dist/assets/sticky-pdf-LICENSE.txt',
  readFileSync('node_modules/pdfjs-dist/LICENSE')
);
const files = [
  '/assets/sticky-pdf.mjs',
  '/assets/sticky-pdf-worker.mjs',
  ...readdirSync('dist/assets')
    .filter((name) => /^kalam-[\w-]+\.woff2$/.test(name))
    .map((name) => '/assets/' + name),
  ...new Set(
    [
      ...shell.matchAll(
        /<(?:link|script|img)\b[^>]*?\s(?:src|href)="(\/[^"]+)"/g
      )
    ]
      .map((match) => match[1])
      .concat('/images/desk/app-512.png', '/images/desk/app-maskable.png')
  )
];
if (
  !files.some((path) => path.startsWith('/assets/')) ||
  files.some(
    (path) =>
      !/^\/(assets\/|images\/desk\/|extensions\/(install-desk\.js|desk\.webmanifest)$)/.test(
        path
      )
  )
)
  throw Error('Unexpected Desk asset list');
const code = read('scripts/desk-sw.js');
const hash = createHash('sha256')
  .update(shell)
  .update(code)
  .update(JSON.stringify(deskHeaders));
for (const file of files) hash.update(readFileSync('dist' + file));
const data = {
  VERSION: hash.digest('hex').slice(0, 16),
  HEADERS: deskHeaders,
  FILES: files,
  SHELL: shell
};
writeFileSync(
  'dist/extensions/desk-sw.js',
  Object.entries(data)
    .map(([name, value]) => 'const ' + name + '=' + JSON.stringify(value) + ';')
    .join('\n') +
    '\n' +
    code
);
writeFileSync('dist/desk/sw.js', readFileSync('dist/extensions/desk-sw.js'));
console.log('Built standalone Desk with ' + files.length + ' public assets');
