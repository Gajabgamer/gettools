export interface BlogPostFrontmatter {
  title: string;
  slug: string;
  date: string;
  updated: string;
  description: string;
  category: string;
  status: 'draft' | 'published';
  readMinutes: number;
  relatedTools: string[];
  sourceUrl?: string;
  cover?: string;
  coverAlt?: string;
  coverCredit?:
    | { kind: 'cc0'; creator: string; source: string }
    | { kind: 'ai' };
  revision?: string;
}

export interface BlogPost extends BlogPostFrontmatter {
  body: string;
}

// Only loads top-level published markdown files (src/content/blog/drafts/* is excluded).
const RAW_POSTS = import.meta.glob('../content/blog/*.md', {
  query: '?raw',
  import: 'default',
  eager: true
}) as Record<string, string>;

function unquote(value: string): string {
  const trimmed = value.trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    try {
      if (trimmed.startsWith('"')) return JSON.parse(trimmed);
      return trimmed.slice(1, -1);
    } catch {
      return trimmed.slice(1, -1);
    }
  }
  return trimmed;
}

function parseFrontmatter(raw: string, fallbackSlug: string): BlogPost {
  const match = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!match) {
    return {
      title: fallbackSlug,
      slug: fallbackSlug,
      date: '',
      updated: '',
      description: '',
      category: 'Dev Tips',
      status: 'published',
      readMinutes: 3,
      relatedTools: [],
      body: raw.trim()
    };
  }

  const [, fmBlock, body] = match;
  const meta: Record<string, string> = {};
  for (const line of fmBlock.split(/\r?\n/)) {
    const colon = line.indexOf(':');
    if (colon === -1) continue;
    const key = line.slice(0, colon).trim();
    const val = line.slice(colon + 1).trim();
    if (key) meta[key] = val;
  }

  let relatedTools: string[] = [];
  if (meta.relatedTools) {
    try {
      const parsed = JSON.parse(meta.relatedTools);
      if (Array.isArray(parsed)) {
        relatedTools = parsed.filter((v): v is string => typeof v === 'string');
      }
    } catch {
      relatedTools = [];
    }
  }

  const statusRaw = unquote(meta.status || 'published');
  const status: 'draft' | 'published' =
    statusRaw === 'draft' ? 'draft' : 'published';

  return {
    title: unquote(meta.title || fallbackSlug),
    slug: unquote(meta.slug || fallbackSlug),
    date: unquote(meta.date || ''),
    updated: unquote(meta.updated || meta.date || ''),
    description: unquote(meta.description || ''),
    category: unquote(meta.category || 'Dev Tips'),
    status,
    readMinutes: Number(meta.readMinutes) || 4,
    relatedTools,
    cover: unquote(meta.cover || '') || '/images/journal/browser.jpg',
    coverAlt: unquote(meta.coverAlt || ''),
    sourceUrl: unquote(meta.sourceUrl || '') || undefined,
    body: body.replace(/<!--[\s\S]*?-->/g, '').trim()
  };
}

export const BLOG_POSTS: BlogPost[] = Object.entries(RAW_POSTS)
  .map(([filePath, raw]) => {
    const fileName = filePath.split('/').pop() || 'post.md';
    const fallbackSlug = fileName.replace(/\.md$/, '');
    return parseFrontmatter(raw, fallbackSlug);
  })
  .filter((post) => post.status === 'published')
  .sort((a, b) => (b.date || '').localeCompare(a.date || ''));

export function getBlogPostBySlug(slug: string): BlogPost | undefined {
  return BLOG_POSTS.find((post) => post.slug === slug);
}

export function formatBlogDate(dateStr: string): string {
  if (!dateStr) return '';
  const d = new Date(`${dateStr}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC'
  });
}
