import fs from 'node:fs';
const target = 'dist/relay/',
  source = 'extensions/online-clipboard/';
fs.mkdirSync(target + 'icons', { recursive: true });
for (const file of ['popup.css', 'editor.js', 'relay.js', 'icons/icon-32.png'])
  fs.copyFileSync(source + file, target + file);
for (const file of ['snap.js', 'qrcode-lib.js', 'crypto.js'])
  fs.copyFileSync('extensions/shared/' + file, target + file);
fs.copyFileSync(
  'src/pages/extensions/todo/dm-sans.woff2',
  target + 'dm-sans.woff2'
);
fs.copyFileSync(
  'public/extensions/dm-sans-LICENSE.txt',
  target + 'dm-sans-LICENSE.txt'
);
// Only one renderer mounts. Phones and profiles without Relay use the standalone app.
fs.writeFileSync(
  target + 'popup.js',
  "if (document.dispatchEvent(new Event('toolsome:relay:v1',{cancelable:true}))) {\n" +
    fs.readFileSync(source + 'popup.js', 'utf8') +
    '\n}\n'
);
fs.writeFileSync(
  target + 'app.html',
  fs
    .readFileSync(source + 'popup.html', 'utf8')
    .replace(
      '</head>',
      '<link rel="manifest" href="./relay.webmanifest"></head>'
    )
);
