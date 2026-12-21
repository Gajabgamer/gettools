import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFile } from 'node:child_process';

/**
 * Local-only GetTools Content Admin Studio server.
 * Runs strictly on http://127.0.0.1:4177 — NEVER bundled into dist/ or deployed publicly.
 * Keys live in gitignored .env.local on your PC.
 *
 * Usage: npm run admin
 */

const HOST = '127.0.0.1';
const PORT = Number(process.env.ADMIN_PORT) || 4177;
const ROOT = process.cwd();
const ENV_PATH = path.join(ROOT, '.env.local');
const UI_PATH = path.join(ROOT, 'scripts', 'admin-ui.html');
const TOOLS_DIR = path.join(ROOT, 'src', 'pages', 'tools');
const LOCALES_DIR = path.join(ROOT, 'public', 'locales', 'en');
const BLOG_DIR = path.join(ROOT, 'src', 'content', 'blog');
const DRAFTS_DIR = path.join(BLOG_DIR, 'drafts');
const X_DRAFTS_DIR = path.join(ROOT, 'drafts', 'x');
const STUDIO_STATE_PATH = path.join(ROOT, 'drafts', 'studio-state.json');

function readStudioState() {
  if (!fs.existsSync(STUDIO_STATE_PATH)) {
    return { usedSources: {} };
  }
  try {
    const parsed = JSON.parse(fs.readFileSync(STUDIO_STATE_PATH, 'utf8'));
    return {
      usedSources: parsed?.usedSources && typeof parsed.usedSources === 'object'
        ? parsed.usedSources
        : {}
    };
  } catch {
    return { usedSources: {} };
  }
}

function recordUsedSource(url, slug, title) {
  if (!url) return;
  const state = readStudioState();
  state.usedSources[url.trim()] = {
    slug,
    title,
    usedAt: new Date().toISOString()
  };
  fs.mkdirSync(path.dirname(STUDIO_STATE_PATH), { recursive: true });
  fs.writeFileSync(STUDIO_STATE_PATH, JSON.stringify(state, null, 2), 'utf8');
}

const MANAGED_ENV_KEYS = [
  'GEMINI_API_KEY',
  'GEMINI_MODEL',
  'NEWS_API_KEY',
  'SITE_URL',
  'X_API_KEY',
  'X_API_SECRET',
  'X_ACCESS_TOKEN',
  'X_ACCESS_TOKEN_SECRET'
];

// --- Safe .env.local reader/writer ---
function readEnvMap() {
  const map = {};
  if (!fs.existsSync(ENV_PATH)) return map;
  for (const line of fs.readFileSync(ENV_PATH, 'utf8').split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq === -1) continue;
    const k = trimmed.slice(0, eq).trim();
    let v = trimmed.slice(eq + 1).trim();
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) {
      v = v.slice(1, -1);
    }
    map[k] = v;
  }
  return map;
}

function writeEnvUpdates(updates) {
  const existingLines = fs.existsSync(ENV_PATH)
    ? fs.readFileSync(ENV_PATH, 'utf8').split(/\r?\n/)
    : [];
  const written = new Set();
  const nextLines = existingLines.map((line) => {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) return line;
    const eq = trimmed.indexOf('=');
    if (eq === -1) return line;
    const key = trimmed.slice(0, eq).trim();
    if (Object.prototype.hasOwnProperty.call(updates, key)) {
      written.add(key);
      return `${key}=${String(updates[key] ?? '').replace(/[\r\n]/g, '')}`;
    }
    return line;
  });

  for (const [key, val] of Object.entries(updates)) {
    if (!written.has(key)) {
      nextLines.push(`${key}=${String(val ?? '').replace(/[\r\n]/g, '')}`);
    }
  }
  fs.writeFileSync(ENV_PATH, nextLines.join('\n').trimEnd() + '\n', 'utf8');
}

function maskSecret(val) {
  if (!val) return '';
  if (val.length <= 8) return '••••';
  return `${val.slice(0, 4)}••••${val.slice(-4)}`;
}

function getEnvVal(key, fallback = '') {
  const envMap = readEnvMap();
  return envMap[key] || process.env[key] || fallback;
}

function slugify(value) {
  return String(value || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 68);
}

function safeSlug(raw) {
  const cleaned = slugify(raw);
  if (!cleaned) throw new Error('Invalid slug.');
  return cleaned;
}

function yamlStr(value) {
  return JSON.stringify(String(value ?? '').replace(/\s+/g, ' ').trim());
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

// --- Load real GetTools catalog ---
function loadLocales() {
  const locales = {};
  if (!fs.existsSync(LOCALES_DIR)) return locales;
  for (const file of fs.readdirSync(LOCALES_DIR)) {
    if (!file.endsWith('.json')) continue;
    locales[file.replace(/\.json$/, '')] = JSON.parse(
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

let cachedCatalog = null;
function getCatalog() {
  if (cachedCatalog) return cachedCatalog;
  const locales = loadLocales();
  const list = [];
  for (const file of walkMetaFiles(TOOLS_DIR)) {
    const src = fs.readFileSync(file, 'utf8');
    const cat = src.match(/defineTool\(\s*['"]([^'"]+)['"]/)?.[1]?.trim();
    const slug = src.match(/\bpath\s*:\s*['"]([^'"]+)['"]/)?.[1]?.trim()?.replace(/^\/+/, '');
    if (!cat || !slug) continue;
    const nameKey = src.match(/\bname\s*:\s*['"]([^'"]+)['"]/)?.[1];
    const shortKey = src.match(/\bshortDescription\s*:\s*['"]([^'"]+)['"]/)?.[1];
    list.push({
      route: `/${cat}/${slug}`,
      category: cat,
      name: resolveKey(locales, nameKey) || slug,
      short: resolveKey(locales, shortKey) || ''
    });
  }
  cachedCatalog = list.sort((a, b) => a.route.localeCompare(b.route));
  return cachedCatalog;
}

// --- Blog & X draft parsing ---
function parsePostFile(fullPath, bucket) {
  const raw = fs.readFileSync(fullPath, 'utf8');
  const fileName = path.basename(fullPath);
  const fallbackSlug = fileName.replace(/\.md$/, '');
  const match = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!match) {
    return {
      slug: fallbackSlug,
      title: fallbackSlug,
      date: '',
      updated: '',
      description: '',
      category: 'Dev Tips',
      status: bucket === 'published' ? 'published' : 'draft',
      readMinutes: 4,
      relatedTools: [],
      sourceUrl: '',
      body: raw.trim(),
      bucket
    };
  }
  const [, fmBlock, body] = match;
  const meta = {};
  for (const line of fmBlock.split(/\r?\n/)) {
    const colon = line.indexOf(':');
    if (colon === -1) continue;
    meta[line.slice(0, colon).trim()] = line.slice(colon + 1).trim();
  }
  let relatedTools = [];
  try {
    const parsed = JSON.parse(meta.relatedTools || '[]');
    if (Array.isArray(parsed)) relatedTools = parsed;
  } catch {}

  const slug = unquote(meta.slug || fallbackSlug);
  const xFile = path.join(X_DRAFTS_DIR, `${slug}.json`);
  let xPack = null;
  if (fs.existsSync(xFile)) {
    try {
      xPack = JSON.parse(fs.readFileSync(xFile, 'utf8'));
    } catch {}
  }

  return {
    slug,
    title: unquote(meta.title || slug),
    date: unquote(meta.date || ''),
    updated: unquote(meta.updated || meta.date || ''),
    description: unquote(meta.description || ''),
    category: unquote(meta.category || 'Dev Tips'),
    status: unquote(meta.status || (bucket === 'published' ? 'published' : 'draft')),
    readMinutes: Number(meta.readMinutes) || 4,
    relatedTools,
    sourceUrl: unquote(meta.sourceUrl || ''),
    body: body.replace(/^<!--[\s\S]*?-->\s*/gm, '').trim(),
    bucket,
    xPack
  };
}

function listAllPosts() {
  const posts = [];
  if (fs.existsSync(DRAFTS_DIR)) {
    for (const f of fs.readdirSync(DRAFTS_DIR)) {
      if (f.endsWith('.md')) posts.push(parsePostFile(path.join(DRAFTS_DIR, f), 'draft'));
    }
  }
  if (fs.existsSync(BLOG_DIR)) {
    for (const f of fs.readdirSync(BLOG_DIR)) {
      if (f.endsWith('.md')) posts.push(parsePostFile(path.join(BLOG_DIR, f), 'published'));
    }
  }
  return posts.sort((a, b) => (b.updated || b.date || '').localeCompare(a.updated || a.date || ''));
}

function serializeMarkdown(post) {
  const today = new Date().toISOString().slice(0, 10);
  const siteUrl = getEnvVal('SITE_URL', 'https://gettools.tech').replace(/\/+$/, '');
  const tools = Array.isArray(post.relatedTools) ? post.relatedTools : [];
  const fm = [
    '---',
    `title: ${yamlStr(post.title)}`,
    `slug: ${yamlStr(post.slug)}`,
    `date: ${yamlStr(post.date || today)}`,
    `updated: ${yamlStr(today)}`,
    `description: ${yamlStr(post.description || '')}`,
    `category: ${yamlStr(post.category || 'Dev Tips')}`,
    `status: ${yamlStr(post.status || 'draft')}`,
    `readMinutes: ${Number(post.readMinutes) || 4}`,
    `relatedTools: ${JSON.stringify(tools)}`,
    `sourceUrl: ${yamlStr(post.sourceUrl || '')}`,
    '---',
    ''
  ].join('\n');

  const headerNote =
    post.status === 'draft'
      ? `<!-- Target URL after publish: ${siteUrl}/blog/${post.slug} -->\n\n`
      : '';
  return `${fm}${headerNote}${String(post.body || '').trim()}\n`;
}

function saveXPack(slug, xPack) {
  if (!xPack) return;
  fs.mkdirSync(X_DRAFTS_DIR, { recursive: true });
  fs.writeFileSync(path.join(X_DRAFTS_DIR, `${slug}.json`), JSON.stringify(xPack, null, 2), 'utf8');
  const txt = [
    `# X Post Package (${slug})`,
    '',
    '## Main Post',
    xPack.mainPost || '',
    '',
    '## Reply 1 (with link)',
    xPack.replyLink || '',
    '',
    '## Thread',
    ...(Array.isArray(xPack.thread) ? xPack.thread.map((t, i) => `${i + 1}/ ${t}`) : []),
    '',
    '## Build in Public',
    xPack.buildInPublic || ''
  ].join('\n');
  fs.writeFileSync(path.join(X_DRAFTS_DIR, `${slug}.txt`), txt, 'utf8');
}

function decodeEntities(str) {
  return String(str || '')
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCharCode(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => String.fromCharCode(parseInt(dec, 10)))
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'");
}

// --- News fetching (NewsAPI + free Hacker News fallback) ---
async function fetchTechNews({ query = 'developer tools javascript AI', source = 'auto' }) {
  const newsKey = getEnvVal('NEWS_API_KEY');
  if ((source === 'newsapi' || source === 'auto') && newsKey) {
    const endpoint = `https://newsapi.org/v2/everything?q=${encodeURIComponent(query)}&language=en&sortBy=publishedAt&pageSize=12&apiKey=${encodeURIComponent(newsKey)}`;
    const res = await fetch(endpoint);
    if (res.ok) {
      const data = await res.json();
      return {
        provider: 'NewsAPI',
        articles: (data.articles || []).map((a) => ({
          title: a.title || '',
          url: a.url || '',
          source: a.source?.name || 'NewsAPI',
          publishedAt: a.publishedAt || '',
          summary: a.description || ''
        }))
      };
    }
    if (source === 'newsapi') {
      const text = await res.text();
      throw new Error(`NewsAPI HTTP ${res.status}: ${text.slice(0, 200)}`);
    }
  }

  // Zero-key fallback: Hacker News Algolia API
  const hnUrl = `https://hn.algolia.com/api/v1/search_by_date?query=${encodeURIComponent(query)}&tags=story&hitsPerPage=12`;
  const hnRes = await fetch(hnUrl);
  if (!hnRes.ok) throw new Error(`Hacker News API HTTP ${hnRes.status}`);
  const hnData = await hnRes.json();
  return {
    provider: newsKey ? 'Hacker News (NewsAPI fallback)' : 'Hacker News (no key needed)',
    articles: (hnData.hits || [])
      .filter((h) => h.title)
      .map((h) => ({
        title: h.title,
        url: h.url || `https://news.ycombinator.com/item?id=${h.objectID}`,
        source: `Hacker News · ${h.points ?? 0} pts`,
        publishedAt: h.created_at || '',
        summary: h.story_text
          ? decodeEntities(String(h.story_text).replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim().slice(0, 260)
          : `${h.num_comments ?? 0} comments`
      }))
  };
}

// --- Gemini generation ---
async function fetchSourceExcerpt(url) {
  if (!url) return '';
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { 'User-Agent': 'GetToolsAdminStudio/1.0' }
    });
    clearTimeout(timer);
    if (!res.ok) return '';
    const html = await res.text();
    return html
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 5000);
  } catch {
    return '';
  }
}

async function generateWithGemini({ topic, url, angle, notes, toolRoute, type, force }) {
  const apiKey = getEnvVal('GEMINI_API_KEY');
  const model = getEnvVal('GEMINI_MODEL', 'gemini-2.5-flash');
  const siteUrl = getEnvVal('SITE_URL', 'https://gettools.tech').replace(/\/+$/, '');
  if (!apiKey) {
    throw new Error('Add your GEMINI_API_KEY in Settings first.');
  }

  // One-blog-one-time guard: prevent accidental duplicate drafts for the same source or topic
  const existingAll = listAllPosts();
  if (!force) {
    const cleanUrl = String(url || '').trim();
    if (cleanUrl) {
      const studioState = readStudioState();
      const recorded = studioState.usedSources[cleanUrl];
      const matchingPost = existingAll.find(
        (p) => p.sourceUrl && p.sourceUrl.trim() === cleanUrl
      );
      if (matchingPost || recorded) {
        const refSlug = matchingPost?.slug || recorded?.slug;
        const err = new Error(
          `Already drafted once from this source URL (slug: ${refSlug}). Pick another story or open it in Posts & Editor.`
        );
        err.statusCode = 409;
        throw err;
      }
    }
    const candidateSlug = safeSlug(topic);
    const sameSlug = existingAll.find((p) => p.slug === candidateSlug);
    if (sameSlug) {
      const err = new Error(
        `A post with slug "${candidateSlug}" already exists (${sameSlug.bucket}). Open it in Posts & Editor instead of generating twice.`
      );
      err.statusCode = 409;
      throw err;
    }
  }

  const catalog = getCatalog();
  const validRoutes = new Set(catalog.map((t) => t.route));
  const includeTool = Boolean(toolRoute && validRoutes.has(toolRoute));
  const pickedTool = includeTool ? catalog.find((t) => t.route === toolRoute) : null;

  const existingPosts = existingAll
    .filter((p) => p.bucket === 'published')
    .slice(0, 8);

  const sourceText = url ? await fetchSourceExcerpt(url) : '';

  const prompt = [
    `You are writing a captivating, deeply human, story-driven tech article AND matching X (Twitter) posts for the blog on ${siteUrl}.`,
    'This blog is NOT just about browser tools. It covers everything interesting in tech that keeps readers hooked: AI breakthroughs, weird bugs, big outages, open-source drama, indie builders, security incidents, browser shifts, hardware, and engineering lessons.',
    '',
    'STORYTELLING & HUMAN VOICE RULES:',
    '- Write like a sharp human tech writer telling a friend a fascinating story over coffee (think high-retention essay / storytelling format, NOT a robotic textbook or SEO listicle).',
    '- Open immediately with a vivid moment, surprising tension, concrete problem, or counter-intuitive hook. Never start with "TL;DR" boilerplate unless it truly fits.',
    '- Vary sentence length. Mix short punchy lines with clear, flowing paragraphs that build curiosity from section to section.',
    '- Focus on the human story: what happened, why it surprised people, what broke behind the scenes, and what readers actually take away.',
    '- Do NOT force a code snippet or a GetTools tool mention if the story is about industry news, culture, hardware, or product shifts. Include code or commands ONLY when it genuinely elevates the story.',
    '- BANNED AI CLICHES: "In today\'s fast-paced world", "Let\'s dive in", "Game-changer", "Unlock", "Seamlessly", "Delve", "Tapestry", "Revolutionize", "At the end of the day", "Here\'s the kicker", "In conclusion".',
    '- Never use em-dashes. Use commas, colons, parentheses, or short sentences instead.',
    '- Mark any specific version, date, dollar figure, benchmark, or quote not explicitly present in the provided source excerpt with [VERIFY: ...].',
    '- NEVER invent internal URLs. Only link to existing blog posts below, or the optional tool if explicitly selected.',
    '- X mainPost MUST have ZERO links (better X reach). Put {{BLOG_URL}} ONLY in replyLink and the last thread post.',
    '',
    `Topic: ${topic}`,
    `Story style: ${type || 'story'}`,
    url ? `Source URL: ${url}` : '',
    angle ? `Author's personal take / angle (weave naturally into the story): ${angle}` : '',
    notes ? `Notes / facts:\n${notes}` : '',
    sourceText ? `Source excerpt (ground your facts here):\n${sourceText}` : '',
    '',
    pickedTool
      ? `Optional tool tie-in (mention ONLY once naturally if it fits, do not turn the article into an ad): ${pickedTool.route} (${pickedTool.name})`
      : 'Tool tie-in: NONE. Keep this a pure, engaging tech story (do NOT force a tool plug).',
    '',
    'Existing published blog posts (link naturally ONLY if truly relevant):',
    ...(existingPosts.length
      ? existingPosts.map((p) => `- /blog/${p.slug} (${p.title})`)
      : ['None yet.']),
    '',
    'Return ONLY valid JSON:',
    JSON.stringify({
      title: 'Intriguing, honest, human headline under 70 chars (no clickbait)',
      slug: 'short-kebab-case-slug',
      description: 'Compelling 120-155 char summary that makes someone want to read the story',
      category: 'AI | Tech News | Engineering | Open Source | Web | Security | Startups | Dev Life | Tools',
      readMinutes: 4,
      relatedTools: pickedTool ? [pickedTool.route] : [],
      markdownBody:
        'Full Markdown story starting with an engaging opening paragraph (NO H1, NO YAML frontmatter). Use natural ## subheadings that pull the reader forward, end with a thoughtful takeaway (and a clean Source link if a URL was provided).',
      xMainPost: 'Punchy, story-style X post <= 260 chars, ZERO links, sparks curiosity',
      xReplyLink: 'Short natural first reply <= 240 chars containing {{BLOG_URL}}',
      xThread: ['Post 1/3 story hook, no link', 'Post 2/3 the twist or insight, no link', 'Post 3/3 takeaway + {{BLOG_URL}}'],
      xBuildInPublic: 'Optional short personal reflection <= 260 chars, no link'
    })
  ]
    .filter(Boolean)
    .join('\n');

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: {
        temperature: 0.65,
        responseMimeType: 'application/json'
      }
    })
  });
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Gemini HTTP ${res.status}: ${errText.slice(0, 350)}`);
  }
  const data = await res.json();
  const raw =
    data?.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('') || '';
  if (!raw) throw new Error('Gemini returned empty text.');
  const draft = JSON.parse(raw);

  const slug = safeSlug(draft.slug || draft.title);
  const blogUrl = `${siteUrl}/blog/${slug}`;
  const replaceUrl = (s) => String(s || '').replace(/\{\{BLOG_URL\}\}/g, blogUrl);

  const finalTools = Array.isArray(draft.relatedTools)
    ? draft.relatedTools.filter((r) => validRoutes.has(r))
    : pickedTool
      ? [pickedTool.route]
      : [];

  const post = {
    title: draft.title || topic,
    slug,
    date: new Date().toISOString().slice(0, 10),
    updated: new Date().toISOString().slice(0, 10),
    description: draft.description || '',
    category: draft.category || 'Tech News',
    status: 'draft',
    readMinutes: Number(draft.readMinutes) || 4,
    relatedTools: finalTools,
    sourceUrl: url || '',
    body: String(draft.markdownBody || '').trim(),
    bucket: 'draft'
  };

  const xPack = {
    mainPost: String(draft.xMainPost || '').trim(),
    replyLink: replaceUrl(draft.xReplyLink),
    thread: Array.isArray(draft.xThread) ? draft.xThread.map(replaceUrl) : [],
    buildInPublic: String(draft.xBuildInPublic || '').trim(),
    postedAt: null,
    postedUrl: null
  };

  fs.mkdirSync(DRAFTS_DIR, { recursive: true });
  fs.writeFileSync(path.join(DRAFTS_DIR, `${slug}.md`), serializeMarkdown(post), 'utf8');
  saveXPack(slug, xPack);
  if (url) recordUsedSource(url, slug, post.title);
  return { ...post, xPack };
}

// --- Pure Node OAuth 1.0a signer for direct X API v2 posting ---
function rfc3986(str) {
  return encodeURIComponent(str).replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
}

function buildOAuthHeader({ method, url, consumerKey, consumerSecret, token, tokenSecret }) {
  const oauth = {
    oauth_consumer_key: consumerKey,
    oauth_nonce: crypto.randomBytes(16).toString('hex'),
    oauth_signature_method: 'HMAC-SHA1',
    oauth_timestamp: String(Math.floor(Date.now() / 1000)),
    oauth_token: token,
    oauth_version: '1.0'
  };
  const paramString = Object.keys(oauth)
    .sort()
    .map((k) => `${rfc3986(k)}=${rfc3986(oauth[k])}`)
    .join('&');
  const baseString = `${method.toUpperCase()}&${rfc3986(url)}&${rfc3986(paramString)}`;
  const signingKey = `${rfc3986(consumerSecret)}&${rfc3986(tokenSecret)}`;
  oauth.oauth_signature = crypto
    .createHmac('sha1', signingKey)
    .update(baseString)
    .digest('base64');

  const headerParts = Object.keys(oauth)
    .sort()
    .map((k) => `${rfc3986(k)}="${rfc3986(oauth[k])}"`)
    .join(', ');
  return `OAuth ${headerParts}`;
}

async function postSingleTweet(text, replyToId) {
  const consumerKey = getEnvVal('X_API_KEY');
  const consumerSecret = getEnvVal('X_API_SECRET');
  const token = getEnvVal('X_ACCESS_TOKEN');
  const tokenSecret = getEnvVal('X_ACCESS_TOKEN_SECRET');

  if (!consumerKey || !consumerSecret || !token || !tokenSecret) {
    throw new Error(
      'X API OAuth 1.0a credentials are incomplete. Fill all 4 X keys in Settings (or use the one-click X Composer).'
    );
  }

  const endpoint = 'https://api.x.com/2/tweets';
  const body = replyToId
    ? { text, reply: { in_reply_to_tweet_id: replyToId } }
    : { text };

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: {
      Authorization: buildOAuthHeader({
        method: 'POST',
        url: endpoint,
        consumerKey,
        consumerSecret,
        token,
        tokenSecret
      }),
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(body)
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data?.data?.id) {
    throw new Error(`X API HTTP ${res.status}: ${JSON.stringify(data).slice(0, 300)}`);
  }
  return data.data;
}

async function postAlignedToX({ mainPost, replyLink }) {
  const main = String(mainPost || '').trim();
  const reply = String(replyLink || '').trim();
  if (!main) throw new Error('Main post text cannot be empty.');
  const mainTweet = await postSingleTweet(main);
  let replyTweet = null;
  if (reply) {
    replyTweet = await postSingleTweet(reply, mainTweet.id);
  }
  return {
    mainTweet,
    replyTweet,
    url: `https://x.com/i/web/status/${mainTweet.id}`
  };
}

// --- HTTP helpers ---
function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 2_000_000) reject(new Error('Body too large.'));
    });
    req.on('end', () => {
      if (!raw) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(new Error('Invalid JSON body.'));
      }
    });
    req.on('error', reject);
  });
}

function sendJson(res, status, payload) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store'
  });
  res.end(JSON.stringify(payload));
}

function isAllowedOrigin(req) {
  const origin = req.headers.origin;
  if (!origin) return true;
  return (
    origin === `http://127.0.0.1:${PORT}` ||
    origin === `http://localhost:${PORT}`
  );
}

const server = http.createServer(async (req, res) => {
  try {
    if (!isAllowedOrigin(req)) {
      return sendJson(res, 403, { error: 'Forbidden origin (local admin only).' });
    }

    const reqUrl = new URL(req.url || '/', `http://${HOST}:${PORT}`);
    const pathname = reqUrl.pathname;

    // Serve UI
    if (req.method === 'GET' && pathname === '/') {
      const html = fs.readFileSync(UI_PATH, 'utf8');
      res.writeHead(200, {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-store'
      });
      res.end(html);
      return;
    }

    // Settings (masked secrets!)
    if (req.method === 'GET' && pathname === '/api/settings') {
      const env = readEnvMap();
      const masked = {};
      const configured = {};
      for (const key of MANAGED_ENV_KEYS) {
        const val = env[key] || process.env[key] || '';
        const isPublic = key === 'GEMINI_MODEL' || key === 'SITE_URL';
        masked[key] = isPublic ? val : maskSecret(val);
        configured[key] = Boolean(val);
      }
      return sendJson(res, 200, {
        masked,
        configured,
        defaults: {
          GEMINI_MODEL: 'gemini-2.5-flash',
          SITE_URL: 'https://gettools.tech'
        },
        envPath: '.env.local'
      });
    }

    if (req.method === 'POST' && pathname === '/api/settings') {
      const body = await readJsonBody(req);
      const updates = {};
      for (const key of MANAGED_ENV_KEYS) {
        if (typeof body[key] === 'string' && body[key].trim() !== '') {
          // Ignore masked placeholders if UI re-submitted untouched field
          if (body[key].includes('••••')) continue;
          updates[key] = body[key].trim();
        }
      }
      writeEnvUpdates(updates);
      return sendJson(res, 200, {
        ok: true,
        updatedKeys: Object.keys(updates)
      });
    }

    if (req.method === 'GET' && pathname === '/api/catalog') {
      return sendJson(res, 200, { tools: getCatalog() });
    }

    if (req.method === 'GET' && pathname === '/api/posts') {
      const studioState = readStudioState();
      return sendJson(res, 200, {
        posts: listAllPosts(),
        usedSources: studioState.usedSources
      });
    }

    if (req.method === 'GET' && pathname === '/api/news') {
      const q = reqUrl.searchParams.get('q') || 'developer tools javascript AI';
      const source = reqUrl.searchParams.get('source') || 'auto';
      const result = await fetchTechNews({ query: q, source });
      return sendJson(res, 200, result);
    }

    if (req.method === 'POST' && pathname === '/api/generate') {
      const body = await readJsonBody(req);
      if (!body.topic) return sendJson(res, 400, { error: 'Topic is required.' });
      const created = await generateWithGemini(body);
      return sendJson(res, 200, { post: created });
    }

    if (req.method === 'POST' && pathname === '/api/posts/save') {
      const body = await readJsonBody(req);
      const slug = safeSlug(body.slug || body.title);
      const targetBucket = body.bucket === 'published' ? 'published' : 'draft';
      const post = {
        title: String(body.title || slug).trim(),
        slug,
        date: body.date || new Date().toISOString().slice(0, 10),
        description: String(body.description || '').trim(),
        category: String(body.category || 'Dev Tips').trim(),
        status: targetBucket,
        readMinutes: Number(body.readMinutes) || 4,
        relatedTools: Array.isArray(body.relatedTools) ? body.relatedTools : [],
        sourceUrl: String(body.sourceUrl || '').trim(),
        body: String(body.body || '').trim()
      };

      const targetDir = targetBucket === 'published' ? BLOG_DIR : DRAFTS_DIR;
      const otherDir = targetBucket === 'published' ? DRAFTS_DIR : BLOG_DIR;
      fs.mkdirSync(targetDir, { recursive: true });
      fs.writeFileSync(path.join(targetDir, `${slug}.md`), serializeMarkdown(post), 'utf8');

      const oldOther = path.join(otherDir, `${slug}.md`);
      if (fs.existsSync(oldOther)) fs.unlinkSync(oldOther);

      if (body.xPack) {
        const existingXFile = path.join(X_DRAFTS_DIR, `${slug}.json`);
        let prevX = {};
        if (fs.existsSync(existingXFile)) {
          try { prevX = JSON.parse(fs.readFileSync(existingXFile, 'utf8')); } catch {}
        }
        saveXPack(slug, {
          ...prevX,
          ...body.xPack,
          postedAt: body.xPack.postedAt ?? prevX.postedAt ?? null,
          postedUrl: body.xPack.postedUrl ?? prevX.postedUrl ?? null
        });
      }
      if (post.sourceUrl) recordUsedSource(post.sourceUrl, slug, post.title);

      return sendJson(res, 200, {
        ok: true,
        post: { ...post, bucket: targetBucket, xPack: body.xPack || null }
      });
    }

    if (req.method === 'POST' && pathname === '/api/posts/delete') {
      const body = await readJsonBody(req);
      const slug = safeSlug(body.slug);
      const draftFile = path.join(DRAFTS_DIR, `${slug}.md`);
      const pubFile = path.join(BLOG_DIR, `${slug}.md`);
      if (fs.existsSync(draftFile)) fs.unlinkSync(draftFile);
      if (body.includePublished && fs.existsSync(pubFile)) fs.unlinkSync(pubFile);
      return sendJson(res, 200, { ok: true });
    }

    if (req.method === 'POST' && pathname === '/api/x/post') {
      const body = await readJsonBody(req);
      const slug = body.slug ? safeSlug(body.slug) : null;
      if (slug) {
        const xFile = path.join(X_DRAFTS_DIR, `${slug}.json`);
        if (fs.existsSync(xFile)) {
          try {
            const existing = JSON.parse(fs.readFileSync(xFile, 'utf8'));
            if (existing.postedAt) {
              return sendJson(res, 409, {
                error: 'One blog, one X post rule: this article was already posted to X.',
                postedAt: existing.postedAt,
                postedUrl: existing.postedUrl
              });
            }
          } catch {}
        }
      }
      const posted = await postAlignedToX({
        mainPost: body.mainPost,
        replyLink: body.replyLink
      });
      if (slug) {
        const xFile = path.join(X_DRAFTS_DIR, `${slug}.json`);
        let existing = {};
        if (fs.existsSync(xFile)) {
          try { existing = JSON.parse(fs.readFileSync(xFile, 'utf8')); } catch {}
        }
        const updatedPack = {
          ...existing,
          mainPost: body.mainPost,
          replyLink: body.replyLink,
          postedAt: new Date().toISOString(),
          postedUrl: posted.url
        };
        saveXPack(slug, updatedPack);
      }
      return sendJson(res, 200, { ok: true, ...posted, postedAt: new Date().toISOString() });
    }

    if (req.method === 'POST' && pathname === '/api/x/mark-posted') {
      const body = await readJsonBody(req);
      const slug = safeSlug(body.slug);
      const xFile = path.join(X_DRAFTS_DIR, `${slug}.json`);
      let existing = {};
      if (fs.existsSync(xFile)) {
        try { existing = JSON.parse(fs.readFileSync(xFile, 'utf8')); } catch {}
      }
      const postedAt = existing.postedAt || new Date().toISOString();
      const updatedPack = {
        ...existing,
        mainPost: body.mainPost ?? existing.mainPost ?? '',
        replyLink: body.replyLink ?? existing.replyLink ?? '',
        postedAt,
        postedUrl: body.postedUrl || existing.postedUrl || null
      };
      saveXPack(slug, updatedPack);
      return sendJson(res, 200, { ok: true, xPack: updatedPack });
    }

    if (req.method === 'POST' && pathname === '/api/rebuild-sitemap') {
      execFile('node', ['scripts/generate-sitemap.mjs'], { cwd: ROOT }, (err, stdout, stderr) => {
        if (err) return sendJson(res, 500, { error: stderr || err.message });
        return sendJson(res, 200, { ok: true, output: stdout.trim() });
      });
      return;
    }

    return sendJson(res, 404, { error: 'Not found' });
  } catch (err) {
    return sendJson(res, err?.statusCode || 500, {
      error: err instanceof Error ? err.message : String(err)
    });
  }
});

server.listen(PORT, HOST, () => {
  console.log('');
  console.log(`  GetTools Private Admin Studio running at http://${HOST}:${PORT}`);
  console.log('  Local-only (never deployed to Cloudflare or included in dist/).');
  console.log('  API keys stay strictly in your gitignored .env.local file.');
  console.log('');
});
