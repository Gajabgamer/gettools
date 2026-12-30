import { withActivity } from './components/experience/activity';
import { News, CoverTools, Share, Story } from './EditorialTools';
import { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  Chip,
  Divider,
  LinearProgress,
  MenuItem,
  Stack,
  TextField,
  Typography
} from '@mui/material';
import { marked } from 'marked';
import DOMPurify from 'dompurify';
import { BLOG_POSTS, BlogPost } from './data/blog';
import { mergePosts } from './data/useJournal';
import art from './data/covers.json';

import { USE_CASES } from './data/useCases';

const ideas = [
  [
    'How to keep leading zeros when opening a CSV',
    'Data',
    'tables',
    'Compare 00123 and 123 as text and numbers. Include the import setting and a row readers can copy.',
    '/csv/change-csv-separator'
  ],
  [
    'Why a signature looks blurry after you resize it',
    'Workflows',
    'photos',
    'Use a made-up signature. Compare cropping the white margins before and after resizing. Record both file sizes.',
    '/image-generic/resize'
  ],
  [
    'Which pages should you remove before merging a PDF?',
    'Workflows',
    'browser',
    'Build a sample packet with a repeated title page. Show the page order before and after the merge.',
    '/pdf/merge-pdf'
  ],
  [
    'A practical test for a disappearing clipboard link',
    'Engineering',
    'transfer',
    'Send a harmless test phrase. Check it in a second browser before and after expiry. Record the actual result.',
    '/online-clipboard'
  ],
  [
    'How to prepare a JSON bug report without real customer data',
    'Data',
    'code',
    'Make a three-field fictional payload. Replace identifiers while preserving the types that trigger the bug.',
    '/json/prettify'
  ],
  [
    'When two AI summaries disagree',
    'AI',
    'agents',
    'Run the same short public paragraph through two summaries. Compare omitted details with the original.',
    '/string/text-compare'
  ],
  [
    'How to check a spreadsheet before sending it to a team',
    'Workflows',
    'drive',
    'Use a fictional export with one broken row. Show how you identified and corrected it.',
    '/csv/find-incomplete-csv-records'
  ],
  ...USE_CASES.flatMap((page) =>
    page.faqs.map(({ question }) => [
      question,
      ['json', 'csv', 'time'].includes(page.category) ? 'Data' : 'Workflows',
      page.category === 'transfer'
        ? 'transfer'
        : page.category.startsWith('image')
          ? 'photos'
          : page.category === 'json'
            ? 'code'
            : 'browser',
      'Test this in ' +
        page.toolTitle +
        ' with one small sample and one edge case. Change just one setting. Record what you expected, what happened and how the reader can check it.',
      page.toolPath
    ])
  )
];
type Draft = BlogPost & { picture?: string };
type IndexReceipt = {
  scope: string;
  at: string;
  submitted: number;
  status: number;
};
const slugify = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .slice(0, 100)
    .replace(/^-|-$/g, '');
const blank = (): Draft => ({
  slug: '',
  title: '',
  description: '',
  category: 'Workflows',
  body: '',
  relatedTools: [],
  sourceUrl: '',
  cover: '/images/journal/browser.jpg',
  coverAlt: art.browser,
  date: '',
  updated: '',
  readMinutes: 1,
  status: 'draft'
});
const card = { p: { xs: 2, md: 3 }, borderRadius: 2.25, minWidth: 0 };
async function prepare(file: File) {
  if (
    !['image/jpeg', 'image/png', 'image/webp'].includes(file.type) ||
    file.size > 12 * 1024 * 1024
  )
    throw Error('Use a JPEG, PNG or WebP under 12 MB.');
  const img = await createImageBitmap(file);
  const canvas = document.createElement('canvas');
  canvas.width = 1200;
  canvas.height = 690;
  const c = canvas.getContext('2d')!;
  c.fillStyle = '#fff';
  c.fillRect(0, 0, 1200, 690);
  const ratio = Math.max(1200 / img.width, 690 / img.height);
  c.drawImage(
    img,
    (1200 - img.width * ratio) / 2,
    (690 - img.height * ratio) / 2,
    img.width * ratio,
    img.height * ratio
  );
  img.close();
  for (const q of [0.88, 0.75, 0.58, 0.42]) {
    const data = canvas.toDataURL('image/webp', q);
    if (data.startsWith('data:image/webp;') && data.length < 570000)
      return data;
  }
  throw Error('Choose a simpler image or a smaller crop.');
}
type Client = (
  action: string,
  inputs?: Record<string, unknown>
) => Promise<any>;
export default function Studio({ api }: { api: Client }) {
  const [post, setPost] = useState<Draft>(blank);
  const [drafts, saveList] = useState<BlogPost[]>([]);
  const [published, publishList] = useState<BlogPost[]>(BLOG_POSTS);
  const [receipt, record] = useState<IndexReceipt>();
  const [busy, wait] = useState(false);
  const [dirty, mark] = useState(false);
  const [error, fail] = useState('');
  const [notice, info] = useState('');
  const [notes, write] = useState('');
  const [suggestion, suggest] = useState('');
  const [preview, view] = useState(false);
  const [keyword, photoTerm] = useState('laptop');
  const [generation, reset] = useState(0);
  const [idea, select] = useState(0);
  const [scope, choose] = useState('sitemap');
  const [ready, loaded] = useState(false);
  const words = post.body.trim().split(/\s+/).filter(Boolean).length;
  function update(next: Partial<Draft>) {
    mark(true);
    setPost({ ...post, ...next });
    info('');
    fail('');
  }
  const run = useCallback(async (task: () => Promise<void>) => {
    wait(true);
    fail('');
    info('');
    try {
      await task();
    } catch (e) {
      fail(e instanceof Error ? e.message : 'Please retry.');
    } finally {
      wait(false);
    }
  }, []);
  const list = useCallback(async () => {
    const data = await api('studio.list');
    saveList(data.drafts);
    publishList(mergePosts(data.published));
    record(data.lastIndex);
    loaded(true);
  }, [api]);
  useEffect(() => {
    run(list);
  }, [run, list]);
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (dirty) {
        e.preventDefault();
        e.returnValue = true;
      }
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);
  const discard = () =>
    !dirty || confirm('Discard unsaved edits and open another article?');
  const open = (item: BlogPost) => {
    if (!discard()) return;
    run(async () => {
      const draft = drafts.find((d) => d.slug === item.slug);
      const next = draft || item;
      if (next.revision) {
        const data = await api('studio.open', {
          slug: item.slug,
          draft: !!draft
        });
        setPost({ ...data.post, picture: data.picture });
      } else setPost({ ...item });
      reset((v) => v + 1);
      photoTerm('laptop');
      write('');
      suggest('');
      view(false);
      mark(false);
      window.scrollTo(0, 0);
    });
  };
  const save = (publish: boolean) => {
    if (
      !post.revision &&
      !post.date &&
      [...published, ...drafts].some((p) => p.slug === post.slug)
    ) {
      fail(
        'That URL already exists. Open the existing story or choose a different URL.'
      );
      return;
    }
    if (
      publish &&
      !confirm(
        'Publish this version publicly at toolso.me/blog/' + post.slug + '?'
      )
    )
      return;
    run(async () => {
      const data = await api(publish ? 'studio.publish' : 'studio.save', {
        ...post
      });
      setPost({ ...data.post, picture: post.picture });
      mark(false);
      if (publish) choose(post.slug);
      info(
        publish
          ? 'Published. Open the article to review it, then submit it to IndexNow.'
          : 'Saved privately in Cloudflare.'
      );
      await list();
    });
  };
  const nextIdea = () => {
    const used = new Set([...published, ...drafts].map((p) => p.slug));
    const fresh = ideas
      .map((_, i) => i)
      .filter((i) => i !== idea && !used.has(slugify(ideas[i][0])));
    if (fresh.length) select(fresh[Math.floor(Math.random() * fresh.length)]);
    else
      info(
        'All current ideas are in use. Start a new post with your own topic.'
      );
  };
  const start = () => {
    if (!discard()) return;
    const [title, category, key, task, route] = ideas[idea];
    const used = [...drafts, ...published].find(
      (p) => p.slug === slugify(title)
    );
    if (used) {
      fail(
        'This idea already has a post. Open it in the library or choose another idea.'
      );
      return;
    }
    setPost({
      ...blank(),
      title,
      slug: slugify(title),
      category,
      cover: '/images/journal/' + key + '.jpg',
      coverAlt: art[key as keyof typeof art],
      relatedTools: [route],
      body:
        '[ADD the problem you encountered and who it affects.]\n\n## A small test\n\n[ADD your own example. ' +
        task +
        ']\n\n## What changed\n\n[ADD a before-and-after comparison and one limitation.]\n\n## Try it yourself\n\n[Open the tool](' +
        route +
        ') and [ADD a check the reader can repeat.]'
    });
    mark(true);
    reset((v) => v + 1);
    photoTerm(key === 'photos' ? 'camera' : 'laptop');
    write(task);
    suggest('');
    view(false);
    info(
      'Outline ready. Replace the bracketed prompts with your observations.'
    );
    fail('');
  };
  const generate = (story?: Story) => {
    if (!discard()) return;
    const [title, category, key, task, route] = ideas[idea];
    if (
      story &&
      [...drafts, ...published].some((p) => p.sourceUrl === story.url)
    )
      return fail('This story is already in the library.');
    run(async () => {
      const ideaText = story
        ? 'Headline for inspiration only: ' + story.title
        : title + '\n' + task;
      const data = await api('studio.assist', {
        mode: 'story',
        idea: ideaText
      });
      const slug = slugify(data.title) || 'new-story';
      const taken = new Set([...drafts, ...published].map((p) => p.slug));
      let candidate = slug;
      for (let n = 2; taken.has(candidate); n++) candidate = slug + '-' + n;
      const cover = story ? 'browser' : key;
      setPost({
        ...blank(),
        title: data.title,
        slug: candidate,
        description: data.description,
        body: data.suggestion,
        category: story ? 'Tech' : category,
        sourceUrl: story?.url || '',
        relatedTools: story ? [] : [route],
        cover: '/images/journal/' + cover + '.jpg',
        coverAlt: art[cover as keyof typeof art]
      });
      reset((v) => v + 1);
      photoTerm(data.keyword || 'laptop');
      write(ideaText);
      suggest('');
      view(false);
      mark(true);
      info(
        'Draft ready for review. Check facts and links, add your example and choose a cover. Save to keep it.'
      );
      document
        .getElementById('article-editor')
        ?.scrollIntoView({ block: 'start' });
    });
  };
  const field = (
    k: 'title' | 'category' | 'description' | 'sourceUrl' | 'coverAlt',
    label: string,
    maxLength: number
  ) => (
    <TextField
      fullWidth
      size="small"
      label={label}
      value={post[k] || ''}
      inputProps={{ maxLength }}
      multiline={k === 'description'}
      minRows={k === 'description' ? 2 : undefined}
      onChange={(e) =>
        update({
          [k]: e.target.value,
          ...(k === 'title' &&
          !post.revision &&
          !post.date &&
          (!post.slug || post.slug === slugify(post.title))
            ? { slug: slugify(e.target.value) }
            : {})
        })
      }
    />
  );
  const html = (value: string) =>
    DOMPurify.sanitize(marked.parse(value, { async: false }), {
      USE_PROFILES: { html: true },
      FORBID_TAGS: [
        'form',
        'input',
        'style',
        'iframe',
        'button',
        'img',
        'audio',
        'video'
      ],
      FORBID_ATTR: ['style', 'id', 'name']
    });
  const index = () => {
    if (
      confirm(
        'Notify IndexNow about ' +
          (scope === 'sitemap'
            ? 'every URL in the public sitemap'
            : scope + ' and the blog homepage') +
          '?'
      )
    )
      run(async () => {
        record(await api('studio.index', { slug: scope }));
        info(
          'IndexNow received the request. Search engines decide what to index.'
        );
      });
  };
  const message = error ? (
    <Alert severity="error">{error}</Alert>
  ) : notice ? (
    <Alert severity="success">{notice}</Alert>
  ) : null;
  return (
    <Stack spacing={2.5}>
      <Stack
        direction="row"
        alignItems="center"
        justifyContent="space-between"
        gap={1}
      >
        <Typography
          component="h1"
          variant="h4"
          sx={{ fontWeight: 750, fontSize: { xs: 24, sm: 34 } }}
        >
          Publishing studio
        </Typography>
        <Button
          variant="outlined"
          disabled={busy}
          onClick={() => open(blank())}
        >
          New post
        </Button>
      </Stack>
      {busy && <LinearProgress />}
      {message}
      <Box
        component="fieldset"
        disabled={busy || !ready}
        sx={{
          m: 0,
          p: 0,
          border: 0,
          minWidth: 0,
          display: 'grid',
          gridTemplateColumns: {
            xs: 'minmax(0,1fr)',
            md: 'minmax(0,1fr) 335px'
          },
          gap: 2.5,
          alignItems: 'start'
        }}
      >
        <Stack spacing={2.5} minWidth={0}>
          <Card sx={card}>
            <Stack spacing={2}>
              <News
                api={api}
                run={run}
                start={generate}
                used={[...drafts, ...published].map((p) => p.sourceUrl || '')}
              />
              <Divider />
              <Typography variant="h6">Start with a real example</Typography>
              <Typography variant="body2" color="text.secondary">
                Choose from {ideas.length} article prompts. Suggest another
                skips titles already saved or published.
              </Typography>
              <TextField
                select
                size="small"
                label="Story idea"
                value={idea}
                onChange={(e) => select(Number(e.target.value))}
              >
                {ideas.map(([title], i) => (
                  <MenuItem sx={{ whiteSpace: 'normal' }} key={i} value={i}>
                    {title}
                  </MenuItem>
                ))}
              </TextField>
              <Typography variant="body2" color="text.secondary">
                {ideas[idea][3]}
              </Typography>
              <Typography variant="caption">
                AI drafts send the selected headline or idea to Cloudflare.
                Review before publishing.
              </Typography>
              <Stack direction="row" flexWrap="wrap" gap={1}>
                <Button variant="contained" onClick={() => generate()}>
                  Draft from idea
                </Button>
                <Button onClick={nextIdea}>Suggest another</Button>
                <Button variant="outlined" onClick={start}>
                  Build an outline
                </Button>
              </Stack>
            </Stack>
          </Card>
          <Card id="article-editor" sx={{ ...card, scrollMarginTop: 90 }}>
            <Stack spacing={2.5}>
              <Stack
                direction="row"
                alignItems="center"
                justifyContent="space-between"
              >
                <Typography variant="h6">Article</Typography>
                <Chip
                  size="small"
                  label={
                    dirty
                      ? 'Unsaved'
                      : post.status === 'published'
                        ? 'Published'
                        : 'Draft'
                  }
                />
              </Stack>
              {field('title', 'Headline', 140)}
              <TextField
                size="small"
                label="URL slug"
                value={post.slug}
                disabled={!!post.date || !!post.revision}
                onChange={(e) =>
                  update({
                    slug: e.target.value
                      .toLowerCase()
                      .replace(/[^a-z0-9-]/g, '')
                  })
                }
                helperText={'/blog/' + post.slug}
                FormHelperTextProps={{ sx: { overflowWrap: 'anywhere' } }}
              />
              {field('category', 'Category', 36)}
              {field('description', 'Search and article summary', 350)}
              <Box
                component="details"
                sx={{
                  '& summary': {
                    cursor: 'pointer',
                    fontWeight: 600,
                    color: 'primary.main'
                  }
                }}
              >
                <summary>Writing assistant</summary>
                <Stack spacing={1.5} mt={2}>
                  <Typography variant="body2">
                    Add your observations, example and result. Only the
                    headline, summary and notes go to Cloudflare Workers AI when
                    you request a draft from notes. Rewriting sends the article
                    body. Leave out confidential details. Notes are temporary.
                  </Typography>
                  <TextField
                    label="Notes and evidence"
                    multiline
                    minRows={4}
                    value={notes}
                    onChange={(e) => write(e.target.value)}
                  />
                  <Button
                    onClick={withActivity(() =>
                      run(async () => {
                        const data = await api('studio.assist', {
                          idea: [post.title, post.description, notes].join('\n')
                        });
                        suggest(data.suggestion);
                      })
                    )}
                    disabled={!post.title || !notes.trim()}
                    variant="outlined"
                  >
                    Suggest a draft from notes
                  </Button>
                  <Button
                    disabled={!post.body.trim()}
                    onClick={withActivity(() =>
                      run(async () => {
                        const data = await api('studio.assist', {
                          mode: 'rewrite',
                          idea: 'Improve clarity',
                          article: post.body
                        });
                        suggest(data.suggestion);
                      })
                    )}
                  >
                    Rewrite for clarity
                  </Button>
                  {suggestion && (
                    <>
                      <TextField
                        label="Suggested Markdown"
                        multiline
                        maxRows={14}
                        value={suggestion}
                        onChange={(e) => suggest(e.target.value)}
                      />
                      <Button
                        onClick={() => {
                          if (
                            !post.body ||
                            confirm(
                              'Replace the editor text with this suggestion?'
                            )
                          ) {
                            update({ body: suggestion });
                            suggest('');
                            view(false);
                          }
                        }}
                      >
                        Use suggestion
                      </Button>
                    </>
                  )}
                  <Typography variant="caption">
                    Check every claim and link before publishing. Suggestions
                    are never published automatically.
                  </Typography>
                </Stack>
              </Box>
              <Stack
                direction="row"
                alignItems="center"
                justifyContent="space-between"
              >
                <Typography variant="body2" color="text.secondary">
                  {words} words · {Math.max(1, Math.ceil(words / 220))} min
                </Typography>
                <Button onClick={() => view(!preview)}>
                  {preview ? 'Edit Markdown' : 'Preview'}
                </Button>
              </Stack>
              {preview ? (
                <Box
                  sx={{
                    lineHeight: 1.8,
                    overflowWrap: 'anywhere',
                    '& pre,& table': { overflowX: 'auto', display: 'block' },
                    '& img': { maxWidth: '100%' }
                  }}
                >
                  <Typography variant="h4">{post.title}</Typography>
                  <p>{post.description}</p>
                  <img
                    width="100%"
                    src={post.picture || post.cover}
                    alt={post.coverAlt}
                  />
                  <div dangerouslySetInnerHTML={{ __html: html(post.body) }} />
                </Box>
              ) : (
                <TextField
                  multiline
                  minRows={15}
                  label="Markdown"
                  value={post.body}
                  onChange={(e) => update({ body: e.target.value })}
                  inputProps={{
                    maxLength: 60000,
                    style: { lineHeight: 1.7, fontSize: 15 }
                  }}
                />
              )}
              {field('sourceUrl', 'Source URL (optional)', 900)}
              <TextField
                size="small"
                label="Related tool paths, comma separated"
                value={post.relatedTools.join(',')}
                onChange={(e) =>
                  update({
                    relatedTools: e.target.value.split(',').map((s) => s.trim())
                  })
                }
              />
              <Divider />
              <Typography variant="h6">Cover image</Typography>
              <CoverTools
                key={generation}
                api={api}
                run={run}
                post={post}
                keyword={keyword}
                apply={async (file, coverCredit) => {
                  update({
                    picture: await prepare(file),
                    coverAlt: '',
                    coverCredit
                  });
                  info('Cover selected. Add a description for screen readers.');
                }}
              />
              <Box
                component="img"
                alt={post.coverAlt}
                src={post.picture || post.cover}
                sx={{
                  width: '100%',
                  borderRadius: 2,
                  aspectRatio: '1200/690',
                  objectFit: 'cover'
                }}
              />
              <Box
                sx={{
                  display: 'grid',
                  gap: 1,
                  gridTemplateColumns: 'repeat(4,1fr)'
                }}
              >
                {Object.entries(art).map(([key, alt]) => (
                  <Box
                    component="button"
                    type="button"
                    aria-label={alt}
                    key={key}
                    sx={{
                      cursor: 'pointer',
                      p: 0,
                      border: 2,
                      borderRadius: 1,
                      overflow: 'hidden',
                      borderColor:
                        post.cover?.endsWith('/' + key + '.jpg') &&
                        !post.picture
                          ? 'primary.main'
                          : 'transparent'
                    }}
                    onClick={() =>
                      update({
                        picture: '',
                        coverCredit: undefined,
                        cover: '/images/journal/' + key + '.jpg',
                        coverAlt: alt
                      })
                    }
                  >
                    <img
                      width="100%"
                      style={{ display: 'block' }}
                      src={'/images/journal/' + key + '.jpg'}
                      alt=""
                    />
                  </Box>
                ))}
              </Box>
              <Button component="label" variant="outlined">
                Upload a custom cover
                <input
                  hidden
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    e.target.value = '';
                    if (file)
                      run(async () =>
                        update({
                          picture: await prepare(file),
                          coverAlt: '',
                          coverCredit: undefined
                        })
                      );
                  }}
                />
              </Button>
              <Typography variant="caption">
                JPEG, WebP or PNG up to 12 MB. The preview shows the centered
                1200 × 690 crop.
              </Typography>
              {field('coverAlt', 'Describe your cover for screen readers', 200)}
              {message}
              <Stack direction="row" flexWrap="wrap" gap={1}>
                <Button
                  variant="outlined"
                  disabled={!post.title || !post.slug || busy}
                  onClick={() => save(false)}
                >
                  Save draft
                </Button>
                <Button
                  variant="contained"
                  disabled={!post.title || !post.slug || busy}
                  onClick={() => save(true)}
                >
                  Publish
                </Button>
                {post.status === 'published' && (
                  <Button
                    href={'/blog/' + post.slug}
                    target="_blank"
                    rel="noreferrer"
                  >
                    View live
                  </Button>
                )}
              </Stack>
              {post.status === 'published' && !dirty && (
                <Share key={post.slug} post={post} />
              )}
            </Stack>
          </Card>
        </Stack>
        <Stack spacing={2.5} minWidth={0}>
          <Card sx={card}>
            <Stack spacing={2}>
              <Typography variant="h6">Indexing</Typography>
              <TextField
                select
                label="Notify IndexNow"
                size="small"
                value={scope}
                onChange={(e) => choose(e.target.value)}
              >
                <MenuItem value="sitemap">All sitemap URLs</MenuItem>
                {published.map((p) => (
                  <MenuItem
                    key={p.slug}
                    value={p.slug}
                    sx={{ whiteSpace: 'normal' }}
                  >
                    {p.title}
                  </MenuItem>
                ))}
              </TextField>
              <Button variant="outlined" onClick={index}>
                Submit URLs
              </Button>
              {receipt && (
                <Typography variant="body2" sx={{ overflowWrap: 'anywhere' }}>
                  Last request · {receipt.scope} · {receipt.submitted} URLs ·
                  HTTP {receipt.status} ·{' '}
                  {new Date(receipt.at).toLocaleString()}
                </Typography>
              )}
              <Typography variant="body2" color="text.secondary">
                Publishing updates the sitemap. IndexNow requests discovery by
                participating engines. Google decides when to crawl.
              </Typography>
              <Button
                href="https://search.google.com/search-console"
                target="_blank"
                rel="noreferrer"
              >
                Google Search Console ↗
              </Button>
            </Stack>
          </Card>
          {[drafts, published].map((items, i) => (
            <Card key={i} sx={card}>
              <Typography variant="h6" mb={1}>
                {i ? 'Published' : 'Private drafts'} · {items.length}
              </Typography>
              {items.map((p) => (
                <Box
                  key={p.slug}
                  sx={{ py: 1, borderTop: 1, borderColor: 'divider' }}
                >
                  <Button
                    sx={{
                      textAlign: 'left',
                      p: 0,
                      justifyContent: 'flex-start',
                      lineHeight: 1.4,
                      overflowWrap: 'anywhere'
                    }}
                    onClick={() => open(p)}
                  >
                    {p.title}
                  </Button>
                  <Typography
                    display="block"
                    variant="caption"
                    color="text.secondary"
                  >
                    {p.updated}
                    {i && drafts.some((d) => d.slug === p.slug)
                      ? ' · Opens draft'
                      : ''}
                  </Typography>
                </Box>
              ))}
            </Card>
          ))}
        </Stack>
      </Box>
    </Stack>
  );
}
