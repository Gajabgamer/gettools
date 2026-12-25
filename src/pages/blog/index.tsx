import React, { useMemo, useState } from 'react';
import {
  Box,
  Chip,
  Grid,
  IconButton,
  Stack,
  Tooltip,
  Typography,
  useTheme
} from '@mui/material';
import { Helmet } from 'react-helmet';
import { Link } from 'react-router-dom';
import { Icon } from '@iconify/react';
import ToolBreadcrumb from '@components/ToolBreadcrumb';
import { BLOG_POSTS, formatBlogDate } from '../../data/blog';
import { buildCanonicalUrl, SITE_NAME, SITE_URL } from 'config/siteConfig';

export default function BlogIndexPage() {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [copiedSlug, setCopiedSlug] = useState<string | null>(null);

  const canonicalUrl = buildCanonicalUrl('/blog');

  const categories = useMemo(() => {
    const unique = Array.from(new Set(BLOG_POSTS.map((p) => p.category)));
    return ['All', ...unique.sort()];
  }, []);

  const filteredPosts = useMemo(() => {
    if (selectedCategory === 'All') return BLOG_POSTS;
    return BLOG_POSTS.filter((p) => p.category === selectedCategory);
  }, [selectedCategory]);

  const handleCopyPostLink = async (slug: string) => {
    const url = buildCanonicalUrl(`/blog/${slug}`);
    try {
      await navigator.clipboard.writeText(url);
      setCopiedSlug(slug);
      window.setTimeout(() => setCopiedSlug(null), 1800);
    } catch {
      setCopiedSlug(null);
    }
  };

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'CollectionPage',
        name: `${SITE_NAME} Blog`,
        url: canonicalUrl,
        description:
          'Practical developer workflows, copy-paste code snippets, and browser utility guides from Toolso.me.'
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          {
            '@type': 'ListItem',
            position: 1,
            name: 'All Tools',
            item: `${SITE_URL}/`
          },
          {
            '@type': 'ListItem',
            position: 2,
            name: 'Blog',
            item: canonicalUrl
          }
        ]
      }
    ]
  };

  return (
    <Box
      sx={{
        maxWidth: 1120,
        mx: 'auto',
        px: { xs: 2, sm: 3, md: 4 },
        py: { xs: 3, md: 4 }
      }}
    >
      <Helmet>
        <title>Blog | Toolso.me</title>
        <meta
          name="description"
          content="Practical developer workflows, copy-paste code snippets, and privacy-first browser utility guides from Toolso.me."
        />
        <link rel="canonical" href={canonicalUrl} />
        <meta property="og:title" content="Blog | Toolso.me" />
        <meta
          property="og:description"
          content="Practical developer workflows, copy-paste code snippets, and privacy-first browser utility guides from Toolso.me."
        />
        <script type="application/ld+json">{JSON.stringify(jsonLd)}</script>
      </Helmet>

      <ToolBreadcrumb
        items={[{ title: 'All Tools', link: '/' }, { title: 'Blog' }]}
      />

      <Box mt={2} mb={3}>
        <Typography
          variant="h1"
          sx={{
            fontSize: 'clamp(1.45rem, 1.2rem + 0.8vw, 1.9rem)',
            fontWeight: 700,
            color: 'text.primary',
            lineHeight: 1.2,
            mb: 0.75
          }}
        >
          The Toolsome Blog
        </Typography>
        <Typography
          variant="body2"
          color="text.secondary"
          sx={{ fontSize: '0.92rem', maxWidth: '64ch' }}
        >
          Practical developer tips, real code snippets, and workflow notes
          paired with free browser utilities. Every post has a direct shareable
          link for quick reference.
        </Typography>
      </Box>

      {categories.length > 2 && (
        <Stack direction="row" flexWrap="wrap" gap={1} mb={3}>
          {categories.map((cat) => {
            const active = selectedCategory === cat;
            return (
              <Chip
                key={cat}
                label={cat}
                size="small"
                clickable
                onClick={() => setSelectedCategory(cat)}
                color={active ? 'primary' : 'default'}
                variant={active ? 'filled' : 'outlined'}
                sx={{ fontWeight: active ? 600 : 500 }}
              />
            );
          })}
        </Stack>
      )}

      {filteredPosts.length === 0 ? (
        <Box
          sx={{
            p: 4,
            borderRadius: '12px',
            bgcolor: 'background.paper',
            border: `1px solid ${theme.palette.divider}`,
            textAlign: 'center'
          }}
        >
          <Typography variant="body1" fontWeight={600} mb={0.5}>
            No published posts yet
          </Typography>
          <Typography variant="body2" color="text.secondary" mb={2}>
            Run the local drafting helper or explore our step-by-step guides in
            the meantime.
          </Typography>
          <Typography
            component={Link}
            to="/guides"
            sx={{
              fontSize: '0.875rem',
              fontWeight: 600,
              color: 'primary.main',
              textDecoration: 'none',
              '&:hover': { textDecoration: 'underline' }
            }}
          >
            Browse Guides &amp; Use Cases
          </Typography>
        </Box>
      ) : (
        <Grid container spacing={2.5}>
          {filteredPosts.map((post) => {
            const isCopied = copiedSlug === post.slug;
            return (
              <Grid item xs={12} sm={6} lg={4} key={post.slug}>
                <Box
                  component="article"
                  className="gt-card"
                  sx={{
                    display: 'flex',
                    flexDirection: 'column',
                    height: '100%',
                    p: 2.5,
                    borderRadius: '12px',
                    bgcolor: 'background.paper',
                    border: `1px solid ${theme.palette.divider}`,
                    transition:
                      'border-color 150ms ease-out, background-color 150ms ease-out',
                    '&:hover': {
                      borderColor: theme.palette.primary.main,
                      bgcolor: isDark ? '#1C202B' : '#FAFBFD'
                    }
                  }}
                >
                  <Stack
                    direction="row"
                    alignItems="center"
                    justifyContent="space-between"
                    mb={1.5}
                  >
                    <Typography
                      variant="caption"
                      sx={{
                        px: 1,
                        py: 0.25,
                        borderRadius: '6px',
                        fontWeight: 600,
                        fontSize: '0.72rem',
                        bgcolor: isDark
                          ? 'rgba(133, 150, 245, 0.14)'
                          : 'rgba(77, 97, 218, 0.1)',
                        color: 'primary.main'
                      }}
                    >
                      {post.category}
                    </Typography>

                    <Tooltip
                      title={isCopied ? 'Link copied' : 'Copy post link'}
                    >
                      <IconButton
                        size="small"
                        aria-label={`Copy link to ${post.title}`}
                        className="gt-icon-btn"
                        onClick={() => handleCopyPostLink(post.slug)}
                        sx={{
                          color: isCopied ? 'primary.main' : 'text.secondary'
                        }}
                      >
                        <Icon
                          icon={isCopied ? 'lucide:check' : 'lucide:link-2'}
                          fontSize={16}
                        />
                      </IconButton>
                    </Tooltip>
                  </Stack>

                  <Typography
                    variant="h2"
                    sx={{
                      fontWeight: 600,
                      fontSize: '1.02rem',
                      lineHeight: 1.38,
                      color: 'text.primary',
                      mb: 1
                    }}
                  >
                    <Link to={`/blog/${post.slug}`} className="gt-card-link">
                      {post.title}
                    </Link>
                  </Typography>

                  <Typography
                    component="p"
                    sx={{
                      m: 0,
                      mb: 2,
                      color: 'text.secondary',
                      fontSize: '0.84rem',
                      lineHeight: 1.55,
                      flex: 1
                    }}
                  >
                    {post.description}
                  </Typography>

                  <Stack
                    direction="row"
                    spacing={1.25}
                    alignItems="center"
                    sx={{ color: 'text.secondary', fontSize: '0.75rem' }}
                  >
                    {post.date && <span>{formatBlogDate(post.date)}</span>}
                    {post.date && <span>·</span>}
                    <span>{post.readMinutes} min read</span>
                  </Stack>
                </Box>
              </Grid>
            );
          })}
        </Grid>
      )}
    </Box>
  );
}
