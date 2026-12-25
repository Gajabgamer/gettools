import art from '../src/data/covers.json';
const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const site = 'https://toolso.me';
const recents = (sql, stage) =>
  sql
    .exec('SELECT meta FROM journal WHERE stage=? ORDER BY updated DESC', stage)
    .toArray()
    .map((x) => JSON.parse(x.meta));
function read(sql, stage, slug) {
  const item = sql
    .exec('SELECT meta,body FROM journal WHERE stage=? AND slug=?', stage, slug)
    .toArray()[0];
  return item ? { ...JSON.parse(item.meta), body: item.body } : null;
}
function init(sql) {
  sql.exec(
    'CREATE TABLE IF NOT EXISTS journal (stage TEXT,slug TEXT,meta TEXT,body TEXT,picture TEXT,updated TEXT,PRIMARY KEY(stage,slug))'
  );
}
export function publicContent(request, store) {
  const { sql } = store;
  init(sql);
  const params = new URL(request.url).searchParams;
  const slug = params.get('slug') || '';
  if (params.has('image')) {
    const image = sql
      .exec(
        "SELECT picture FROM journal WHERE stage='published' AND slug=?",
        slug
      )
      .toArray()[0]?.picture;
    if (!image) return new Response(null, { status: 404 });
    return new Response(
      Uint8Array.from(atob(image), (ch) => ch.charCodeAt(0)),
      {
        headers: {
          'Content-Type': 'image/webp',
          'X-Content-Type-Options': 'nosniff',
          'Cache-Control': 'public,max-age=300'
        }
      }
    );
  }
  return Response.json({
    posts: recents(sql, 'published'),
    article: slug ? read(sql, 'published', slug) : null
  });
}
async function submit(env, sql, scope) {
  const key = '903d7385e1739c4ef741636fa53c75ca';
  const keyLocation = site + '/' + key + '.txt';
  const xml = await (await env.ASSETS.fetch(site + '/sitemap.xml')).text();
  const urls = new Set(
    [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)]
      .map((x) => x[1])
      .filter((x) => x.startsWith(site + '/'))
  );
  for (const post of recents(sql, 'published'))
    urls.add(site + '/blog/' + post.slug);
  const urlList =
    scope === 'sitemap' ? [...urls] : [site + '/blog/' + scope, site + '/blog'];
  if (!urlList.length || urlList.some((x) => !urls.has(x)))
    throw Error('Publish the article before requesting indexing.');
  if ((await (await env.ASSETS.fetch(keyLocation)).text()).trim() !== key)
    throw Error('The IndexNow key file is missing.');
  const r = await fetch('https://api.indexnow.org/indexnow', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ host: 'toolso.me', key, keyLocation, urlList })
  });
  if (![200, 202].includes(r.status))
    throw Error('IndexNow returned HTTP ' + r.status + '. Try again later.');
  return { submitted: urlList.length, status: r.status };
}
export async function edit(body, store, env, reply) {
  const { sql } = store;
  init(sql);
  const bad = (message, status = 400) => reply({ error: message }, status);
  const { action, slug } = body;
  if (action === 'studio.list')
    return reply({
      drafts: recents(sql, 'draft'),
      published: recents(sql, 'published'),
      lastIndex: store.kv.get('lastIndex')
    });
  if (action === 'studio.assist') {
    const idea = String(body.idea || '')
      .trim()
      .slice(0, 3200);
    if (!idea) return bad('Add a topic or an observation.');
    const day = new Date().toISOString().slice(0, 10);
    const quota = store.kv.get('writing') || {};
    const used = quota.day === day ? quota.used : 0;
    if (used >= 12)
      return bad('Daily limit reached. You can still use the outline builder.');
    store.kv.put('writing', { day, used: used + 1 });
    try {
      const answer = await env.AI.run(
        '@cf/meta/llama-3.3-70b-instruct-fp8-fast',
        {
          messages: [
            {
              role: 'system',
              content:
                'Write an original practical article for the Toolso.me blog in clear, specific English. Return only the article body in Markdown with ## sections. No headline or preamble. Begin with a recognizable problem. Include a small worked example using fictional sample data, one tradeoff, a test the reader can run and a checklist. Use only facts from the supplied notes. Never fabricate personal experience, test results, citations, links, product features or statistics. Place [VERIFY] beside uncertain claims. Never reproduce an existing article. Aim for 350 to 500 words.'
            },
            { role: 'user', content: idea }
          ],
          max_tokens: 1150,
          temperature: 0.55
        }
      );
      const suggestion =
        answer.response || answer.choices?.[0]?.message?.content;
      if (
        typeof suggestion !== 'string' ||
        !suggestion.trim() ||
        answer.usage?.completion_tokens >= 1150
      )
        return bad('Try a narrower topic or use the outline builder.');
      return reply({ suggestion });
    } catch {
      return bad(
        'Writing assistance is unavailable. Your draft is safe. Try the outline builder.',
        503
      );
    }
  }
  if (typeof slug !== 'string' || slug.length > 105 || !slugPattern.test(slug))
    return bad('Use a short URL with lowercase words separated by hyphens.');
  if (action === 'studio.index') {
    try {
      const result = {
        ...(await submit(env, sql, slug)),
        at: new Date().toISOString(),
        scope: slug
      };
      store.kv.put('lastIndex', result);
      return reply(result);
    } catch (e) {
      return bad(e.message, 502);
    }
  }
  if (action === 'studio.open') {
    const stage = body.draft ? 'draft' : 'published';
    const post = read(sql, stage, slug);
    if (!post) return bad('Article unavailable.', 404);
    const data = sql
      .exec('SELECT picture FROM journal WHERE stage=? AND slug=?', stage, slug)
      .toArray()[0].picture;
    return reply({
      post,
      picture: data ? 'data:image/webp;base64,' + data : ''
    });
  }
  if (!['studio.save', 'studio.publish'].includes(action))
    return bad('Invalid request.');
  if (slug === 'sitemap') return bad('Choose a different URL slug.');
  const live = read(sql, 'published', slug);
  const draft = read(sql, 'draft', slug);
  if ((draft?.revision || live?.revision || '') !== (body.revision || ''))
    return bad(
      'Another copy was saved. Copy your changes and reopen the latest version.',
      409
    );
  const publish = action === 'studio.publish';
  const clean = (key) =>
    typeof body[key] === 'string' ? body[key].trim() : '';
  const title = clean('title'),
    description = clean('description'),
    category = clean('category'),
    markdown = clean('body'),
    coverAlt = clean('coverAlt'),
    sourceUrl = clean('sourceUrl');
  if (
    !title ||
    title.length > 140 ||
    description.length > 350 ||
    category.length > 36 ||
    markdown.length > 60000 ||
    coverAlt.length > 200 ||
    sourceUrl.length > 900
  )
    return bad('Check the title and field lengths.');
  if (sourceUrl && !/^https:\/\/[^\s]+$/i.test(sourceUrl))
    return bad('Use a complete HTTPS source link.');
  if (
    publish &&
    (!category ||
      !description ||
      !markdown ||
      !coverAlt ||
      /\[(?:VERIFY|TODO|ADD|INSERT)\b/i.test(markdown))
  )
    return bad(
      'Complete the article, cover description and all marked checks before publishing.'
    );
  const updated = new Date().toISOString(),
    today = updated.slice(0, 10);
  const picture = clean('picture').replace(/^data:image\/webp;base64,/, '');
  if (
    picture &&
    (picture.length > 570000 ||
      !/^UklGR[A-Za-z0-9+/]+={0,2}$/.test(picture) ||
      atob(picture.slice(0, 16)).slice(8) !== 'WEBP')
  )
    return bad('Choose a smaller WebP cover.');
  const cover = picture
    ? '/blog-covers/' + slug + '.webp?v=' + Date.now()
    : clean('cover');
  if (
    !picture &&
    !Object.keys(art).some((k) => cover === '/images/journal/' + k + '.jpg')
  )
    return bad('Choose a cover.');
  const relatedTools = Array.isArray(body.relatedTools)
    ? body.relatedTools
        .filter(
          (t) =>
            typeof t === 'string' &&
            /^\/[a-z0-9/-]+$/.test(t) &&
            !t.startsWith('//')
        )
        .slice(0, 5)
    : [];
  const meta = {
    title,
    slug,
    description,
    category,
    updated: today,
    date:
      live?.date ||
      (/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(body.date) && body.date <= today
        ? body.date
        : publish
          ? today
          : ''),
    sourceUrl,
    cover,
    coverAlt,
    relatedTools,
    revision: updated,
    status: publish ? 'published' : 'draft',
    readMinutes: Math.max(1, Math.ceil(markdown.split(/\s+/).length / 220))
  };
  store.transactionSync(() => {
    sql.exec(
      'INSERT OR REPLACE INTO journal VALUES(?,?,?,?,?,?)',
      meta.status,
      slug,
      JSON.stringify(meta),
      markdown,
      picture,
      updated
    );
    if (publish)
      sql.exec("DELETE FROM journal WHERE stage='draft' AND slug=?", slug);
  });
  return reply({ post: { ...meta, body: markdown } });
}
