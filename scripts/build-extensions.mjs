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
  {slug:'timer',dir:'timer',zipFolder:'toolsome-timer',zipFile:'toolsome-timer-extension.zip'},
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

async function buildOne(ext, outDir = OUT_DIR, localTimer = false) {
  const extDir = path.join(EXT_ROOT, ext.dir);
  const manifest = JSON.parse(
    fs.readFileSync(path.join(extDir, 'manifest.json'), 'utf8')
  );
  const zip = new JSZip();

  // Extension-specific files (includes per-extension icons/ if present)
  if (ext.slug === 'to-do' || ext.slug === 'timer') {
    const timer = ext.slug === 'timer';
    for (const name of ['manifest.json', 'popup.html', 'README.txt', ...(timer?['sound.html','banner.html','banner.js']:[])]) {
      zip.file(ext.zipFolder + '/' + name, fs.readFileSync(path.join(extDir, name)));
    }
    addDirToZip(zip, path.join(extDir, 'icons'), ext.zipFolder + '/icons');
    if (localTimer) {
      manifest.optional_host_permissions = ['http://localhost/*'];
      manifest.externally_connectable.matches = ['http://localhost/*'];
      manifest.name += ' (Local preview)';
      zip.file(ext.zipFolder + '/manifest.json', JSON.stringify(manifest, null, 2));
      zip.file(ext.zipFolder + '/README.txt', 'LOCAL PREVIEW. Connect only to http://localhost:8794/extensions/desk. Use an isolated browser profile.\n\n'+fs.readFileSync(path.join(extDir,'README.txt'),'utf8'));
    }
    zip.file(ext.zipFolder + '/dm-sans-LICENSE.txt', fs.readFileSync(path.join(ROOT, 'public/extensions/dm-sans-LICENSE.txt')));
    const {outputFiles} = await esbuild.build({
      loader: { '.woff2': 'file' },
      entryPoints: ['popup.tsx', 'background.js', ...(timer?['sound.js']:[])].map(name => path.join(extDir, name)),
      outdir: 'build/todo-bundle', bundle: true, write: false,
      format: 'iife', platform: 'browser', target: 'chrome116', minify: true,
      define: {'process.env.NODE_ENV':'"production"'}, legalComments: 'inline'
    });
    for (const file of outputFiles) {
      const content = localTimer && file.path.endsWith('.js')
        ? file.text.replaceAll('https://toolso.me/*','http://localhost/*').replaceAll('https://toolso.me','http://localhost:8794')
        : file.contents;
      zip.file(ext.zipFolder + '/' + path.basename(file.path), content);
    }
  } else addDirToZip(zip, extDir, ext.zipFolder);

  if (['sticky-notes','pocket'].includes(ext.slug)) {
    const files = await esbuild.build({
      entryPoints: ['src/pages/extensions/noteFiles.ts'], bundle: true,
      define:{__NOTE_PLAYER__:JSON.stringify(process.argv.includes('--local-sticky-notes')?(process.env.STICKY_PREVIEW_ORIGIN||'http://localhost:8794'):'https://toolso.me')},
      format: 'iife', globalName: 'noteFiles', write: false, target: 'chrome110'
    });
    zip.file(ext.zipFolder + '/files.js', files.outputFiles[0].contents);
    zip.file(ext.zipFolder + '/pocket-copy.js', fs.readFileSync(path.join(SHARED_DIR, 'pocket-copy.js')));
  }
  if (ext.slug === 'sticky-notes') {
    const previewOrigin=process.env.STICKY_PREVIEW_ORIGIN||'http://localhost:8794';
    if(!/^http:\/\/localhost:\d{4,5}$/.test(previewOrigin))throw Error('Invalid local Sticky Notes origin');
    const core=await esbuild.build({entryPoints:['worker/note-link.mjs'],bundle:true,format:'iife',globalName:'noteLink',write:false,target:'chrome110',treeShaking:true});
    zip.file(ext.zipFolder + '/board-core.js',core.outputFiles[0].contents);
    zip.file(ext.zipFolder + '/note-trash.css',fs.readFileSync('src/pages/extensions/note-trash.css'));
    zip.file(ext.zipFolder + '/dm-sans.woff2',fs.readFileSync('src/pages/extensions/todo/dm-sans.woff2'));
    zip.file(ext.zipFolder + '/dm-sans-LICENSE.txt',fs.readFileSync('public/extensions/dm-sans-LICENSE.txt'));
    for (const suffix of ['', '.worker']) {
      zip.file(ext.zipFolder + '/sticky-pdf' + (suffix ? '-worker' : '') + '.mjs', fs.readFileSync(path.join(ROOT, 'node_modules/pdfjs-dist/build/pdf'+suffix+'.min.mjs')));
    }
    zip.file(ext.zipFolder+'/pdfjs-LICENSE.txt',fs.readFileSync(path.join(ROOT,'node_modules/pdfjs-dist/LICENSE')));
    const { outputFiles } = await esbuild.build({
      entryPoints: ['src/pages/extensions/noteTools.ts'],
      loader: { '.woff2': 'dataurl' },
      bundle: true, format: 'iife', globalName: 'noteTools',
      write: false, target: 'chrome110'
    });
    zip.file(ext.zipFolder + '/note-tools.js', outputFiles[0].contents);
    // Only this gated shell may be framed. Never expose popup.html or its scripts.
    const inline = fs.readFileSync(path.join(extDir,'popup.html'),'utf8')
      .replace(/<script src="note-tools\.js"[\s\S]*?<script src="popup\.js" defer><\/script>/, '<script src="inline.js" defer></script>')
      .replace('<body>', '<body hidden>');
    if (!inline.includes('src="inline.js"') || inline.includes('src="popup.js"')) throw Error('Check the private Sticky Notes frame entry');
    zip.file(ext.zipFolder + '/inline.html', inline);
    if (process.argv.includes('--local-sticky-notes')) {
      const local = previewOrigin;
      manifest.externally_connectable.matches = ['http://localhost/*'];
      manifest.name += ' (Local preview)';
      zip.file(ext.zipFolder + '/manifest.json', JSON.stringify(manifest, null, 2));
      for (const file of ['sync.js', 'sync-ui.js', 'README.txt']) {
        const content = fs.readFileSync(path.join(extDir, file), 'utf8').replaceAll('https://toolso.me', local);
        zip.file(ext.zipFolder + '/' + file, file === 'README.txt' ? 'LOCAL PREVIEW. Use a separate browser profile with the local Desk server.\n\n' + content : content);
      }
    }
    zip.file(ext.zipFolder + '/kalam-LICENSE.txt', fs.readFileSync('public/extensions/kalam-LICENSE.txt'));
  }


  if (['online-clipboard','quick-snap'].includes(ext.slug))zip.file(ext.zipFolder+'/snap.js',fs.readFileSync(path.join(SHARED_DIR,'snap.js')));
  if (['quick-snap','quick-resize','smart-tab','clean-read'].includes(ext.slug))zip.file(ext.zipFolder+'/relay-connect.js',fs.readFileSync(path.join(SHARED_DIR,'relay-connect.js')));
  if(ext.slug==='online-clipboard'){
    // Run the same app in Chrome's isolated world. No external messaging API for sites.
    const source=(name)=>fs.readFileSync(path.join(extDir,name+'.js'),'utf8');
    const modules=['crypto','qrcode-lib','snap'].map(name=>fs.readFileSync(path.join(SHARED_DIR,name+'.js'),'utf8'));
    const renderer=[...modules,source('relay'),source('editor'),source('popup')].join('\n;\n');
    zip.file(ext.zipFolder+'/sync-app.js',source('mount')+'\nfunction renderRelayApp(){\n'+renderer+'\n}');
    zip.remove(ext.zipFolder+'/mount.js');
    zip.file(ext.zipFolder+'/dm-sans.woff2',fs.readFileSync('src/pages/extensions/todo/dm-sans.woff2'));
    zip.file(ext.zipFolder+'/dm-sans-LICENSE.txt',fs.readFileSync('public/extensions/dm-sans-LICENSE.txt'));
  }
  if(process.argv.includes('--local-relay')){
    const url='http://localhost:8806';
    for(const name of Object.keys(zip.files)){
      if(/\.(js|html|json)$/.test(name)){
        const source=await zip.file(name).async('string');
        zip.file(name,source.replaceAll('https://toolso.me',url));
      }
    }
    const m=JSON.parse(await zip.file(ext.zipFolder+'/manifest.json').async('string'));
    m.name+=' (Local preview)';
    m.homepage_url=url+'/online-clipboard';
    m.host_permissions=['http://localhost/*'];
    if(ext.slug==='online-clipboard') m.content_scripts[0].matches=['http://localhost/relay/app*'];
    zip.file(ext.zipFolder+'/manifest.json',JSON.stringify(m,null,2));
    if(fs.existsSync(path.join(extDir,'README.txt')))zip.file(ext.zipFolder+'/README.txt','LOCAL REVIEW ONLY. Requires '+url+' on this computer.\n\n'+fs.readFileSync(path.join(extDir,'README.txt'),'utf8'));
  }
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
  if(process.argv.includes('--local-relay')){
    const out=path.join(ROOT,'build','relay');
    fs.mkdirSync(out,{recursive:true});
    for(const item of EXTENSIONS.filter(x=>['online-clipboard','quick-snap','quick-resize','smart-tab','clean-read'].includes(x.slug))){
      await buildOne(item,out);
      if(process.argv.includes('--serve-local-zips') && fs.existsSync('dist/downloads'))fs.copyFileSync(path.join(out,item.zipFile),path.join('dist/downloads',item.zipFile));
      const built=await JSZip.loadAsync(fs.readFileSync(path.join(out,item.zipFile)));
      for(const file of Object.values(built.files)){
        if(file.dir)continue;
        const dest=path.join(out,file.name);
        fs.mkdirSync(path.dirname(dest),{recursive:true});
        fs.writeFileSync(dest,await file.async('nodebuffer'));
      }
    }
    return;
  }
  if (process.argv.includes('--local-sticky-notes')) {
    const dir = path.join(ROOT, 'build');
    fs.mkdirSync(dir, { recursive: true });
    const sticky = EXTENSIONS.find(ext => ext.slug === 'sticky-notes');
    await buildOne({ ...sticky, zipFile: 'toolsome-sticky-notes-local.zip' }, dir);
    return;
  }
  if(process.argv.includes('--local-timer')){
    const out=path.join(ROOT,'build');
    fs.mkdirSync(out,{recursive:true});
    const timer=EXTENSIONS.find(ext=>ext.slug==='timer');
    await buildOne({...timer,zipFile:'toolsome-timer-local.zip'},out,true);
    return;
  }
  if(process.argv.includes('--relay-packages')){
    const meta=JSON.parse(fs.readFileSync(META_OUT,'utf8'));
    for(const item of EXTENSIONS.filter(x=>['online-clipboard','quick-snap','quick-resize','smart-tab','clean-read'].includes(x.slug)))meta[item.slug]=await buildOne(item);
    fs.writeFileSync(META_OUT,JSON.stringify(meta,null,2)+'\n');
    return;
  }
  const release=['sticky-notes','to-do','online-clipboard','timer'].find(slug=>process.argv.includes('--release-'+slug));
  if(release){
    const meta=JSON.parse(fs.readFileSync(META_OUT,'utf8'));
    const ext=EXTENSIONS.find(item=>item.slug===release);
    meta[ext.slug]=await buildOne(ext);
    fs.writeFileSync(META_OUT,JSON.stringify(meta,null,2)+'\n');
    return;
  }
  // Isolated test builds stay out of public downloads and release metadata.
  const preview = ['desk','pocket', 'sticky-notes', 'to-do', 'timer'].find((slug) =>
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
