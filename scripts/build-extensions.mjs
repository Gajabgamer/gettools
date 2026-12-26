import fs from 'node:fs';
import path from 'node:path';
import esbuild from 'esbuild';
import JSZip from 'jszip';
import Jimp from 'jimp';

const ROOT = process.cwd();
const EXT_ROOT = path.join(ROOT, 'extensions');
const SHARED_DIR = path.join(EXT_ROOT, 'shared');
const SHARED_ICONS = path.join(SHARED_DIR, 'icons');
const SOURCE_ICON = path.join(ROOT, 'public', 'web-app-manifest-192x192.png');
const OUT_DIR = path.join(ROOT, 'public', 'downloads');
const META_OUT = path.join(ROOT, 'src', 'data', 'extensionManifestMeta.json');

const EXTENSIONS = [
  {slug:'to-do',dir:'to-do',zipFolder:'toolsome-to-do',zipFile:'toolsome-to-do-extension.zip'},
  {slug:'sticky-notes',dir:'sticky-notes',zipFolder:'toolsome-sticky-notes',zipFile:'toolsome-sticky-notes-extension.zip'},
  {slug:'tables',dir:'tables',zipFolder:'toolsome-tables',zipFile:'toolsome-tables-extension.zip'},
  {
    slug: 'online-clipboard',
    dir: 'online-clipboard',
    zipFolder: 'toolsome-online-clipboard',
    zipFile: 'toolsome-online-clipboard-extension.zip',
    includeCrypto: true,
    includeQr: true
  },
  {
    slug: 'smart-tab',
    dir: 'smart-tab',
    zipFolder: 'toolsome-smarttab',
    zipFile: 'toolsome-smarttab-extension.zip',
    includeCrypto: false,
    includeQr: true
  },
  {
    slug: 'dev-lens',
    dir: 'dev-lens',
    zipFolder: 'toolsome-devlens',
    zipFile: 'toolsome-devlens-extension.zip',
    includeCrypto: false,
    includeQr: false
  },
  {
    slug: 'quick-resize',
    dir: 'quick-resize',
    zipFolder: 'toolsome-quickresize',
    zipFile: 'toolsome-quickresize-extension.zip',
    includeCrypto: false,
    includeQr: false
  },
  {
    slug: 'plain-paste',
    dir: 'plain-paste',
    zipFolder: 'toolsome-plainpaste',
    zipFile: 'toolsome-plainpaste-extension.zip',
    includeCrypto: false,
    includeQr: false
  },
  {
    slug: 'secret-scrub',
    dir: 'secret-scrub',
    zipFolder: 'toolsome-secretscrub',
    zipFile: 'toolsome-secretscrub-extension.zip',
    includeCrypto: false,
    includeQr: false
  },
  {
    slug: 'quick-cite',
    dir: 'quick-cite',
    zipFolder: 'toolsome-quickcite',
    zipFile: 'toolsome-quickcite-extension.zip',
    includeCrypto: false,
    includeQr: false
  },
  {
    slug: 'clean-read',
    dir: 'clean-read',
    zipFolder: 'toolsome-cleanread',
    zipFile: 'toolsome-cleanread-extension.zip',
    includeCrypto: false,
    includeQr: false
  },
  {
    slug: 'quick-snap',
    dir: 'quick-snap',
    zipFolder: 'toolsome-quicksnap',
    zipFile: 'toolsome-quicksnap-extension.zip',
    includeCrypto: false,
    includeQr: false
  },
  {
    slug: 'page-lens',
    dir: 'page-lens',
    zipFolder: 'toolsome-pagelens',
    zipFile: 'toolsome-pagelens-extension.zip',
    includeCrypto: false,
    includeQr: false
  },
  {
    slug: 'mock-gen',
    dir: 'mock-gen',
    zipFolder: 'toolsome-mockgen',
    zipFile: 'toolsome-mockgen-extension.zip',
    includeCrypto: false,
    includeQr: false
  }
];

async function buildIcons() {
  fs.mkdirSync(SHARED_ICONS, { recursive: true });
  const base = await Jimp.read(SOURCE_ICON);
  for (const size of [16, 32, 48, 128]) {
    const resized = base.clone().resize(size, size);
    await resized.writeAsync(path.join(SHARED_ICONS, `icon-${size}.png`));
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
    outfile: path.join(SHARED_DIR, 'qrcode-lib.js')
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

async function buildOne(ext, outDir = OUT_DIR) {
  const extDir = path.join(EXT_ROOT, ext.dir);
  const manifest = JSON.parse(
    fs.readFileSync(path.join(extDir, 'manifest.json'), 'utf8')
  );
  const zip = new JSZip();

  // Extension-specific files (includes per-extension icons/ if present)
  if (ext.slug === 'to-do') {
    for (const name of ['manifest.json', 'popup.html', 'README.txt']) {
      zip.file(ext.zipFolder + '/' + name, fs.readFileSync(path.join(extDir, name)));
    }
    addDirToZip(zip, path.join(extDir, 'icons'), ext.zipFolder + '/icons');
    zip.file(ext.zipFolder + '/dm-sans-LICENSE.txt', fs.readFileSync(path.join(ROOT, 'public/extensions/dm-sans-LICENSE.txt')));
    const {outputFiles} = await esbuild.build({
      loader: { '.woff2': 'file' },
      entryPoints: ['popup.tsx', 'background.js'].map(name => path.join(extDir, name)),
      outdir: 'build/todo-bundle', bundle: true, write: false,
      format: 'iife', platform: 'browser', target: 'chrome116', minify: true,
      define: {'process.env.NODE_ENV':'"production"'}, legalComments: 'inline'
    });
    for (const file of outputFiles) zip.file(ext.zipFolder + '/' + path.basename(file.path), file.contents);
  } else addDirToZip(zip, extDir, ext.zipFolder);

  // Shared theme
  zip.file(
    `${ext.zipFolder}/theme.css`,
    fs.readFileSync(path.join(SHARED_DIR, 'theme.css'))
  );

  // Fallback to shared icons only if extension has no custom icons
  const ownIconsDir = path.join(extDir, 'icons');
  if (!fs.existsSync(ownIconsDir)) {
    addDirToZip(zip, SHARED_ICONS, `${ext.zipFolder}/icons`);
  }

  // Remove icon.svg from final ZIP if we only want PNG icons in the bundle
  if (ext.includeCrypto) {
    zip.file(
      `${ext.zipFolder}/crypto.js`,
      fs.readFileSync(path.join(SHARED_DIR, 'crypto.js'))
    );
  }
  if (ext.includeQr) {
    zip.file(
      `${ext.zipFolder}/qrcode-lib.js`,
      fs.readFileSync(path.join(SHARED_DIR, 'qrcode-lib.js'))
    );
  }

  const buf = await zip.generateAsync({
    type: 'nodebuffer',
    compression: 'DEFLATE',
    compressionOptions: { level: 9 }
  });
  const outPath = path.join(outDir, ext.zipFile);
  fs.writeFileSync(outPath, buf);
  const kb = (buf.byteLength / 1024).toFixed(1);
  console.log(`Built ${ext.zipFile} v${manifest.version} (${kb} KB)`);

  return {
    slug: ext.slug,
    version: manifest.version,
    sizeBytes: buf.byteLength,
    sizeLabel: `${kb} KB`,
    zipFile: ext.zipFile,
    downloadUrl: `/downloads/${ext.zipFile}`,
    ...(manifest.optional_host_permissions ? {optionalHosts:manifest.optional_host_permissions} : {}),
    permissions: [
      ...(manifest.permissions || []),
      ...(manifest.host_permissions || [])
    ]
  };
}

async function main() {
  const release=['sticky-notes','to-do','online-clipboard'].find(slug=>process.argv.includes('--release-'+slug));
  if(release){
    const meta=JSON.parse(fs.readFileSync(META_OUT,'utf8'));
    const ext=EXTENSIONS.find(item=>item.slug===release);
    meta[ext.slug]=await buildOne(ext);
    fs.writeFileSync(META_OUT,JSON.stringify(meta,null,2)+'\n');
    return;
  }
  // Isolated test builds stay out of public downloads and release metadata.
  const preview = ['desk', 'sticky-notes', 'to-do'].find((slug) =>
    process.argv.includes('--' + slug)
  );
  if (preview) {
    const dir = path.join(ROOT, 'build');
    fs.mkdirSync(dir, { recursive: true });
    await buildOne(
      {
        slug: preview,
        dir: preview,
        zipFolder: 'toolsome-' + preview,
        zipFile: 'toolsome-' + preview + '-extension.zip'
      },
      dir
    );
    return;
  }

  fs.mkdirSync(OUT_DIR, { recursive: true });
  await buildIcons();
  await bundleQrCode();

  const meta = {};
  for (const ext of EXTENSIONS) {
    meta[ext.slug] = await buildOne(ext);
  }
  fs.mkdirSync(path.dirname(META_OUT), { recursive: true });
  fs.writeFileSync(META_OUT, JSON.stringify(meta, null, 2) + '\n', 'utf8');
  console.log(`Wrote ${path.relative(ROOT, META_OUT)}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
