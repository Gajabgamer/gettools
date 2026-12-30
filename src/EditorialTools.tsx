import { withActivity } from './components/experience/activity';
import { useState } from 'react';
import { Box, Button, Stack, TextField, Typography } from '@mui/material';
import type { BlogPost } from './data/blog';

type Props = {
  api: (action: string, inputs?: Record<string, unknown>) => Promise<any>;
  run: (task: () => Promise<void>) => Promise<void>;
};
export type Story = {
  title: string;
  via: string;
  points: number;
  date: string;
  url: string;
};
export function News({
  api,
  run,
  start,
  used
}: Props & { start: (item: Story) => void; used: string[] }) {
  const [query, set] = useState('');
  const [items, list] = useState<Story[]>([]);
  const [limit, expand] = useState(4);
  const [status, note] = useState('');
  function search() {
    run(async () => {
      const data = await api('studio.news', { query });
      list(data.stories);
      expand(4);
      note(
        (data.partial ? 'One feed is unavailable. ' : '') +
          (data.stories.length
            ? 'Open the source to check the story. Drafts use only the headline as inspiration.'
            : 'No matches. Try a broader topic.')
      );
    });
  }
  return (
    <Stack spacing={1.5}>
      <Typography variant="h6">Find a story</Typography>
      <Typography variant="body2" color="text.secondary">
        Explore popular Hacker News and DEV stories from the past week. Search
        up to 30 days on Hacker News.
      </Typography>
      <Stack direction={{ xs: 'column', sm: 'row' }} gap={1}>
        <TextField
          size="small"
          fullWidth
          label="Topic (optional)"
          placeholder="Browser, PDF, privacy…"
          value={query}
          onChange={(e) => set(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') search();
          }}
        />
        <Button variant="outlined" sx={{ flexShrink: 0 }} onClick={search}>
          {query.trim() ? 'Search stories' : 'Load trending'}
        </Button>
      </Stack>
      {status && <Typography variant="caption">{status}</Typography>}
      {items.slice(0, limit).map((item) => (
        <Box
          key={item.url}
          sx={{
            borderTop: 1,
            borderColor: 'divider',
            pt: 1.5,
            overflowWrap: 'anywhere'
          }}
        >
          <Typography variant="caption" color="text.secondary">
            {item.via} · {item.date.slice(0, 10)} · {item.points}{' '}
            {item.via === 'DEV' ? 'reactions' : 'points'}
          </Typography>
          <Typography fontWeight={600}>{item.title}</Typography>
          <Stack direction="row" flexWrap="wrap" gap={1}>
            <Button
              size="small"
              href={item.url}
              target="_blank"
              rel="noreferrer"
            >
              Read source ↗
            </Button>
            <Button
              size="small"
              disabled={used.includes(item.url)}
              onClick={() => start(item)}
            >
              {used.includes(item.url) ? 'In library' : 'Draft from story'}
            </Button>
          </Stack>
        </Box>
      ))}
      {limit < items.length && (
        <Button onClick={() => expand(limit + 4)}>Show more stories</Button>
      )}
    </Stack>
  );
}
type Photo = { creator: string; url: string; source: string; title: string };
export function CoverTools({
  api,
  run,
  post,
  apply,
  keyword
}: Props & {
  post: BlogPost;
  keyword: string;
  apply: (file: File, credit: BlogPost['coverCredit']) => Promise<void>;
}) {
  const [query, set] = useState(keyword);
  const [results, list] = useState<Photo[]>();
  const [prompt, describe] = useState('');
  const [preview, show] = useState('');
  const credit = post.coverCredit;
  return (
    <Stack spacing={1.5}>
      {credit && (
        <Typography variant="caption">
          {credit.kind === 'ai' ? (
            'AI illustration · FLUX.1 Schnell'
          ) : (
            <>
              Photo by{' '}
              <a href={credit.source} target="_blank" rel="noreferrer">
                {credit.creator}
              </a>{' '}
              · CC0
            </>
          )}
        </Typography>
      )}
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
        <summary>Search CC0 photos</summary>
        <Stack spacing={1.25} mt={1.5}>
          <Typography variant="caption">
            Openverse · WordPress Photos. Check the original before use. A
            cropped copy and credit are saved with your post.
          </Typography>
          <TextField
            size="small"
            label="Photo keyword"
            value={query}
            onChange={(e) => set(e.target.value)}
          />
          <Button
            variant="outlined"
            disabled={!query.trim()}
            onClick={withActivity(() =>
              run(async () =>
                list((await api('studio.photos', { query })).photos)
              )
            )}
          >
            Find photos
          </Button>
          {results?.length === 0 && (
            <Typography variant="caption">
              Try a concrete word like laptop or desk.
            </Typography>
          )}
          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: 'repeat(2,minmax(0,1fr))',
              gap: 1
            }}
          >
            {results?.map((photo) => (
              <Box key={photo.source}>
                <Box
                  component="img"
                  loading="lazy"
                  src={photo.url + '?w=320'}
                  alt={photo.title}
                  sx={{
                    display: 'block',
                    width: '100%',
                    aspectRatio: '1.74',
                    objectFit: 'cover',
                    borderRadius: 1
                  }}
                />
                <Button
                  size="small"
                  href={photo.source}
                  target="_blank"
                  rel="noreferrer"
                >
                  Source ↗
                </Button>
                <Button
                  size="small"
                  onClick={withActivity(() =>
                    run(async () => {
                      const res = await fetch(photo.url + '?w=1600', {
                        credentials: 'omit',
                        referrerPolicy: 'no-referrer'
                      });
                      if (!res.ok)
                        throw Error('Photo unavailable. Pick another.');
                      const blob = await res.blob();
                      await apply(
                        new File([blob], 'cover.jpg', { type: blob.type }),
                        {
                          kind: 'cc0',
                          source: photo.source,
                          creator: photo.creator
                        }
                      );
                      list(undefined);
                    })
                  )}
                >
                  Use photo
                </Button>
              </Box>
            ))}
          </Box>
        </Stack>
      </Box>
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
        <summary>Generate an illustration</summary>
        <Stack spacing={1.5} mt={1.5}>
          <Typography variant="caption">
            Cloudflare AI · Six attempts per UTC day. Uses your subject or the
            headline.
          </Typography>
          <TextField
            label="Illustration subject"
            size="small"
            multiline
            value={prompt}
            placeholder={post.title || 'A stack of paper files'}
            onChange={(e) => describe(e.target.value)}
          />
          <Button
            variant="outlined"
            disabled={!prompt.trim() && !post.title.trim()}
            onClick={withActivity(() =>
              run(async () =>
                show(
                  (
                    await api('studio.illustrate', {
                      prompt: prompt.trim() || post.title
                    })
                  ).image
                )
              )
            )}
          >
            Generate cover
          </Button>
          {preview && (
            <>
              <Box
                component="img"
                src={'data:image/jpeg;base64,' + preview}
                alt="Generated cover preview"
                sx={{
                  width: '100%',
                  aspectRatio: '1.74',
                  objectFit: 'cover',
                  borderRadius: 1
                }}
              />
              <Button
                onClick={withActivity(() =>
                  run(async () => {
                    const data = Uint8Array.from(atob(preview), (c) =>
                      c.charCodeAt(0)
                    );
                    await apply(
                      new File([data], 'illustration.jpg', {
                        type: 'image/jpeg'
                      }),
                      { kind: 'ai' }
                    );
                    show('');
                  })
                )}
              >
                Use illustration
              </Button>
            </>
          )}
        </Stack>
      </Box>
    </Stack>
  );
}
export function Share({ post }: { post: BlogPost }) {
  const [text, set] = useState(
    post.title +
      '\n\n' +
      post.description.slice(0, Math.max(0, 240 - post.title.length))
  );
  const url = 'https://toolso.me/blog/' + post.slug;
  const content = encodeURIComponent(text.trim() + '\n' + url);
  return (
    <Stack spacing={1.25}>
      <Typography fontWeight={600}>Share your article</Typography>
      <TextField
        label="Social caption"
        multiline
        size="small"
        value={text}
        onChange={(e) => set(e.target.value)}
      />
      <Typography variant="caption">
        Your live link is included. Review and post in the app.
      </Typography>
      <Stack direction="row" gap={1} flexWrap="wrap">
        <Button
          href={'https://twitter.com/intent/tweet?text=' + content}
          target="_blank"
          rel="noreferrer"
          variant="outlined"
        >
          X ↗
        </Button>
        <Button
          href={'https://www.threads.com/intent/post?text=' + content}
          target="_blank"
          rel="noreferrer"
          variant="outlined"
        >
          Threads ↗
        </Button>
      </Stack>
    </Stack>
  );
}
