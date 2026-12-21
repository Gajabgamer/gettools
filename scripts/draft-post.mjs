import fs from 'node:fs';
import path from 'node:path';

/**
 * Local "AI Draft + Human Edit" generator for GetTools Blog + X posts.
 * Keeps GEMINI_API_KEY strictly local (never exposed in the Vite bundle).
 *
 * Usage:
 *   npm run draft -- --topic "How to inspect minified API payloads fast"
 *   npm run draft -- --topic "Node 22 built-in strip types" --url "https://nodejs.org/..." --tool "/json/prettify" --type tutorial
 *   npm run draft -- --topic "Testing JSON diff workflows" --angle "Why I stopped pasting secrets into cloud formatters" --dry-run
 */

const ROOT = process.cwd();
const TOOLS_DIR = path.join(ROOT, 'src', 'pages', 'tools');
const LOCALES_DIR = path.join(ROOT, 'public', 'locales', 'en');
const BLOG_DIR = path.join(ROOT, 'src', 'content', 'blog');
const BLOG_DRAFTS_DIR = path.join(BLOG_DIR, 'drafts');
const X_DRAFTS_DIR = path.join(ROOT, 'drafts', 'x');

function loadEnvLocal() {
  const envPath = path.join(ROOT, '.env.local');
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    let val = trimmed.slice(eq + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) process.env[key] = val;
  }
}

loadEnvLocal();

const SITE_URL = (process.env.SITE_URL || 'https://gettools.tech').replace(
  /\/+$/,
  ''
);
const MODEL = process.env.GEMINI_MODEL || 'gemini-2.5-flash';

function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (!token.startsWith('--')) continue;
    const key = token.slice(2);
    const next = argv[i + 1];
    if (!next || next.startsWith('--')) {
      args[key] = true;
    } else {
      args[key] = next;
      i += 1;
    }
  }
  return args;
}

function slugify(value) {
  return String(value || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 68);
}

function yamlStr(value) {
  return JSON.stringify(String(value ?? '').replace(/\s+/g, ' ').trim());
}

function loadLocales() {
  const locales = {};
  if (!fs.existsSync(LOCALES_DIR)) return locales;
  for (const file of fs.readdirSync(LOCALES_DIR)) {
    if (!file.endsWith('.json')) continue;
    const ns = file.replace(/\.json$/, '');
    locales[ns] = JSON.parse(
      fs.readFileSync(path.join(LOCALES_DIR, file), 'utf8')
    );
  }
  return locales;
}

function resolveKey(locales, fullKey) {
  if (!fullKey || !fullKey.includes(':')) return '';
  const [ns, keyPath] = fullKey.split(':');
  let cur = locales[ns];
  for (const part of keyPath.split('.')) {
    if (!cur || typeof cur !== 'object') return '';
    cur = cur[part];
  }
  return typeof cur === 'string' ? cur : '';
}

function walkMetaFiles(dir, files = []) {
  if (!fs.existsSync(dir)) return files;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walkMetaFiles(full, files);
    else if (entry.name === 'meta.ts') files.push(full);
  }
  return files;
}

function loadCatalog() {
  const locales = loadLocales();
  const tools = [];
  for (const file of walkMetaFiles(TOOLS_DIR)) {
    const src = fs.readFileSync(file, 'utf8');
    const cat = src.match(/defineTool\(\s*['"]([^'"]+)['"]/)?.[1]?.trim();
    const slug = src
      .match(/\bpath\s*:\s*['"]([^'"]+)['"]/)?.[1]
      ?.trim()
      ?.replace(/^\/+/, '');
    if (!cat || !slug) continue;
    const nameKey = src.match(/\bname\s*:\s*['"]([^'"]+)['"]/)?.[1];
    const shortKey = src.match(/\bshortDescription\s*:\s*['"]([^'"]+)['"]/)?.[1];
    tools.push({
      route: `/${cat}/${slug}`,
      category: cat,
      name: resolveKey(locales, nameKey) || slug,
      short: resolveKey(locales, shortKey) || ''
    });
  }
  return tools.sort((a, b) => a.route.localeCompare(b.route));
}

function loadExistingPosts() {
  if (!fs.existsSync(BLOG_DIR)) return [];
  const posts = [];
  for (const entry of fs.readdirSync(BLOG_DIR, { withFileTypes: true })) {
    if (!entry.isFile() || !entry.name.endsWith('.md')) continue;
    const raw = fs.readFileSync(path.join(BLOG_DIR, entry.name), 'utf8');
    const fm = raw.match(/^---\r?\n([\s\S]*?)\r?\n---/)?.[1] || '';
    const title = fm
      .match(/^title:\s*(.+)$/m)?.[1]
      ?.trim()
      ?.replace(/^["']|["']$/g, '');
    const slug =
      fm
        .match(/^slug:\s*(.+)$/m)?.[1]
        ?.trim()
        ?.replace(/^["']|["']$/g, '') || entry.name.replace(/\.md$/, '');
    if (title) posts.push({ title, slug, url: `${SITE_URL}/blog/${slug}` });
  }
  return posts;
}

async function fetchSourceContext(url) {
  if (!url) return '';
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10000);
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { 'User-Agent': 'GetToolsDraftHelper/1.0' }
    });
    clearTimeout(timer);
    if (!res.ok) return `[Could not fetch source URL: HTTP ${res.status}]`;
    const html = await res.text();
    const cleaned = html
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 6000);
    return cleaned;
  } catch (err) {
    return `[Could not fetch source URL: ${err instanceof Error ? err.message : String(err)}]`;
  }
}

function findMatchingTools(catalog, topic, explicitTool) {
  const validRoutes = new Set(catalog.map((t) => t.route));
  const picked = [];
  if (explicitTool) {
    const normalized = explicitTool.startsWith('/')
      ? explicitTool
      : `/${explicitTool}`;
    const match = catalog.find((t) => t.route === normalized);
    if (match) picked.push(match);
  }
  const tokens = String(topic || '')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length > 2);
  const scored = catalog
    .filter((t) => !picked.some((p) => p.route === t.route))
    .map((t) => {
      const hay = `${t.route} ${t.name} ${t.short}`.toLowerCase();
      let score = 0;
      for (const w of tokens) {
        if (hay.includes(w)) score += 1;
      }
      return { tool: t, score };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 6)
    .map((x) => x.tool);

  return {
    suggested: [...picked, ...scored].slice(0, 6),
    validRoutes
  };
}

function buildPrompt({
  topic,
  url,
  sourceText,
  notes,
  angle,
  type,
  suggestedTools,
  existingPosts
}) {
  const toolLines = suggestedTools.length
    ? suggestedTools.map((t) => `- ${t.route} (${t.name}: ${t.short})`).join('\n')
    : '- /json/prettify (Prettify JSON)\n- /image-generic/compress (Compress Image)';

  const postLines = existingPosts.length
    ? existingPosts.map((p) => `- /blog/${p.slug} (${p.title})`).join('\n')
    : 'None yet.';

  return [
    'You are writing a captivating, deeply human, story-driven tech article AND matching X (Twitter) posts for the blog on ' +
      SITE_URL +
      '.',
    'This blog is NOT just about tools. It covers anything interesting in tech that keeps readers hooked: AI updates, engineering stories, outages, open-source drama, indie builders, security, web shifts, and hardware.',
    '',
    'CRITICAL STORYTELLING & QUALITY RULES:',
    '- Write like a sharp human tech writer telling a friend a fascinating story over coffee (readable narrative flow, NOT robotic SEO listicle filler).',
    '- Open immediately with a vivid scene, surprising tension, concrete moment, or curious hook.',
    '- Vary sentence length and keep paragraphs crisp and easy to skim.',
    '- Include a code snippet or terminal command ONLY when it genuinely adds to the story (do not force code into industry/culture stories).',
    '- Only link to a GetTools tool if it naturally fits the story (never force a plug).',
    '- BANNED AI CLICHES: "In today\'s fast-paced world", "Let\'s dive in", "Game-changer", "Unlock", "Seamlessly", "Delve", "Tapestry", "Revolutionize", "In conclusion".',
    '- Never use em-dashes. Use commas, colons, parentheses, or short sentences instead.',
    '- Mark any specific version number, release date, benchmark, or statistic not explicitly present in the provided source text with [VERIFY: ...].',
    '- X main post rule: ZERO external URLs in the main post. Put {{BLOG_URL}} inside the first reply and last thread post only.',
    '',
    `Topic: ${topic}`,
    `Story style: ${type}`,
    url ? `Source URL: ${url}` : 'Source URL: none provided',
    angle ? `Author angle to weave naturally: ${angle}` : '',
    notes ? `Author notes:\n${notes}` : '',
    sourceText ? `Fetched source excerpt (ground facts in this):\n${sourceText}` : '',
    '',
    'Optional GetTools routes (ONLY use if naturally relevant; leave relatedTools empty for pure tech stories):',
    toolLines,
    '',
    'Existing GetTools blog posts (link naturally if relevant):',
    postLines,
    '',
    'Return ONLY valid JSON matching this schema:',
    JSON.stringify({
      title: 'Intriguing, honest, human headline under 70 chars',
      slug: 'short-kebab-case-slug',
      description: 'Compelling 120-155 char summary that makes readers want to click',
      category: 'AI | Tech News | Engineering | Open Source | Web | Security | Startups | Dev Life | Tools',
      readMinutes: 4,
      relatedTools: [],
      markdownBody:
        'Full Markdown story starting with an engaging opening paragraph (do NOT repeat the H1 title or YAML frontmatter). Use natural ## headings that pull readers forward and end with a thoughtful takeaway.',
      xMainPost: 'Punchy story-style X post <= 260 chars, ZERO links, sparks curiosity',
      xReplyLink:
        'Short natural first reply <= 240 chars referencing the exact placeholder {{BLOG_URL}}',
      xThread: [
        'Post 1/3 story hook <= 260 chars, no link',
        'Post 2/3 the twist or insight <= 260 chars, no link',
        'Post 3/3 takeaway + {{BLOG_URL}}'
      ],
      xBuildInPublic:
        'Optional short personal reflection <= 260 chars, no link in main text'
    })
  ]
    .filter(Boolean)
    .join('\n');
}

async function callGemini(prompt) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error(
      'Missing GEMINI_API_KEY. Copy .env.example to .env.local and add your free key from Google AI Studio.'
    );
  }
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(MODEL)}:generateContent?key=${encodeURIComponent(apiKey)}`;
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: {
        temperature: 0.4,
        responseMimeType: 'application/json'
      }
    })
  });
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Gemini API HTTP ${res.status}: ${errText.slice(0, 500)}`);
  }
  const data = await res.json();
  const raw =
    data?.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('') ||
    '';
  if (!raw) throw new Error('Gemini returned an empty response.');
  return JSON.parse(raw);
}

function writeDraftFiles({
  draft,
  url,
  validRoutes,
  suggestedTools,
  existingPosts
}) {
  const today = new Date().toISOString().slice(0, 10);
  const slug = slugify(draft.slug || draft.title);
  const blogUrl = `${SITE_URL}/blog/${slug}`;

  const safeTools = Array.isArray(draft.relatedTools)
    ? draft.relatedTools.filter((r) => validRoutes.has(r))
    : [];
  const finalTools = safeTools.length
    ? safeTools
    : suggestedTools.slice(0, 2).map((t) => t.route);

  const frontmatter = [
    '---',
    `title: ${yamlStr(draft.title)}`,
    `slug: ${yamlStr(slug)}`,
    `date: ${yamlStr(today)}`,
    `updated: ${yamlStr(today)}`,
    `description: ${yamlStr(draft.description)}`,
    `category: ${yamlStr(draft.category || 'Dev Tips')}`,
    `status: "draft"`,
    `readMinutes: ${Number(draft.readMinutes) || 4}`,
    `relatedTools: ${JSON.stringify(finalTools)}`,
    `sourceUrl: ${yamlStr(url || '')}`,
    '---',
    ''
  ].join('\n');

  const mdContent = [
    frontmatter,
    `<!-- Target URL after review: ${blogUrl} -->`,
    `<!-- Review checklist: fact-check [VERIFY: ...] items, test snippets, add 1 personal note/screenshot, move to src/content/blog/${slug}.md, set status: "published" -->`,
    '',
    String(draft.markdownBody || '').trim(),
    ''
  ].join('\n');

  const replaceUrl = (text) =>
    String(text || '').replace(/\{\{BLOG_URL\}\}/g, blogUrl);

  const internalLinkHints = [
    ...finalTools.map((route) => {
      const match = suggestedTools.find((t) => t.route === route);
      return `- [${match?.name || route}](${route})`;
    }),
    ...existingPosts.slice(0, 3).map((p) => `- [${p.title}](/blog/${p.slug})`)
  ].join('\n');

  const xContent = [
    `# X Post Package: ${draft.title}`,
    `Target Blog URL: ${blogUrl}`,
    `Generated: ${today}`,
    '',
    '## Main Post (NO link for better reach)',
    String(draft.xMainPost || '').trim(),
    '',
    '## Reply 1 (drop your link here)',
    replaceUrl(draft.xReplyLink),
    '',
    '## 3-Post Mini-Thread Variant',
    ...(Array.isArray(draft.xThread)
      ? draft.xThread.map((p, i) => `### Post ${i + 1}\n${replaceUrl(p)}`)
      : []),
    '',
    '## Build-in-Public Variant',
    String(draft.xBuildInPublic || '').trim(),
    '',
    '## Internal Links to Verify / Reuse',
    internalLinkHints || '- Browse tools at /',
    ''
  ].join('\n');

  fs.mkdirSync(BLOG_DRAFTS_DIR, { recursive: true });
  fs.mkdirSync(X_DRAFTS_DIR, { recursive: true });

  const mdPath = path.join(BLOG_DRAFTS_DIR, `${slug}.md`);
  const xPath = path.join(X_DRAFTS_DIR, `${slug}.txt`);
  fs.writeFileSync(mdPath, mdContent, 'utf8');
  fs.writeFileSync(xPath, xContent, 'utf8');

  return { mdPath, xPath, blogUrl, slug };
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const catalog = loadCatalog();
  const existingPosts = loadExistingPosts();

  if (args['list-tools']) {
    console.log(`Found ${catalog.length} tools in catalog.`);
    for (const t of catalog.slice(0, 20)) {
      console.log(`  ${t.route} — ${t.name}`);
    }
    return;
  }

  const topic = typeof args.topic === 'string' ? args.topic.trim() : '';
  if (!topic) {
    console.error(
      'Usage: npm run draft -- --topic "Your developer workflow topic" [--url https://...] [--tool /json/prettify] [--type tutorial|release|workflow] [--angle "..."] [--notes "..."] [--dry-run]'
    );
    process.exit(1);
  }

  const url = typeof args.url === 'string' ? args.url.trim() : '';
  const notes = typeof args.notes === 'string' ? args.notes.trim() : '';
  const angle = typeof args.angle === 'string' ? args.angle.trim() : '';
  const type = typeof args.type === 'string' ? args.type.trim() : 'workflow';
  const explicitTool =
    typeof args.tool === 'string' ? args.tool.trim() : undefined;

  const { suggested, validRoutes } = findMatchingTools(
    catalog,
    topic,
    explicitTool
  );
  const sourceText = url ? await fetchSourceContext(url) : '';
  const prompt = buildPrompt({
    topic,
    url,
    sourceText,
    notes,
    angle,
    type,
    suggestedTools: suggested,
    existingPosts
  });

  if (args['dry-run']) {
    console.log('--- DRY RUN (no API call sent) ---');
    console.log(`Model: ${MODEL}`);
    console.log(`Site URL: ${SITE_URL}`);
    console.log(
      `Suggested tools: ${suggested.map((t) => t.route).join(', ') || 'default'}`
    );
    console.log(`Existing published posts: ${existingPosts.length}`);
    console.log(`Prompt length: ${prompt.length} chars`);
    return;
  }

  console.log(`Generating draft with ${MODEL}...`);
  const draft = await callGemini(prompt);
  if (typeof args.slug === 'string' && args.slug.trim()) {
    draft.slug = slugify(args.slug);
  }

  const result = writeDraftFiles({
    draft,
    url,
    validRoutes,
    suggestedTools: suggested,
    existingPosts
  });

  console.log('Draft generated (review required before publishing):');
  console.log(`  Blog draft : ${path.relative(ROOT, result.mdPath)}`);
  console.log(`  X package  : ${path.relative(ROOT, result.xPath)}`);
  console.log(`  Future URL : ${result.blogUrl}`);
  console.log('');
  console.log(
    `Next: fact-check & edit, then move to src/content/blog/${result.slug}.md and change status to "published".`
  );
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
});
