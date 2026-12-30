import { useEffect, useState } from 'react';
import { BLOG_POSTS, BlogPost } from './blog';
type Catalog = { posts: BlogPost[]; article?: BlogPost };
const initial = JSON.parse(
  document.getElementById('journal-data')?.textContent || 'null'
) as Catalog | null;
let pending: Promise<Catalog> | undefined,
  last = 0;
function catalog() {
  if (!pending || Date.now() - last > 30000) {
    last = Date.now();
    pending = fetch('/api/blog')
      .then(async (r) => {
        if (!r.ok) throw Error();
        const data = await r.json();
        if (!Array.isArray(data?.posts)) throw Error();
        return data;
      })
      .catch((e) => {
        pending = undefined;
        throw e;
      });
  }
  return pending;
}
export function mergePosts(live: BlogPost[]) {
  const map = new Map(BLOG_POSTS.map((p) => [p.slug, p]));
  for (const item of live) map.set(item.slug, item);
  return [...map.values()].sort(
    (a, b) =>
      b.date.localeCompare(a.date) ||
      (b.revision || '').localeCompare(a.revision || '')
  );
}
export function useJournal(slug?: string) {
  const [data, set] = useState<Catalog | null>(initial);
  const [attempt, again] = useState(0);
  const [missing, markMissing] = useState(false);
  const [failed, fail] = useState(false);
  useEffect(() => {
    let active = true;
    fail(false);
    markMissing(false);
    (slug
      ? fetch('/api/blog/' + slug).then((r) => {
          if (r.status === 404) return { posts: [], article: undefined };
          if (!r.ok) throw Error();
          return r.json();
        })
      : catalog()
    )
      .then((next) => {
        if (active) {
          set(next);
          if (slug && !next.article && !BLOG_POSTS.some((p) => p.slug === slug))
            markMissing(true);
        }
      })
      .catch(() => {
        if (active) fail(true);
      });
    return () => {
      active = false;
    };
  }, [slug, attempt]);
  const posts = mergePosts(data?.posts || []);
  const post =
    data?.article?.slug === slug
      ? data?.article
      : posts.find((p) => p.slug === slug);
  return {
    posts,
    post: post?.body ? post : undefined,
    failed,
    missing,
    retry: () => {
      pending = undefined;
      again((x) => x + 1);
    }
  };
}
