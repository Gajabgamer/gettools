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
      .then((r) => (r.ok ? r.json() : { posts: [] }))
      .catch(() => ({ posts: [] }));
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
  const [failed, fail] = useState(false);
  useEffect(() => {
    let active = true;
    fail(false);
    (slug
      ? fetch('/api/blog/' + slug).then((r) => {
          if (!r.ok) throw Error();
          return r.json();
        })
      : catalog()
    )
      .then((next) => {
        if (active) {
          set(next);
          if (slug && !next.article && !BLOG_POSTS.some((p) => p.slug === slug))
            fail(true);
        }
      })
      .catch(() => {
        if (active) fail(true);
      });
    return () => {
      active = false;
    };
  }, [slug]);
  const posts = mergePosts(data?.posts || []);
  const post =
    data?.article?.slug === slug
      ? data?.article
      : posts.find((p) => p.slug === slug);
  return { posts, post: post?.body ? post : undefined, failed };
}
