import { marked } from 'marked';
const base = 'https://toolso.me';
const escape = (s) =>
  String(s)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
const json = (o) => JSON.stringify(o).replaceAll('<', '\\u003c');
// Only generate a small allowlist of HTML elements in crawler-facing Markdown.
function render(tokens) {
  return tokens
    .map((t) => {
      const inner = () => (t.tokens ? render(t.tokens) : escape(t.text || ''));
      switch (t.type) {
        case 'heading':
          return (
            '<h' +
            Math.max(2, t.depth) +
            '>' +
            inner() +
            '</h' +
            Math.max(2, t.depth) +
            '>'
          );
        case 'paragraph':
          return '<p>' + inner() + '</p>';
        case 'strong':
        case 'em':
        case 'blockquote':
          return '<' + t.type + '>' + inner() + '</' + t.type + '>';
        case 'codespan':
          return '<code>' + escape(t.text) + '</code>';
        case 'code':
          return '<pre><code>' + escape(t.text) + '</code></pre>';
        case 'list': {
          const tag = t.ordered ? 'ol' : 'ul';
          return (
            '<' +
            tag +
            '>' +
            t.items.map((i) => '<li>' + render(i.tokens) + '</li>').join('') +
            '</' +
            tag +
            '>'
          );
        }
        case 'link':
          return /^(https?:\/\/|\/(?!\/)|#)/i.test(t.href)
            ? '<a href="' + escape(t.href) + '">' + inner() + '</a>'
            : inner();
        case 'hr':
          return '<hr>';
        case 'br':
          return '<br>';
        case 'text':
          return inner();
        default:
          return escape(t.raw || '');
      }
    })
    .join('');
}
export async function journal(request, env, stub) {
  const url = new URL(request.url);
  const path = url.pathname;
  const image = path.startsWith('/blog-covers/');
  const api = path.startsWith('/api/blog');
  const slug =
    path.match(/^\/(?:api\/)?blog\/([a-z0-9-]+)$/)?.[1] ||
    path.match(/^\/blog-covers\/([a-z0-9-]+)\.webp$/)?.[1] ||
    '';
  const data = await stub.fetch(
    'https://clip.internal/internal/journal?slug=' +
      slug +
      (image ? '&image=1' : '')
  );
  if (image) return data;
  if (!data.ok) throw Error('Unable to read posts');
  const catalog = await data.json();
  const { article: p, posts } = catalog;
  if (api)
    return Response.json(catalog, {
      headers: {
        'Cache-Control': 'public,max-age=0,must-revalidate',
        'X-Robots-Tag': 'noindex'
      }
    });
  if (!posts.length || (!p && slug)) return null;
  if (path === '/sitemap.xml') {
    const raw = await (await env.ASSETS.fetch(base + '/sitemap.xml')).text();
    const extra = posts
      .filter((x) => !raw.includes('/blog/' + x.slug + '</loc>'))
      .map(
        (x) =>
          '<url><loc>' +
          base +
          '/blog/' +
          x.slug +
          '</loc><lastmod>' +
          x.updated +
          '</lastmod></url>'
      )
      .join('\n');
    return new Response(raw.replace('</urlset>', extra + '</urlset>'), {
      headers: {
        'Content-Type': 'application/xml',
        'Cache-Control': 'no-cache'
      }
    });
  }
  const page = await env.ASSETS.fetch(base + '/blog');
  if (!page.ok) return null;
  const rewrite = new HTMLRewriter().on('head', {
    element(el) {
      el.append(
        '<script id="journal-data" type="application/json">' +
          json(catalog) +
          '</script>',
        { html: true }
      );
    }
  });
  if (!p) {
    rewrite.on('#root main', {
      element(el) {
        el.prepend(
          '<section><h2>Recently published</h2>' +
            posts
              .map(
                (x) =>
                  '<a href="/blog/' + x.slug + '">' + escape(x.title) + '</a>'
              )
              .join(' · ') +
            '</section>',
          { html: true }
        );
      }
    });
  } else {
    const canonical = base + '/blog/' + slug;
    const heading = p.title + ' | Toolso.me Blog';
    rewrite
      .on('title', {
        element(el) {
          el.setInnerContent(heading);
        }
      })
      .on('meta[name="description"],meta[property="og:description"]', {
        element(el) {
          el.setAttribute('content', p.description);
        }
      })
      .on('meta[property="og:title"]', {
        element(el) {
          el.setAttribute('content', heading);
        }
      })
      .on('meta[property="og:type"]', {
        element(el) {
          el.setAttribute('content', 'article');
        }
      })
      .on('link[rel="canonical"]', {
        element(el) {
          el.setAttribute('href', canonical);
        }
      })
      .on('script[type="application/ld+json"]', {
        element(el) {
          el.setInnerContent(
            json({
              '@context': 'https://schema.org',
              '@type': 'Article',
              headline: p.title,
              description: p.description,
              datePublished: p.date,
              dateModified: p.updated,
              url: canonical,
              image: base + p.cover,
              author: {
                '@type': 'Organization',
                name: 'Toolso.me',
                url: base + '/about'
              }
            }),
            { html: true }
          );
        }
      })
      .on('head', {
        element(el) {
          el.append(
            '<meta property="og:image" data-react-helmet="true" content="' +
              escape(base + p.cover) +
              '"><meta name="twitter:card" data-react-helmet="true" content="summary_large_image">',
            { html: true }
          );
        }
      })
      .on('#root main', {
        element(el) {
          el.setInnerContent(
            '<a href="/blog">Blog</a><h1>' +
              escape(p.title) +
              '</h1><p>' +
              escape(p.description) +
              '</p><img style="width:100%;aspect-ratio:1200/690;object-fit:cover" src="' +
              escape(p.cover) +
              '" alt="' +
              escape(p.coverAlt) +
              '">' +
              (p.coverCredit?.kind === 'cc0'
                ? '<small>Photo by <a href="' +
                  escape(p.coverCredit.source) +
                  '">' +
                  escape(p.coverCredit.creator) +
                  '</a> · CC0 · cropped</small>'
                : p.coverCredit?.kind === 'ai'
                  ? '<small>Illustration generated with FLUX.1 Schnell</small>'
                  : '') +
              '<article>' +
              render(marked.lexer(p.body)) +
              '</article>',
            { html: true }
          );
        }
      });
  }
  const result = rewrite.transform(page);
  for (const key of ['etag', 'last-modified', 'content-length'])
    result.headers.delete(key);
  result.headers.set('Cache-Control', 'no-cache');
  return result;
}
