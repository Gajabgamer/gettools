import fs from 'node:fs';
import path from 'node:path';
import esbuild from 'esbuild';
import JSZip from 'jszip';
import Jimp from 'jimp';

const ROOT = process.cwd();
const EXT_DIR = path.join(ROOT, 'extension');
const ICONS_DIR = path.join(EXT_DIR, 'icons');
const SOURCE_ICON = path.join(ROOT, 'public', 'web-app-manifest-192x192.png');
const OUT_DIR = path.join(ROOT, 'public', 'downloads');
const OUT_ZIP = path.join(OUT_DIR, 'gettools-online-clipboard-extension.zip');

async function buildIcons() {
  fs.mkdirSync(ICONS_DIR, { recursive: true });
  const base = await Jimp.read(SOURCE_ICON);
  for (const size of [16, 32, 48, 128]) {
    const resized = base.clone().resize(size, size);
    await resized.writeAsync(path.join(ICONS_DIR, `icon-${size}.png`));
  }
}

async function bundleQrCode() {
  const entry = `
    import QRCode from 'qrcode';
    globalThis.GTQRCode = {
      toDataURL: (text, opts) => QRCode.toDataURL(text, opts)
    };
  `;
  await esbuild.build({
    stdin: {
      contents: entry,
      resolveDir: ROOT,
      sourcefile: 'qrcode-entry.js'
    },
    bundle: true,
    minify: true,
    format: 'iife',
    platform: 'browser',
    target: ['chrome110'],
    outfile: path.join(EXT_DIR, 'qrcode-lib.js')
  });
}

function addDirToZip(zip, dir, prefix) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    const zipPath = `${prefix}/${entry.name}`;
    if (entry.isDirectory()) {
      addDirToZip(zip, fullPath, zipPath);
    } else if (entry.isFile()) {
      zip.file(zipPath, fs.readFileSync(fullPath));
    }
  }
}

async function main() {
  await buildIcons();
  await bundleQrCode();

  fs.mkdirSync(OUT_DIR, { recursive: true });
  const zip = new JSZip();
  addDirToZip(zip, EXT_DIR, 'gettools-online-clipboard');

  const buf = await zip.generateAsync({
    type: 'nodebuffer',
    compression: 'DEFLATE',
    compressionOptions: { level: 9 }
  });
  fs.writeFileSync(OUT_ZIP, buf);
  console.log(
    `Built ${path.relative(ROOT, OUT_ZIP)} (${(buf.byteLength / 1024).toFixed(1)} KB)`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
