import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {createRequire} from 'node:module';
import { transformSync } from 'esbuild';
import { marked } from 'marked';

/**
 * Generates static per-route HTML files under dist/<route>/index.html with:
 *   1. Unique <title>, <meta name="description">, OpenGraph tags, and canonical URL
 *   2. Route-specific JSON-LD structured data (WebSite, WebApplication, BreadcrumbList, CollectionPage, FAQPage)
 *   3. Real semantic static HTML inside <div id="root">...</div> so crawlers,
 *      link previewers, and AI search agents see full text before JS executes.
 * React replaces #root cleanly on client mount (createRoot).
 */
const SITE_URL = (process.env.SITE_URL || 'https://toolso.me').replace(/\/+$/, '');
const CONTACT_EMAIL = process.env.VITE_CONTACT_EMAIL || 'hello@gettools.tech';
const ROOT = process.cwd();
const toolTitles = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/config/toolTitles.json'), 'utf8'));
const extensions = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data/extensionManifestMeta.json'), 'utf8'));
const deskShares = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data/deskShares.json'), 'utf8'));
const DIST_DIR = path.join(ROOT, 'dist');
const BASE_HTML_PATH = path.join(DIST_DIR, 'index.html');
const LOCALES_DIR = path.join(ROOT, 'public', 'locales', 'en');
const TOOLS_DIR = path.join(ROOT, 'src', 'pages', 'tools');
const USE_CASES_FILE = path.join(ROOT, 'src', 'data', 'useCases.ts');
const LEGAL_PAGES_FILE = path.join(ROOT, 'src', 'data', 'legalPages.ts');
const TOOL_DOCS_FILE = path.join(ROOT, 'src', 'data', 'toolGuideContent.ts');
const BLOG_DIR = path.join(ROOT, 'src', 'content', 'blog');

if (!fs.existsSync(BASE_HTML_PATH)) {
  console.error('dist/index.html not found. Run vite build first.');
  process.exit(1);
}

const frameSource=fs.readFileSync('src/components/experience/Frames.tsx','utf8');
const frameModule={exports:{}};
vm.runInNewContext(transformSync(frameSource,{loader:'tsx',format:'cjs'}).code,{module:frameModule,require:createRequire(import.meta.url)});
const {PublicStart,MissingContent,Brand}=frameModule.exports;
const render=(component,props={})=>renderToStaticMarkup(React.createElement(component,props));
const critical=transformSync(fs.readFileSync('src/components/experience/experience.css','utf8'),{loader:'css',minify:true}).code;
const baseHtml = fs.readFileSync(BASE_HTML_PATH, 'utf8').replace('</head>','<style>'+critical+'</style></head>');

// Load EN locale JSONs
const locales = {};
for (const file of fs.readdirSync(LOCALES_DIR)) {
  if (!file.endsWith('.json')) continue;
  const ns = file.replace(/\.json$/, '');
  locales[ns] = JSON.parse(fs.readFileSync(path.join(LOCALES_DIR, file), 'utf8'));
}

function resolveKey(fullKey) {
  if (!fullKey || !fullKey.includes(':')) return '';
  const [ns, keyPath] = fullKey.split(':');
  let cur = locales[ns];
  for (const part of keyPath.split('.')) {
    if (!cur || typeof cur !== 'object') return '';
    cur = cur[part];
  }
  return typeof cur === 'string' ? cur : '';
}

function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function loadUseCases() {
  if (!fs.existsSync(USE_CASES_FILE)) return [];
  let src = fs.readFileSync(USE_CASES_FILE, 'utf8');
  // Strip TS React lazy imports and provide a stub lazy() so Prettier wrapping never breaks vm eval
  src = src
    .replace(/^import\s+[\s\S]*?from\s+['"][^'"]+['"];?\s*$/gm, '')
    .replace(/export\s+const\s+USE_CASES[^=]*=/, 'globalThis.__USE_CASES__ =')
    .replace(/export\s+/g, '');

  const { code } = transformSync(src, { loader: 'ts', target: 'es2020' });
  const ctx = { globalThis: {}, lazy: () => null };
  vm.createContext(ctx);
  vm.runInContext(code, ctx);
  return Array.isArray(ctx.globalThis.__USE_CASES__) ? ctx.globalThis.__USE_CASES__ : [];
}

function loadLegalPages() {
  if (!fs.existsSync(LEGAL_PAGES_FILE)) return [];
  let src = fs.readFileSync(LEGAL_PAGES_FILE, 'utf8');
  src = src.replace(/export\s+/g, '') + '\nglobalThis.__INFO_PAGES__ = INFO_PAGES;\n';
  const { code } = transformSync(src, { loader: 'ts', target: 'es2020' });
  const ctx = { globalThis: {} };
  vm.createContext(ctx);
  vm.runInContext(code, ctx);
  return Array.isArray(ctx.globalThis.__INFO_PAGES__) ? ctx.globalThis.__INFO_PAGES__ : [];
}

function loadToolDocsModule() {
  if (!fs.existsSync(TOOL_DOCS_FILE)) return null;
  let src = fs.readFileSync(TOOL_DOCS_FILE, 'utf8');
  src =
    src.replace(/export\s+/g, '') +
    '\nglobalThis.__TOOL_DOCS__ = { getToolDocumentation, getCategoryDocumentation };\n';
  const { code } = transformSync(src, { loader: 'ts', target: 'es2020' });
  const ctx = { globalThis: {} };
  vm.createContext(ctx);
  vm.runInContext(code, ctx);
  return ctx.globalThis.__TOOL_DOCS__ || null;
}

function unquote(val) {
  const t = String(val || '').trim();
  if ((t.startsWith('"') && t.endsWith('"')) || (t.startsWith("'") && t.endsWith("'"))) {
    try {
      return t.startsWith('"') ? JSON.parse(t) : t.slice(1, -1);
    } catch {
      return t.slice(1, -1);
    }
  }
  return t;
}

function loadBlogPosts() {
  if (!fs.existsSync(BLOG_DIR)) return [];
  const posts = [];
  for (const entry of fs.readdirSync(BLOG_DIR, { withFileTypes: true })) {
    if (!entry.isFile() || !entry.name.endsWith('.md')) continue;
    const raw = fs.readFileSync(path.join(BLOG_DIR, entry.name), 'utf8');
    const match = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
    if (!match) continue;
    const [, fmBlock, body] = match;
    const meta = {};
    for (const line of fmBlock.split(/\r?\n/)) {
      const colon = line.indexOf(':');
      if (colon === -1) continue;
      meta[line.slice(0, colon).trim()] = line.slice(colon + 1).trim();
    }
    const status = unquote(meta.status || 'published');
    if (status === 'draft') continue;
    const slug = unquote(meta.slug || entry.name.replace(/\.md$/, ''));
    let relatedTools = [];
    try {
      const parsed = JSON.parse(meta.relatedTools || '[]');
      if (Array.isArray(parsed)) relatedTools = parsed;
    } catch {}
    posts.push({
      title: unquote(meta.title || slug),
      cover: unquote(meta.cover || '') || '/images/journal/browser.jpg',
      coverAlt: unquote(meta.coverAlt || ''),
      slug,
      date: unquote(meta.date || ''),
      updated: unquote(meta.updated || meta.date || ''),
      description: unquote(meta.description || ''),
      category: unquote(meta.category || 'Dev Tips'),
      readMinutes: Number(meta.readMinutes) || 4,
      relatedTools,
      body: body.replace(/<!--[\s\S]*?-->/g, '').trim()
    });
  }
  return posts.sort((a, b) => (b.date || '').localeCompare(a.date || ''));
}

function wrapStaticShell(innerHtml, route) {
  if(route==='/404')return '<header class="gt-head"><a href="/">'+render(Brand)+'</a><a href="/guides">Guides</a></header><main>'+render(MissingContent)+'</main><footer class="gt-head"><a href="/">All tools</a><a href="/blog">Blog</a></footer>';
  return render(PublicStart,{path:route})+'<div class="gt-start-error" role="alert">'+render(Brand)+'<span>This page is taking longer than usual.</span><a class="gt-primary" href="">Try Again</a></div><main class="gt-static-seo">'+innerHtml+'</main>';
}

function injectHeadAndBody(route, metaTitle, metaDesc, jsonLdObj, bodyHtml) {
  const canonical = route === '/' ? `${SITE_URL}/` : `${SITE_URL}${route}`;
  let html = baseHtml.replace(
    '<meta property="og:type" content="website"',
    `<meta property="og:type" data-react-helmet="true" content="${route.startsWith('/blog/') ? 'article' : 'website'}"`
  );

  html = html.replace(/<title>[\s\S]*?<\/title>/i, `<title>${esc(metaTitle)}</title>`);
  html = html.replace(
    /<meta\s+name="description"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="description" content="${esc(metaDesc)}" />`
  );
  html = html.replace(
    /<meta\s+property="og:title"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:title" content="${esc(metaTitle)}" />`
  );
  html = html.replace(
    /<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:description" content="${esc(metaDesc)}" />`
  );

  // Cleanly replace any existing canonical/JSON-LD block in <head>
  html = html.replace(/<link\s+rel="canonical"\s+href="[^"]*"\s*\/?>\s*/gi, '');
  html = html.replace(
    /<script type="application\/ld\+json">[\s\S]*?<\/script>/i,
    `<link rel="canonical" href="${canonical}" />\n  <script type="application/ld+json">${JSON.stringify(jsonLdObj)}</script>`
  );

  if(['/extensions/to-do','/extensions/timer','/extensions/desk'].includes(route)){
    const font=fs.readdirSync(path.join(DIST_DIR,'assets')).find(name=>/^dm-sans-.*\.woff2$/.test(name));
    if(font) html=html.replace('</head>','<link rel="preload" as="font" type="font/woff2" href="/assets/'+font+'" crossorigin></head>');
  }
  // Inject real semantic HTML inside <div id="root">...</div>
  html = html.replace(
    /<div id="root"><\/div>/i,
    `<div id="root">${wrapStaticShell(bodyHtml,route)}</div>`
  );

  // Let react-helmet replace prerendered tags on mount and client navigation.
  return html.replace(/<(meta (?:name="description"|property="og:(?:title|description)")|link rel="canonical"|script type="application\/ld\+json")/g,
    '<$1 data-react-helmet="true"');
}

function writeRouteFile(route, html) {
  if (route === '/') {
    fs.writeFileSync(BASE_HTML_PATH, html, 'utf8');
    return;
  }
  const outDir = path.join(DIST_DIR, route.replace(/^\/+/, ''));
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, 'index.html'), html, 'utf8');
}

function walkMetaFiles(dir, files = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walkMetaFiles(full, files);
    else if (/^meta\.tsx?$/.test(entry.name)) files.push(full);
  }
  return files;
}

const catEntries = locales.translation?.categories || {};
const useCases = loadUseCases();
const legalPages = loadLegalPages();
const toolDocs = loadToolDocsModule();
const blogPosts = loadBlogPosts();
const toolsList = [];
const toolsByCat = new Map();

for (const file of walkMetaFiles(TOOLS_DIR)) {
  const src = fs.readFileSync(file, 'utf8');
  const cat = src.match(/defineTool\(\s*['"]([^'"]+)['"]/)?.[1]?.trim();
  const rawPath = src.match(/\bpath\s*:\s*['"]([^'"]+)['"]/)?.[1]?.trim();
  const slug = rawPath?.replace(/^\/+|\/+$/g, '');
  if (!cat || !slug) continue;

  if (slug === 'generic-calc') {
    const calcDataDir = path.join(path.dirname(file), 'data');
    if (fs.existsSync(calcDataDir)) {
      for (const entry of fs.readdirSync(calcDataDir)) {
        if (!entry.endsWith('.ts') || entry === 'index.ts' || entry === 'types.ts') continue;
        const cSrc = fs.readFileSync(path.join(calcDataDir, entry), 'utf8');
        const cSlug = cSrc.match(/\bpath\s*:\s*['"]([^'"]+)['"]/)?.[1]?.trim()?.replace(/^\/+|\/+$/g, '');
        if (!cSlug) continue;
        const cNameKey = cSrc.match(/\bname\s*:\s*['"]([^'"]+)['"]/)?.[1];
        const cDescKey = cSrc.match(/\bdescription\s*:\s*['"]([^'"]+)['"]/)?.[1];
        const cShortKey = cSrc.match(/\bshortDescription\s*:\s*['"]([^'"]+)['"]/)?.[1];
        const cName = resolveKey(cNameKey) || cSlug;
        const cShort = resolveKey(cShortKey) || '';
        const cDesc =
          resolveKey(cDescKey) ||
          cShort ||
          `Free browser calculator for ${cName} on Toolso.me.`;
        const fullSlug = `generic-calc/${cSlug}`;
        const item = {
          cat,
          slug: fullSlug,
          route: `/${cat}/${fullSlug}`,
          name: cName,
          desc: cDesc,
          short: cShort
        };
        toolsList.push(item);
        if (!toolsByCat.has(cat)) toolsByCat.set(cat, []);
        toolsByCat.get(cat).push(item);
      }
    }
    continue;
  }

  const nameKey = src.match(/\bname\s*:\s*['"]([^'"]+)['"]/)?.[1];
  const descKey = src.match(/\bdescription\s*:\s*['"]([^'"]+)['"]/)?.[1];
  const shortKey = src.match(/\bshortDescription\s*:\s*['"]([^'"]+)['"]/)?.[1];

  const toolName = resolveKey(nameKey) || slug;
  const toolShort = resolveKey(shortKey) || '';
  const toolDesc =
    resolveKey(descKey) ||
    toolShort ||
    `Free browser utility for ${toolName} on Toolso.me. Files stay on your device.`;

  const item = { cat, slug, route: rawPath.startsWith('/') ? `/${slug}` : `/${cat}/${slug}`, name: toolName, desc: toolDesc, short: toolShort };
  toolsList.push(item);
  if (!toolsByCat.has(cat)) toolsByCat.set(cat, []);
  toolsByCat.get(cat).push(item);
}

let count = 0;

// 1. Homepage (/) with full crawlable directory of categories, guides, and tools
const PUBLISHER = {
  '@type': 'Organization',
  '@id': `${SITE_URL}/#organization`,
  name: 'Toolso.me',
  alternateName: ['Toolsome', 'GetTools'],
  url: `${SITE_URL}/`,
  logo: `${SITE_URL}/web-app-manifest-maskable-512.png`
};

const homeJsonLd = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'WebSite',
      alternateName: ['Toolsome', 'GetTools'],
      '@id': `${SITE_URL}/#website`,
      url: `${SITE_URL}/`,
      name: 'Toolso.me',
      description:
        'Toolsome brings free image, PDF, audio, video and developer tools together at Toolso.me. Work directly in your browser without signing up.',
      inLanguage: 'en',
      publisher: { '@id': `${SITE_URL}/#organization` }
      },
      PUBLISHER,
    {
      '@type': 'WebApplication',
      publisher: PUBLISHER,
      '@id': `${SITE_URL}/#webapp`,
      name: 'Toolso.me',
      url: `${SITE_URL}/`,
      applicationCategory: 'UtilitiesApplication',
      operatingSystem: 'Any',
      browserRequirements: 'Requires a modern browser with JavaScript enabled.',
      isAccessibleForFree: true,
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
      description: `Toolsome brings free image, PDF, audio, video and developer tools together at Toolso.me. Work directly in your browser without signing up.`
    }
  ]
};

const homeBody = [
  `<header><h1>All Tools</h1><p>Toolsome offers ${toolsList.length} free browser utilities, Online Clipboard and ${Object.keys(extensions).length} lightweight browser extensions.</p></header>
  <nav aria-label="More utilities"><a href="/voice">Voice</a> · <a href="/tables">Tables</a> · <a href="/online-clipboard">Online Clipboard</a> · <a href="/online-whiteboard">Board</a> · <a href="/desk">Desk</a> · <a href="/extensions">Browser extensions</a> · <a href="/blog">Blog</a></nav>`,
  `<section><h2>Guides &amp; Use Cases</h2><ul>${useCases
    .map((g) => `<li><a href="/use-cases/${esc(g.slug)}">${esc(g.title)}</a></li>`)
    .join('')}</ul><p><a href="/guides">View all ${useCases.length} guides</a></p></section>`,
  blogPosts.length
    ? `<section><h2>Blog</h2><ul>${blogPosts
        .map((b) => `<li><a href="/blog/${esc(b.slug)}">${esc(b.title)}</a></li>`)
        .join('')}</ul><p><a href="/blog">View all ${blogPosts.length} blog posts</a></p></section>`
    : '',
  ...Array.from(toolsByCat.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([cat, items]) => {
      const catTitle = catEntries[cat]?.title || `${cat} Tools`;
      return `<section><h2><a href="/categories/${esc(cat)}">${esc(catTitle)}</a></h2><ul>${items
        .map(
          (t) =>
            `<li><a href="${esc(t.route)}">${esc(t.name)}</a>${t.short ? `: ${esc(t.short)}` : ''}</li>`
        )
        .join('')}</ul></section>`;
    }),
  '<section><h2>About Toolsome</h2><p>Toolsome is the collection of free browser tools at Toolso.me. Resize photos, merge PDFs and format code on your device without creating an account.</p></section>',
  `<footer><nav aria-label="Site information"><a href="/about">About</a> · <a href="/privacy">Privacy Policy</a> · <a href="/terms">Terms of Service</a> · <a href="/contact">Contact</a></nav></footer>`
].join('\n');

writeRouteFile(
  '/',
  injectHeadAndBody(
    '/',
    'Toolsome (Toolso.me) – Free Online Tools for Images, PDF & More',
    'Toolsome brings free image, PDF, audio, video and developer tools together at Toolso.me. Work directly in your browser without signing up.',
    homeJsonLd,
    homeBody
  )
);
count += 1;

count++;
// 2. /online-clipboard page
const clipUrl = `${SITE_URL}/online-clipboard`;
const clipDesc =
  'Copy and paste text, screenshots, images, and small files between phone, laptop, PC, or VM using a 6-digit PIN or QR code. No login, auto-expires, optional AES-GCM encryption.';
const clipFaqs = [
  ['How long do items stay on Online Clipboard?', 'Every clip automatically deletes itself when your chosen expiry timer ends (15 minutes, 1 hour, or 24 hours). Turning on Delete after reading removes the item immediately once the receiving device fetches it.'],
  ['Can I protect sensitive text or files?', 'Yes. Enabling Encrypt (QR / Link only) encrypts your text and files inside your browser with 256 bit AES GCM before uploading. The decryption key stays only inside your share link #fragment and QR code, so the server never sees your plaintext content.'],
  ['What file types and sizes can I transfer?', 'You can send plain text, pasted screenshots (Ctrl+V), images, and up to 3 small files (up to 5 MB each) with no account login required.']
];
const clipJsonLd = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'WebApplication',
      publisher: PUBLISHER,
      name: 'Toolso.me Online Clipboard',
      url: clipUrl,
      applicationCategory: 'UtilitiesApplication',
      operatingSystem: 'Any',
      isAccessibleForFree: true,
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
      description: clipDesc
    },
    {
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'All Tools', item: `${SITE_URL}/` },
        { '@type': 'ListItem', position: 2, name: 'Online Clipboard', item: clipUrl }
      ]
    },
    {
      '@type': 'FAQPage',
      mainEntity: clipFaqs.map(([q, a]) => ({
        '@type': 'Question',
        name: q,
        acceptedAnswer: { '@type': 'Answer', text: a }
      }))
    }
  ]
};
const clipBody = [
  `<nav aria-label="Breadcrumb"><a href="/">All Tools</a> / Online Clipboard</nav>`,
  `<h1>Online Clipboard</h1>`,
  `<p>${esc(clipDesc)}</p>`,
  `<section><h2>How It Works</h2><ol><li>Paste text, press Ctrl+V for a screenshot, or attach up to 3 small files (5 MB each).</li><li>Pick your expiry window (15 min, 1 hour, or 24 hours) and optional AES GCM encryption or Delete after reading.</li><li>Retrieve on any phone, laptop, PC, or virtual machine using the 6 digit PIN or QR code.</li></ol></section>`,
  `<section><h2>Technical Details</h2><p>Online Clipboard runs on Cloudflare Workers backed by short lived SQLite Durable Objects. Items are automatically purged on expiration, after a single read when burn mode is active, or immediately when you click Delete Now.</p></section>`,
  `<section><h2>Privacy and Security</h2><p>For ordinary links and notes, the 6 digit PIN makes cross device handoffs effortless. For sensitive text or screenshots, enable client side AES GCM encryption so your browser encrypts data locally and keeps the decryption key only inside the URL fragment and QR code.</p><p>Read our <a href="/blog/how-six-digit-pin-and-encrypted-clipboard-sharing-works">engineering deep dive</a> or our <a href="/privacy">Privacy Policy</a>.</p></section>`,
  `<section><h2>Frequently Asked Questions</h2>${clipFaqs.map(([q, a]) => `<article><h3>${esc(q)}</h3><p>${esc(a)}</p></article>`).join('')}</section>`
].join('\n');
writeRouteFile(
  '/online-clipboard',
  injectHeadAndBody(
    '/online-clipboard',
    'Online Clipboard: Send Text, Images & Files | Toolso.me',
    clipDesc,
    clipJsonLd,
    clipBody
  )
);
count += 1;

const products=JSON.parse(fs.readFileSync(path.join(ROOT,'src/pages/desk/products.json'),'utf8'));
for(const [slug,p] of Object.entries(products)){
 const route='/'+slug,url=SITE_URL+route,image=SITE_URL+'/images/desk/'+slug+'.png';
 const html=injectHeadAndBody(route,p.title,p.description,{
 '@context':'https://schema.org','@graph':[{'@type':'WebApplication',name:'Toolso.me '+p.name,url,image,description:p.description,operatingSystem:'Any',applicationCategory:'ProductivityApplication'}]
 },'<main><h1>'+esc(p.heading)+'</h1><p>'+esc(p.description)+'</p><a href="'+(slug==='desk'?'/desk/app#today':'/board')+'">Open '+p.name+'</a>'+p.faq.map(([q,a])=>'<h2>'+esc(q)+'</h2><p>'+esc(a)+'</p>').join('')+'<a href="'+(slug==='desk'?'/online-whiteboard':'/desk')+'">'+(slug==='desk'?'Board':'Desk')+'</a></main>');
 writeRouteFile(route,html.replace('</head>','<meta data-react-helmet="true" property="og:url" content="'+url+'"><meta data-react-helmet="true" property="og:image" content="'+image+'"><meta data-react-helmet="true" name="twitter:image" content="'+image+'"><meta data-react-helmet="true" name="twitter:card" content="summary_large_image"></head>'));
 count++;
}
const tablesDescription = 'Clean messy CSV and TSV files, save repeatable recipes, compare rows by key and export changes to Excel. Process tables in your browser without an account.';
const tablesPage = injectHeadAndBody('/tables', 'Tables – Clean and compare CSV files | Toolso.me', tablesDescription, {
  '@context': 'https://schema.org',
  '@graph': [{ '@type': 'WebApplication', name: 'Toolso.me Tables', url: SITE_URL + '/tables', publisher: PUBLISHER, description: tablesDescription, operatingSystem:'Any', applicationCategory:'BusinessApplication' }]
}, '<main><h1>Tables</h1><p>'+tablesDescription+'</p><h2>Clean and compare two tables</h2><p>Import a CSV, TSV, Excel worksheet or English table screenshot. Review data quality, trim spaces, combine columns and remove duplicates. Move steps to change their order. Select key columns to review conflicting rows before export. Save a recipe to repeat the steps in your browser. Match two files by a unique ID to find new, removed and changed records, even if the rows moved.</p><h2>Export the result</h2><p>Download an Excel workbook with a changes sheet or export CSV, TSV or JSON. Try the two-week supplier example without uploading a file.</p><a href="/string/table-text-converter">Convert table formats</a></main>');
writeRouteFile('/tables', tablesPage.replace(/<script[^>]*src="https:\/\/pagead2\.googlesyndication\.com[^>]*><\/script>/g,''));
count += 1;

// 2a. /extensions hub page
const extensionPages = JSON.parse(fs.readFileSync(path.join(ROOT,'src/data/extensionPages.json'),'utf8'));
const extUrl = `${SITE_URL}/extensions`;
const extDesc =
  'Download '+Object.keys(extensions).length+' browser extensions for Chrome, Edge, Brave and Arc, including Sticky Notes, Online Clipboard and Tables.';
const extList = [
  ['Toolso.me To-Do',extensions['to-do'].version,extensions['to-do'].downloadUrl,'Organize tasks and subtasks with a timer and optional Desk sync.'],
  ['Toolso.me Timer',extensions.timer.version,extensions.timer.downloadUrl,'Focus sessions, countdowns and stopwatch laps with optional alerts.'],
  ['Toolso.me Sticky Notes',extensions['sticky-notes'].version,extensions['sticky-notes'].downloadUrl,'Pin reminders to web pages with optional cross-device sync in Desk.'],
  ['Toolso.me Relay · Online Clipboard', extensions['online-clipboard'].version, extensions['online-clipboard'].downloadUrl, 'Pair your phone once to send screenshots, files and links from any tab, or share once with a six-digit PIN.'],
  ['Toolso.me Tables', '1.0.0', '/downloads/toolsome-tables-extension.zip', 'Open rendered HTML tables in the local cleanup and comparison workspace.'],
  ['Toolso.me SmartTab', '1.1.0', '/downloads/toolsome-smarttab-extension.zip', 'Strip URL trackers, generate offline QR codes, share open tabs via TabShelf PIN, and export Markdown/CSV.'],
  ['Toolso.me QuickSnap', '1.0.0', '/downloads/toolsome-quicksnap-extension.zip', 'Capture visible tab with Black Redact, Pixel Blur, Crop, and Send to Phone.'],
  ['Toolso.me QuickResize', '1.0.0', '/downloads/toolsome-quickresize-extension.zip', 'Compress photos under 50 KB / 100 KB, resize passport dimensions, and convert WebP to JPG/PNG.'],
  ['Toolso.me PlainPaste', '1.0.0', '/downloads/toolsome-plainpaste-extension.zip', 'Fix broken PDF line-breaks, strip HTML/Markdown, straighten quotes, and convert case offline.'],
  ['Toolso.me CleanRead', '1.0.0', '/downloads/toolsome-cleanread-extension.zip', 'Distraction-free reading view with Light/Sepia/Dark themes, Markdown export, and Print PDF.'],
  ['Toolso.me QuickCite', '1.0.0', '/downloads/toolsome-quickcite-extension.zip', 'One-click APA 7, MLA 9, IEEE, Chicago, and BibTeX citations from active tab metadata.'],
  ['Toolso.me SecretScrub', '1.0.0', '/downloads/toolsome-secretscrub-extension.zip', 'Zero-network secret & PII redactor for API keys, JWTs, .env values, emails, and IPs.'],
  ['Toolso.me DevLens', '1.0.0', '/downloads/toolsome-devlens-extension.zip', 'Zero-network popup for JSON, JWT expiry, Base64, Unix timestamps, and EyeDropper colors.'],
  ['Toolso.me PageLens', '1.0.0', '/downloads/toolsome-pagelens-extension.zip', 'SEO, meta tags, canonical, robots, JSON-LD schema, alt-text, and storage inspector.'],
  ['Toolso.me MockGen', '1.0.0', '/downloads/toolsome-mockgen-extension.zip', 'Offline passwords, passphrases, bulk UUIDv4, dummy Users JSON/CSV, and Lorem Ipsum.']
];
const extFaqs = [
  ['Are Toolso.me extensions safe to install manually?', 'Download only from Toolso.me and review permissions before installing. Sticky Notes requests optional site access for automatic display and optional Toolso.me access for sync.'],
  ['Why manual .zip install instead of the Chrome Web Store?', 'We are keeping everything free and iterating rapidly during beta before paying for store publishing. Unpacked installation takes under a minute in Chrome, Edge, Brave, Opera, Vivaldi, or Arc.'],
  ['Will these extensions stay free after beta?', 'Core local extensions and standard Online Clipboard limits remain free. Optional cloud upgrades such as larger file caps, longer expiry, or saved history may be added later based on real user feedback.']
];
const extJsonLd = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'CollectionPage',
      name: 'Toolso.me Browser Extensions',
      url: extUrl,
      description: extDesc
    },
    {
      '@type': 'ItemList',
      name: 'Toolso.me Manifest V3 Browser Extensions',
      numberOfItems: extList.length,
      itemListElement: extList.map(([name, ver, href, desc], idx) => ({
        '@type': 'ListItem',
        position: idx + 1,
        item: {
          '@type': 'SoftwareApplication',
          name,
          softwareVersion: ver,
          applicationCategory: 'BrowserApplication',
          operatingSystem: 'Chrome, Edge, Brave, Opera, Vivaldi, Arc',
          url: `${SITE_URL}${href}`,
          description: desc,
          isAccessibleForFree: true,
          offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' }
        }
      }))
    },
    {
      '@type': 'FAQPage',
      mainEntity: extFaqs.map(([q, a]) => ({
        '@type': 'Question',
        name: q,
        acceptedAnswer: { '@type': 'Answer', text: a }
      }))
    },
    {
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'All Tools', item: `${SITE_URL}/` },
        { '@type': 'ListItem', position: 2, name: 'Extensions', item: extUrl }
      ]
    }
  ]
};
const extBody = [
  `<nav aria-label="Breadcrumb"><a href="/">All Tools</a> / Extensions</nav>`,
  `<h1>Browser Extensions (Free During Beta)</h1>`,
  '<nav aria-label="Featured extensions"><a href="/extensions/sticky-notes">Explore Sticky Notes</a> · <a href="/extensions/to-do">To-Do</a> · <a href="/extensions/online-clipboard">Online Clipboard</a> · <a href="/extensions/tables">Tables</a> · <a href="/extensions/desk">Desk</a></nav>',
  `<p>Explore browser extensions by Toolsome. ${esc(extDesc)}</p>`,
  `<section><h2>Available Extensions (${extList.length})</h2><ul>`,
  ...Object.values(extensions).map(({slug,version}) => {
    const info = extList.find(([, , href])=>href===extensions[slug].downloadUrl);
    return `<li><a href="/extensions/${slug}">${esc(info[0])} v${version}</a> · ${esc(info[3])}</li>`;
  }),
  `</ul></section>`,
  `<section><h2>Manual Install (1 Minute, Free)</h2><ol><li>Extract the downloaded ZIP file.</li><li>Open chrome://extensions, edge://extensions, or brave://extensions.</li><li>Enable Developer mode.</li><li>Click Load unpacked and select the extracted folder.</li></ol></section>`,
  `<section><h2>Frequently Asked Questions</h2>${extFaqs.map(([q, a]) => `<article><h3>${esc(q)}</h3><p>${esc(a)}</p></article>`).join('')}</section>`
].join('\n');
writeRouteFile(
  '/extensions',
  injectHeadAndBody(
    '/extensions',
    extList.length+' Free Browser Extensions (Manifest V3 ZIPs) | Toolso.me',
    extDesc,
    extJsonLd,
    extBody
  )
);
count += 1;

for (const [route, title, description, body] of [
  ['/extensions/desk', 'Desk browser extensions | Toolso.me', 'Manage sticky notes and tasks, sync across devices with a passkey and explore Desk extensions.',
   '<h1>Desk</h1><a href="/extensions/sticky-notes">Get Sticky Notes</a> · <a href="/extensions/to-do">Get To-Do</a> · <a href="/extensions/timer">Get Timer</a>'],
  ['/extensions/timer','Timer browser extension | Toolso.me Desk','Start a Pomodoro, countdown or stopwatch from your toolbar. Work offline or sync with Desk.',
   '<h1>Timer</h1><p>Time a session in <a href="/desk/app#timer">Desk</a>.</p><a href="/downloads/toolsome-timer-extension.zip">Download Timer ZIP</a>'],
  ['/extensions/to-do','To-Do browser extension | Toolso.me Desk','Manage tasks and subtasks, start a focus timer and optionally sync across devices with Toolso.me Desk.',
  '<h1>To-Do</h1><p>Organize tasks and subtasks and start a focus timer in <a href="/desk/app#tasks">Desk</a>.</p><a href="/downloads/toolsome-to-do-extension.zip">Download To-Do ZIP</a>'],
  ['/extensions/sticky-notes', 'Sticky Notes browser extension | Toolso.me Desk', 'Pin sticky notes to web pages. Download the extension, write offline and optionally sync selected notes with Toolso.me Desk.',
   '<h1>Sticky Notes</h1><p>Keep notes local or sync selected notes with <a href="/extensions/desk">Toolso.me Desk</a>.</p><a href="/downloads/toolsome-sticky-notes-extension.zip">Download Sticky Notes ZIP</a>']
]) {
  const slug = route.split('/').pop();
  const card = deskShares[slug];
  const summary = card?.description || description;
  const image = '/images/extensions/share/' + slug + '.png';
  let page = injectHeadAndBody(route, title, summary, {
    '@context': 'https://schema.org',
    '@graph': [{ '@type': 'WebPage', name: title, description: summary, url: SITE_URL + route, ...(card && {image:SITE_URL + image}) }]
  }, '<a href="/extensions">Browser Extensions</a>' + body + '<p>' + esc(summary) + '</p>');
  if (card) {
    if (!fs.existsSync(path.join(ROOT,'dist',image))) throw Error('Missing share preview '+image);
    const shareTitle = 'Toolso.me ' + card.name;
    const tags = {
      'og:url': SITE_URL + route, 'og:image': SITE_URL + image, 'og:image:alt': card.alt,
      'og:image:width': '1200', 'og:image:height': '630', 'og:image:type':'image/png',
      'twitter:card': 'summary_large_image', 'twitter:title': shareTitle,
      'twitter:description': summary, 'twitter:image': SITE_URL + image, 'twitter:image:alt': card.alt
    };
    page = page.replace('</head>', Object.entries(tags).map(([key, value]) =>
        '<meta data-react-helmet="true" ' + (key.startsWith('og:')?'property':'name') +
        '="' + key + '" content="' + esc(value) + '" />').join('\n') + '</head>');
  }
  writeRouteFile(route,page);
  count += 1;
}

for(const [slug,page] of Object.entries(extensionPages)){
 const route='/extensions/'+slug;
 const {downloadUrl,version}=extensions[slug];
 const name=extList.find(([, , href])=>href===downloadUrl)[0];
 const image=SITE_URL+(slug==='online-clipboard'?'/images/extensions/share/online-clipboard.png':slug==='tables'?'/images/journal/tables.jpg':'/images/extensions/'+slug+'.jpg');
 const title=page.title+' | Toolso.me';
 const body=`<nav aria-label="Breadcrumb"><a href="/">All Tools</a> / <a href="/extensions">Extensions</a></nav>
 <h1>${esc(page.heading)}</h1><p>${esc(page.description)}</p>
 <a href="${downloadUrl}">Download ${esc(name)} v${version} ZIP</a>
 <h2>Install on desktop</h2><p>Extract the ZIP. Open Manage extensions, enable Developer mode and choose Load unpacked. Select the folder containing manifest.json.</p>
 ${slug==='online-clipboard'?'<a href="/relay/app">Open Relay</a> · <a href="/online-clipboard">Open web clipboard</a>':''}`;
 const html=injectHeadAndBody(route,title,page.description,{
  '@context':'https://schema.org','@graph':[{'@type':'SoftwareApplication',name,url:SITE_URL+route,
  applicationCategory:'BrowserApplication',operatingSystem:'Windows, macOS, Linux',
  description:page.description,softwareVersion:version,downloadUrl:SITE_URL+downloadUrl,
  image,offers:{'@type':'Offer',price:'0',priceCurrency:'USD'}},{'@type':'BreadcrumbList',itemListElement:[['All Tools','/'],['Browser extensions','/extensions'],[name,route]].map(([name,path],i)=>({'@type':'ListItem',position:i+1,name,item:SITE_URL+path}))}]
 },body);
 writeRouteFile(route,html.replace('</head>',`<meta property="og:url" content="${SITE_URL+route}" /><meta property="og:image" content="${image}" /><meta name="twitter:card" content="summary_large_image" /></head>`));
 count++;
}

// 2b. /guides hub page
const guidesJsonLd = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'CollectionPage',
      name: 'Toolso.me Guides',
      url: `${SITE_URL}/guides`,
      description:
        'Practical how-to guides for compressing photos, resizing passport images, merging PDFs privately, running OCR, trimming video, and formatting JSON in your browser.'
    },
    {
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'All Tools', item: `${SITE_URL}/` },
        { '@type': 'ListItem', position: 2, name: 'Guides', item: `${SITE_URL}/guides` }
      ]
    }
  ]
};

const guidesBody = [
  `<nav aria-label="Breadcrumb"><a href="/">All Tools</a> / Guides</nav>`,
  `<h1>Guides &amp; Use Cases</h1>`,
  `<p>${useCases.length} guides by Toolsome with working examples, reference tables and answers to common questions.</p>`,
  `<ul>${useCases
    .map(
      (g) =>
        `<li><a href="/use-cases/${esc(g.slug)}"><strong>${esc(g.title)}</strong></a><p>${esc(g.metaDescription)}</p></li>`
    )
    .join('')}</ul>`
].join('\n');

writeRouteFile(
  '/guides',
  injectHeadAndBody(
    '/guides',
    'Guides & Use Cases | Toolso.me',
    'Practical how-to guides for compressing photos, resizing passport images, merging PDFs privately, running OCR, trimming video, and formatting JSON in your browser.',
    guidesJsonLd,
    guidesBody
  )
);
count += 1;

// 3. Individual tool pages (full documentation, technical details, privacy, FAQs, and JSON-LD)
for (const tool of toolsList) {
  const catTitle = catEntries[tool.cat]?.title || `${tool.cat} Tools`;
  const canonical = `${SITE_URL}${tool.route}`;
  const related = (toolsByCat.get(tool.cat) || [])
    .filter((t) => t.route !== tool.route)
    .slice(0, 4);

  const doc = toolDocs
    ? toolDocs.getToolDocumentation({
        category: tool.cat,
        slug: tool.slug,
        title: tool.name,
        description: tool.desc
      })
    : null;

  const graph = [
    {
      '@type': 'WebApplication',
      publisher: PUBLISHER,
      '@id': `${canonical}#app`,
      name: tool.name,
      url: canonical,
      applicationCategory: 'UtilitiesApplication',
      operatingSystem: 'Any',
      isAccessibleForFree: true,
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
      description: tool.desc
    },
    {
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'All Tools', item: `${SITE_URL}/` },
        { '@type': 'ListItem', position: 2, name: catTitle, item: `${SITE_URL}/categories/${tool.cat}` },
        { '@type': 'ListItem', position: 3, name: tool.name, item: canonical }
      ]
    }
  ];

  if (doc) {
    graph.push({
      '@type': 'HowTo',
      name: `How to use ${tool.name}`,
      description: tool.desc,
      step: doc.steps.map((text, idx) => ({
        '@type': 'HowToStep',
        position: idx + 1,
        text
      }))
    });
    graph.push({
      '@type': 'FAQPage',
      mainEntity: doc.faqs.map((f) => ({
        '@type': 'Question',
        name: f.question,
        acceptedAnswer: { '@type': 'Answer', text: f.answer }
      }))
    });
  }

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': graph
  };

  const bodyHtml = [
    `<nav aria-label="Breadcrumb"><a href="/">All Tools</a> / <a href="/categories/${esc(tool.cat)}">${esc(catTitle)}</a> / ${esc(tool.name)}</nav>`,
    `<h1>${esc(tool.name)}</h1>`,
    `<p>${esc(tool.desc)}</p>`,
    doc?.relatedGuide
      ? `<p><a href="${esc(doc.relatedGuide.href)}">Read step by step guide: ${esc(doc.relatedGuide.title)}</a></p>`
      : '',
    doc
      ? [
          `<section><h2>${esc(doc.aboutHeading)}</h2>${doc.aboutParagraphs
            .map((p) => `<p>${esc(p)}</p>`)
            .join('')}${
            doc.useCases?.length
              ? `<h3>Common use cases</h3><ul>${doc.useCases.map((u) => `<li>${esc(u)}</li>`).join('')}</ul>`
              : ''
          }</section>`,
          `<section><h2>How to use</h2><ol>${doc.steps.map((s) => `<li>${esc(s)}</li>`).join('')}</ol>${
            doc.tips?.length
              ? `<h3>Practical tips</h3><ul>${doc.tips.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>`
              : ''
          }</section>`,
          `<section><h2>Technical details</h2><p><strong>Engine:</strong> ${esc(doc.engineLabel)}</p><p>${esc(doc.technicalDetails)}</p><p>${esc(doc.limitsNote)}</p></section>`,
          `<section><h2>Privacy and local security</h2><p>${esc(doc.privacyNote)}</p><p>Read our <a href="/privacy">Privacy Policy</a> or learn more on the <a href="/about">About page</a>.</p></section>`,
          `<section><h2>Frequently asked questions</h2>${doc.faqs
            .map((f) => `<article><h3>${esc(f.question)}</h3><p>${esc(f.answer)}</p></article>`)
            .join('')}</section>`
        ].join('\n')
      : '',
    related.length
      ? `<section><h2>Related Tools</h2><ul>${related
          .map((r) => `<li><a href="${esc(r.route)}">${esc(r.name)}</a></li>`)
          .join('')}</ul></section>`
      : ''
  ].join('\n');

  writeRouteFile(
    tool.route,
    injectHeadAndBody(tool.route, `${toolTitles[tool.route] || tool.name} | Toolso.me`, tool.desc, jsonLd, bodyHtml)
  );
  count += 1;
}

// 4. Category overview pages (with engine, privacy, and FAQs)
for (const [cat, items] of toolsByCat.entries()) {
  const title = catEntries[cat]?.title || `${cat} Tools`;
  const desc =
    catEntries[cat]?.description || `Free browser utilities in ${title.toLowerCase()} on Toolso.me.`;
  const route = `/categories/${cat}`;
  const canonical = `${SITE_URL}${route}`;
  const catDoc = toolDocs ? toolDocs.getCategoryDocumentation(cat) : null;

  const graph = [
    { '@type': 'CollectionPage', name: title, url: canonical, description: desc },
    {
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'All Tools', item: `${SITE_URL}/` },
        { '@type': 'ListItem', position: 2, name: title, item: canonical }
      ]
    }
  ];

  if (catDoc?.faqs?.length) {
    graph.push({
      '@type': 'FAQPage',
      mainEntity: catDoc.faqs.map((f) => ({
        '@type': 'Question',
        name: f.question,
        acceptedAnswer: { '@type': 'Answer', text: f.answer }
      }))
    });
  }

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': graph
  };

  const bodyHtml = [
    `<nav aria-label="Breadcrumb"><a href="/">All Tools</a> / ${esc(title)}</nav>`,
    `<h1>${esc(title)}</h1>`,
    `<p>${esc(desc)}</p>`,
    `<ul>${items
      .map(
        (t) =>
          `<li><a href="${esc(t.route)}">${esc(t.name)}</a>${t.short ? `: ${esc(t.short)}` : ''}</li>`
      )
      .join('')}</ul>`,
    catDoc
      ? [
          `<section><h2>About ${esc(title)}</h2><p>${esc(catDoc.overview)}</p><h3>How these tools run</h3><p>${esc(catDoc.engineDetails)}</p></section>`,
          `<section><h2>Privacy and device notes</h2><p>${esc(catDoc.privacyNote)}</p><p>${esc(catDoc.limitsNote)}</p></section>`,
          `<section><h2>Frequently asked questions</h2>${catDoc.faqs
            .map((f) => `<article><h3>${esc(f.question)}</h3><p>${esc(f.answer)}</p></article>`)
            .join('')}</section>`
        ].join('\n')
      : ''
  ].join('\n');

  writeRouteFile(route, injectHeadAndBody(route, `${title} | Toolso.me`, desc, jsonLd, bodyHtml));
  count += 1;
}

// 5. All 19 use-case guide pages (full unique steps, table, tips, FAQs, and links!)
for (const g of useCases) {
  const route = `/use-cases/${g.slug}`;
  const canonical = `${SITE_URL}${route}`;
  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebPage',
        name: g.title,
        url: canonical,
        description: g.metaDescription
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'All Tools', item: `${SITE_URL}/` },
          { '@type': 'ListItem', position: 2, name: 'Guides', item: `${SITE_URL}/guides` },
          { '@type': 'ListItem', position: 3, name: g.title, item: canonical }
        ]
      },
      {
        '@type': 'FAQPage',
        mainEntity: (g.faqs || []).map((faq) => ({
          '@type': 'Question',
          name: faq.question,
          acceptedAnswer: { '@type': 'Answer', text: faq.answer }
        }))
      }
    ]
  };

  const tableHtml =
    g.tableHeaders && g.tableRows
      ? `<section><h2>${esc(g.tableHeading)}</h2><table><thead><tr>${g.tableHeaders
          .map((h) => `<th>${esc(h)}</th>`)
          .join('')}</tr></thead><tbody>${g.tableRows
          .map((r) => `<tr>${r.cells.map((c) => `<td>${esc(c)}</td>`).join('')}</tr>`)
          .join('')}</tbody></table></section>`
      : '';

  const faqHtml = g.faqs?.length
    ? `<section><h2>Frequently Asked Questions</h2>${g.faqs
        .map((f) => `<article><h3>${esc(f.question)}</h3><p>${esc(f.answer)}</p></article>`)
        .join('')}</section>`
    : '';

  const bodyHtml = [
    `<nav aria-label="Breadcrumb"><a href="/">All Tools</a> / <a href="/guides">Guides</a> / ${esc(g.title)}</nav>`,
    `<h1>${esc(g.title)}</h1>`,
    `<p>${esc(g.intro)}</p>`,
    `<p><a href="${esc(g.toolPath)}">Open ${esc(g.toolTitle)}</a></p>`,
    g.steps?.length
      ? `<section><h2>How to Use This Tool</h2><ol>${g.steps
          .map((s) => `<li>${esc(s)}</li>`)
          .join('')}</ol></section>`
      : '',
    g.tips?.length
      ? `<section><h3>Practical Tips</h3><ul>${g.tips
          .map((t) => `<li>${esc(t)}</li>`)
          .join('')}</ul></section>`
      : '',
    tableHtml,
    faqHtml,
    g.relatedLinks?.length
      ? `<section><h2>Related Tools</h2><ul>${g.relatedLinks
          .map((l) => `<li><a href="${esc(l.path)}">${esc(l.label)}</a></li>`)
          .join('')}</ul></section>`
      : ''
  ].join('\n');

  writeRouteFile(
    route,
    injectHeadAndBody(route, g.metaTitle, g.metaDescription, jsonLd, bodyHtml)
  );
  count += 1;
}

// 6. Info & legal pages (/about, /privacy, /terms, /contact)
for (const p of legalPages) {
  const canonical = `${SITE_URL}${p.route}`;
  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': p.schemaType,
        name: p.title,
        url: canonical,
        description: p.metaDescription,
        isPartOf: { '@type': 'WebSite', name: 'Toolso.me', url: `${SITE_URL}/` }
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'All Tools', item: `${SITE_URL}/` },
          { '@type': 'ListItem', position: 2, name: p.navLabel, item: canonical }
        ]
      }
    ]
  };

  const contactBlock =
    p.slug === 'contact'
      ? `<p>Email: <a href="mailto:${esc(CONTACT_EMAIL)}">${esc(CONTACT_EMAIL)}</a></p>`
      : '';

  const sectionsHtml = (p.sections || [])
    .map((s) => {
      const paras = (s.paragraphs || []).map((t) => `<p>${esc(t)}</p>`).join('');
      const bullets = s.bullets?.length
        ? `<ul>${s.bullets.map((b) => `<li>${esc(b)}</li>`).join('')}</ul>`
        : '';
      const links = s.links?.length
        ? `<ul>${s.links
            .map(
              (l) =>
                `<li><a href="${esc(l.href)}"${l.external ? ' target="_blank" rel="noopener noreferrer"' : ''}>${esc(l.label)}</a></li>`
            )
            .join('')}</ul>`
        : '';
      return `<section><h2>${esc(s.heading)}</h2>${paras}${bullets}${links}</section>`;
    })
    .join('\n');

  const bodyHtml = [
    `<nav aria-label="Breadcrumb"><a href="/">All Tools</a> / ${esc(p.navLabel)}</nav>`,
    `<h1>${esc(p.title)}</h1>`,
    `<p>${esc(p.subtitle)}</p>`,
    p.lastUpdated ? `<p><small>Last updated: ${esc(p.lastUpdated)}</small></p>` : '',
    contactBlock,
    sectionsHtml
  ].join('\n');

  writeRouteFile(
    p.route,
    injectHeadAndBody(p.route, p.metaTitle, p.metaDescription, jsonLd, bodyHtml)
  );
  count += 1;
}

// 7. Blog hub (/blog) & published blog articles (/blog/:slug)
const blogIndexJsonLd = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'CollectionPage',
      name: 'Toolso.me Blog',
      url: `${SITE_URL}/blog`,
      description:
        'Practical developer workflows, copy-paste code snippets, and privacy-first browser utility guides from Toolso.me.'
    },
    {
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'All Tools', item: `${SITE_URL}/` },
        { '@type': 'ListItem', position: 2, name: 'Blog', item: `${SITE_URL}/blog` }
      ]
    }
  ]
};

const blogIndexBody = [
  `<nav aria-label="Breadcrumb"><a href="/">All Tools</a> / Blog</nav>`,
  `<h1>The Toolsome Blog</h1>`,
  `<p>Practical developer tips, real code snippets, and workflow notes paired with free browser utilities.</p>`,
  blogPosts.length
    ? `<ul>${blogPosts
        .map(
          (b) =>
            `<li><a href="/blog/${esc(b.slug)}"><strong>${esc(b.title)}</strong></a><p>${esc(b.description)}</p></li>`
        )
        .join('')}</ul>`
    : `<p>No published posts yet.</p>`
].join('\n');

writeRouteFile(
  '/blog',
  injectHeadAndBody(
    '/blog',
    'Blog | Toolso.me',
    'Practical developer workflows, copy-paste code snippets, and privacy-first browser utility guides from Toolso.me.',
    blogIndexJsonLd,
    blogIndexBody
  )
);
count += 1;

for (const post of blogPosts) {
  const route = `/blog/${post.slug}`;
  const canonical = `${SITE_URL}${route}`;
  const articleJsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Article',
        headline: post.title,
        image: SITE_URL + post.cover,
        description: post.description,
        url: canonical,
        datePublished: post.date || undefined,
        dateModified: post.updated || post.date || undefined,
        author: { '@type': 'Organization', name: 'Toolso.me', url: `${SITE_URL}/about` },
        publisher: PUBLISHER,
        mainEntityOfPage: canonical
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'All Tools', item: `${SITE_URL}/` },
          { '@type': 'ListItem', position: 2, name: 'Blog', item: `${SITE_URL}/blog` },
          { '@type': 'ListItem', position: 3, name: post.title, item: canonical }
        ]
      }
    ]
  };

  const renderedArticle = marked.parse(post.body, { gfm: true, breaks: false });
  const relatedHtml = post.relatedTools?.length
    ? `<section><h2>Related Tools</h2><ul>${post.relatedTools
        .map((r) => `<li><a href="${esc(r)}">${esc(r)}</a></li>`)
        .join('')}</ul></section>`
    : '';

  const bodyHtml = [
    `<nav aria-label="Breadcrumb"><a href="/">All Tools</a> / <a href="/blog">Blog</a> / ${esc(post.title)}</nav>`,
    `<h1>${esc(post.title)}</h1>`,
    `<p>${esc(post.description)}</p>`,
    post.date ? `<p><small>${esc(post.date)} · ${post.readMinutes} min read</small></p>` : '',
    `<img src="${esc(post.cover)}" width="1200" height="690" style="max-width:100%;height:auto" alt="${esc(post.coverAlt)}">`,
    `<article>${renderedArticle}</article>`,
    relatedHtml
  ].join('\n');

  writeRouteFile(
    route,
    injectHeadAndBody(route, `${post.title} | Toolso.me Blog`, post.description, articleJsonLd, bodyHtml).replace('</head>', `<meta data-react-helmet="true" property="og:image" content="${SITE_URL}${esc(post.cover)}"><meta data-react-helmet="true" name="twitter:card" content="summary_large_image"></head>`)
  );
  count += 1;
}

console.log(`Pre-rendered full semantic HTML + SEO metadata for ${count} routes.`);

// Cloudflare serves this document with a real 404 status for unmatched paths.
const missing = injectHeadAndBody('/404', 'Page not found | Toolso.me', 'Browse all tools.', {},
  '<h1>Page not found</h1><a href="/">Browse all tools</a>')
  .replace(/<link rel="canonical"[^>]*>/, '')
  .replace(/<meta name="robots"[^>]*>/, '<meta name="robots" content="noindex" />')
  .replace(/<script[^>]*(?:application\/ld\+json|googlesyndication)[^>]*>[\s\S]*?<\/script>/gi, '');
fs.writeFileSync(path.join(DIST_DIR, '404.html'), missing);

// Keep previously published guide links and slash variants working in one hop.
const aliases = {
  '/json/validate': '/json/validateJson',
  '/video/gif': '/converters/video-to-gif',
  '/pdf/extract-images-from-pdf': '/pdf/extract-image-from-pdf',
  '/string/url-encode': '/string/url-encode-string'
};
const routes = new Set([...fs.readFileSync(path.join(DIST_DIR, 'sitemap.xml'), 'utf8')
  .matchAll(/<loc>(.*?)<\/loc>/g)].map(match => new URL(match[1]).pathname));
const redirects = [];
for (const [from, to] of Object.entries(aliases)) {
  if (routes.has(from) || !routes.has(to)) throw Error('Invalid redirect ' + from);
  redirects.push(`${from} ${to} 301`, `${from}/ ${to} 301`);
}
for (const route of routes) {
  if (route !== '/') redirects.push(`${route}/ ${route} 301`);
}
fs.writeFileSync(path.join(DIST_DIR, '_redirects'), redirects.join('\n') + '\n');
