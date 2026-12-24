import fs from 'node:fs';
import path from 'node:path';

const SITE_URL = (process.env.SITE_URL || 'https://gettools.tech').replace(/\/+$/, '');
const ROOT = process.cwd();
const TOOLS_DIR = path.join(ROOT, 'src', 'pages', 'tools');
const USE_CASES_FILE = path.join(ROOT, 'src', 'data', 'useCases.ts');
const BLOG_DIR = path.join(ROOT, 'src', 'content', 'blog');
const OUTPUT_FILE = path.join(ROOT, 'public', 'sitemap.xml');

function walkMetaFiles(dir, files = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walkMetaFiles(fullPath, files);
    } else if (entry.name === 'meta.ts') {
      files.push(fullPath);
    }
  }
  return files;
}

const categories = new Set();
const routes = new Set([
  '/',
  '/online-clipboard',
  '/extensions',
  '/guides',
  '/blog',
  '/about',
  '/privacy',
  '/terms',
  '/contact'
]);

for (const file of walkMetaFiles(TOOLS_DIR)) {
  const src = fs.readFileSync(file, 'utf8');
  const categoryMatch = src.match(/defineTool\(\s*['"]([^'"]+)['"]/);
  const pathMatch = src.match(/\bpath\s*:\s*['"]([^'"]+)['"]/);

  if (categoryMatch) {
    const category = categoryMatch[1].trim();
    categories.add(category);
    if (pathMatch) {
      const slug = pathMatch[1].trim().replace(/^\/+|\/+$/g, '');
      // generic-calc expands dynamically from data/*.ts below
      if (slug === 'generic-calc') {
        const calcDataDir = path.join(path.dirname(file), 'data');
        if (fs.existsSync(calcDataDir)) {
          for (const entry of fs.readdirSync(calcDataDir)) {
            if (!entry.endsWith('.ts') || entry === 'index.ts' || entry === 'types.ts') continue;
            const cSrc = fs.readFileSync(path.join(calcDataDir, entry), 'utf8');
            const cSlug = cSrc.match(/\bpath\s*:\s*['"]([^'"]+)['"]/)?.[1]?.trim()?.replace(/^\/+|\/+$/g, '');
            if (cSlug) routes.add(`/${category}/generic-calc/${cSlug}`);
          }
        }
      } else {
        routes.add(`/${category}/${slug}`);
      }
    }
  }
}

for (const category of Array.from(categories).sort()) {
  routes.add(`/categories/${category}`);
}

if (fs.existsSync(USE_CASES_FILE)) {
  const ucSrc = fs.readFileSync(USE_CASES_FILE, 'utf8');
  for (const m of ucSrc.matchAll(/\bslug\s*:\s*['"]([^'"]+)['"]/g)) {
    routes.add(`/use-cases/${m[1].trim()}`);
  }
}

if (fs.existsSync(BLOG_DIR)) {
  for (const entry of fs.readdirSync(BLOG_DIR, { withFileTypes: true })) {
    if (!entry.isFile() || !entry.name.endsWith('.md')) continue;
    const raw = fs.readFileSync(path.join(BLOG_DIR, entry.name), 'utf8');
    const fm = raw.match(/^---\r?\n([\s\S]*?)\r?\n---/)?.[1] || '';
    const status = fm
      .match(/^status:\s*(.+)$/m)?.[1]
      ?.trim()
      ?.replace(/^["']|["']$/g, '');
    if (status === 'draft') continue;
    const slug =
      fm
        .match(/^slug:\s*(.+)$/m)?.[1]
        ?.trim()
        ?.replace(/^["']|["']$/g, '') || entry.name.replace(/\.md$/, '');
    routes.add(`/blog/${slug}`);
  }
}

const today = new Date().toISOString().slice(0, 10);
const sortedRoutes = Array.from(routes).sort();

const xml = [
  '<?xml version="1.0" encoding="UTF-8"?>',
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
  ...sortedRoutes.map((route) => {
    const priority =
      route === '/'
        ? '1.0'
        : route === '/online-clipboard' || route === '/extensions' || route === '/guides' || route.startsWith('/use-cases/')
          ? '0.9'
          : route === '/blog' || route.startsWith('/blog/') || route.startsWith('/categories/')
            ? '0.8'
            : ['/about', '/privacy', '/terms', '/contact'].includes(route)
              ? '0.5'
              : '0.7';
    return `  <url>\n    <loc>${SITE_URL}${route}</loc>\n    <lastmod>${today}</lastmod>\n    <priority>${priority}</priority>\n  </url>`;
  }),
  '</urlset>',
  ''
].join('\n');

fs.writeFileSync(OUTPUT_FILE, xml, 'utf8');
console.log(`Generated sitemap.xml with ${sortedRoutes.length} URLs for ${SITE_URL}`);
