import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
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
const shell = read('dist/desk-app.html').replace(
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
    [...shell.matchAll(/(?:src|href)="(\/[^"]+)"/g)]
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
console.log('Built standalone Desk with ' + files.length + ' public assets');
