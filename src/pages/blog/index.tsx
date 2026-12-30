import { withActivity } from '../../components/experience/activity';
import {
  ErrorFallback,
  EmptyState
} from '../../components/experience/Feedback';
import { useState } from 'react';
import {
  Box,
  Stack,
  Typography,
  Chip,
  TextField,
  InputAdornment,
  Button,
  IconButton,
  Tooltip
} from '@mui/material';
import Search from '@mui/icons-material/Search';
import LinkIcon from '@mui/icons-material/Link';
import ArrowForward from '@mui/icons-material/ArrowForward';
import { Helmet } from 'react-helmet';
import { Link } from 'react-router-dom';
import { BlogPost, formatBlogDate } from '../../data/blog';
import { useJournal } from '../../data/useJournal';
import { SITE_URL } from 'config/siteConfig';

export function Story({
  post,
  lead = false
}: {
  post: BlogPost;
  lead?: boolean;
}) {
  const [copied, copy] = useState(false);
  const path = '/blog/' + post.slug;
  return (
    <Box
      component="article"
      sx={{
        display: 'grid',
        gridTemplateColumns: lead ? { xs: '1fr', md: '1.15fr 1fr' } : '1fr',
        alignContent: 'start',
        gap: lead ? { xs: 2, md: 4 } : 2,
        position: 'relative',
        minWidth: 0,
        '&:hover img': { transform: 'scale(1.035)' },
        '&:hover h2': { color: 'primary.main' }
      }}
    >
      <Box
        sx={{
          aspectRatio: '1200/690',
          overflow: 'hidden',
          borderRadius: 2.2,
          alignSelf: 'center',
          bgcolor: 'action.hover'
        }}
      >
        <Box
          component="img"
          src={post.cover}
          alt={post.coverAlt || ''}
          loading={lead ? 'eager' : 'lazy'}
          sx={{
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            transition: 'transform .4s'
          }}
        />
      </Box>
      <Stack alignSelf="center" spacing={1.1}>
        <Stack direction="row" alignItems="center" gap={1}>
          <Typography
            fontSize={12}
            fontWeight={750}
            letterSpacing={1.1}
            textTransform="uppercase"
            color="primary.main"
          >
            {post.category}
          </Typography>
          <Typography fontSize={13} color="text.secondary">
            · {post.readMinutes} min read
          </Typography>
        </Stack>
        <Typography
          variant="h2"
          sx={{
            fontSize: lead ? 'clamp(1.65rem,2.55vw,2.45rem)' : '1.32rem',
            fontWeight: 710,
            letterSpacing: '-.032em',
            lineHeight: 1.21,
            overflowWrap: 'anywhere'
          }}
        >
          <Box
            component={Link}
            to={path}
            sx={{
              color: 'inherit',
              textDecoration: 'none',
              '&:after': { position: 'absolute', inset: 0, content: '""' }
            }}
          >
            {post.title}
          </Box>
        </Typography>
        <Typography
          color="text.secondary"
          sx={{ lineHeight: 1.6, fontSize: lead ? '1rem' : '.925rem' }}
        >
          {post.description}
        </Typography>
        <Stack direction="row" alignItems="center" gap={1}>
          <Typography variant="body2" color="text.secondary">
            {formatBlogDate(post.date)}
          </Typography>
          {lead && (
            <Stack
              direction="row"
              color="primary.main"
              gap={0.7}
              alignItems="center"
              sx={{ pl: 1, fontWeight: 650, fontSize: 14 }}
            >
              Read article <ArrowForward fontSize="small" />
            </Stack>
          )}
          <Tooltip title={copied ? 'Copied' : 'Copy article link'}>
            <IconButton
              size="small"
              aria-label="Copy article link"
              sx={{ ml: 'auto', zIndex: 1 }}
              onClick={withActivity(async () => {
                try {
                  await navigator.clipboard.writeText(SITE_URL + path);
                  copy(true);
                  setTimeout(() => copy(false), 1800);
                } catch {
                  window.prompt('Copy article link', SITE_URL + path);
                }
              })}
            >
              {copied ? '✓' : <LinkIcon fontSize="small" />}
            </IconButton>
          </Tooltip>
        </Stack>
      </Stack>
    </Box>
  );
}

export default function BlogIndexPage() {
  const { posts, failed, retry } = useJournal();
  const [category, choose] = useState('All');
  const [q, search] = useState('');
  const visible = posts.filter(
    (p) =>
      (category === 'All' || p.category === category) &&
      [p.title, p.description, p.category]
        .join(' ')
        .toLowerCase()
        .includes(q.toLowerCase().trim())
  );
  const feature = category === 'All' && !q.trim() ? visible[0] : null;
  const url = SITE_URL + '/blog';
  const desc =
    'Practical guides to working with files, data and browser tools, plus engineering notes from Toolso.me.';
  return (
    <Box
      sx={{
        mx: 'auto',
        maxWidth: 1180,
        px: { xs: 2.25, sm: 4 },
        py: { xs: 3, md: 5 }
      }}
    >
      <Helmet>
        <title>Blog | Toolso.me</title>
        <link rel="canonical" href={url} />
        <meta name="description" content={desc} />
        <meta property="og:title" content="Blog | Toolso.me" />
        <meta property="og:description" content={desc} />
        <meta property="og:image" content={SITE_URL + posts[0]?.cover} />
        <script type="application/ld+json">
          {JSON.stringify({
            '@context': 'https://schema.org',
            '@type': 'Blog',
            name: 'Toolso.me Blog',
            url,
            description: desc
          })}
        </script>
      </Helmet>
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        gap={2}
        alignItems={{ sm: 'center' }}
        justifyContent="space-between"
        mb={3}
      >
        <Typography
          variant="h1"
          sx={{
            fontSize: 'clamp(2.1rem,4vw,3.45rem)',
            letterSpacing: '-.055em'
          }}
        >
          Toolso.me{' '}
          <Box component="span" color="primary.main">
            Blog
          </Box>
        </Typography>
        <TextField
          size="small"
          placeholder="Search articles"
          inputProps={{ 'aria-label': 'Search articles' }}
          InputProps={{
            startAdornment: (
              <InputAdornment position="start">
                <Search />
              </InputAdornment>
            )
          }}
          value={q}
          onChange={(e) => search(e.target.value)}
        />
      </Stack>
      {feature && (
        <Box mb={4}>
          <Story post={feature} lead />
        </Box>
      )}
      <Stack
        direction="row"
        flexWrap="wrap"
        gap={1}
        sx={{ borderTop: 1, borderColor: 'divider', pt: 2.5, mb: 3 }}
      >
        {['All', ...new Set(posts.map((p) => p.category))].map((cat) => (
          <Chip
            key={cat}
            clickable
            label={cat}
            color={category === cat ? 'primary' : 'default'}
            aria-pressed={category === cat}
            onClick={() => choose(cat)}
          />
        ))}
      </Stack>
      <Box
        sx={{
          display: 'grid',
          gap: { xs: 3.5, md: 4 },
          gridTemplateColumns: {
            xs: '1fr',
            sm: 'repeat(2,minmax(0,1fr))',
            lg: 'repeat(3,minmax(0,1fr))'
          }
        }}
      >
        {visible.slice(feature ? 1 : 0).map((p) => (
          <Story key={p.slug} post={p} />
        ))}
      </Box>
      {failed && (
        <ErrorFallback title="Couldn’t refresh articles" retry={retry} />
      )}
      {!visible.length && !failed && (
        <EmptyState
          title="No matching articles"
          action="Show all articles"
          onClick={() => {
            choose('All');
            search('');
          }}
        />
      )}
    </Box>
  );
}
