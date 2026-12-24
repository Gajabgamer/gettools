import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Box,
  Button,
  Divider,
  Grid,
  Stack,
  Typography,
  useTheme
} from '@mui/material';
import { Helmet } from 'react-helmet';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { Icon } from '@iconify/react';
import { marked } from 'marked';
import DOMPurify from 'dompurify';
import { useTranslation } from 'react-i18next';
import ToolBreadcrumb from '@components/ToolBreadcrumb';
import { tools } from '@tools/index';
import { validNamespaces } from '../../i18n';
import { getCategoryAccent } from 'config/uiConfig';
import { buildCanonicalUrl, SITE_NAME, SITE_URL } from 'config/siteConfig';
import { BLOG_POSTS, formatBlogDate, getBlogPostBySlug } from '../../data/blog';

export default function BlogPostPage() {
  const { slug } = useParams<{ slug: string }>();
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';
  const navigate = useNavigate();
  const { t } = useTranslation(validNamespaces);
  const contentRef = useRef<HTMLDivElement | null>(null);
  const [copiedUrl, setCopiedUrl] = useState(false);

  const post = slug ? getBlogPostBySlug(slug) : undefined;

  const renderedHtml = useMemo(() => {
    if (!post) return '';
    const rawHtml = marked.parse(post.body, {
      gfm: true,
      breaks: false
    }) as string;
    return DOMPurify.sanitize(rawHtml, {
      ADD_ATTR: ['target', 'rel']
    });
  }, [post]);

  // Attach copy buttons to code blocks and handle internal links via SPA router
  useEffect(() => {
    const container = contentRef.current;
    if (!container) return;

    const pres = Array.from(container.querySelectorAll('pre'));
    const addedButtons: HTMLButtonElement[] = [];

    pres.forEach((pre) => {
      if (pre.parentElement?.classList.contains('gt-code-wrap')) return;
      const wrapper = document.createElement('div');
      wrapper.className = 'gt-code-wrap';
      pre.parentNode?.insertBefore(wrapper, pre);
      wrapper.appendChild(pre);

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'gt-code-copy-btn';
      btn.textContent = 'Copy';
      btn.setAttribute('aria-label', 'Copy code snippet');
      btn.addEventListener('click', async () => {
        const codeText =
          pre.querySelector('code')?.textContent || pre.textContent || '';
        try {
          await navigator.clipboard.writeText(codeText);
          btn.textContent = 'Copied';
          window.setTimeout(() => {
            btn.textContent = 'Copy';
          }, 1800);
        } catch {
          btn.textContent = 'Error';
        }
      });
      wrapper.appendChild(btn);
      addedButtons.push(btn);
    });

    const handleLinkClick = (e: MouseEvent) => {
      const target = (e.target as HTMLElement)?.closest('a');
      if (!target) return;
      const href = target.getAttribute('href') || '';
      if (href.startsWith('/') && !href.startsWith('//')) {
        e.preventDefault();
        navigate(href);
      }
    };

    container.addEventListener('click', handleLinkClick);
    return () => {
      container.removeEventListener('click', handleLinkClick);
      addedButtons.forEach((b) => b.remove());
    };
  }, [renderedHtml, navigate]);

  if (!post) {
    return <Navigate to="/blog" replace />;
  }

  const canonicalUrl = buildCanonicalUrl(`/blog/${post.slug}`);

  const relatedToolCards = post.relatedTools
    .map((route) => {
      const clean = route.replace(/^\/+/, '');
      return tools.find((item) => item.path === clean);
    })
    .filter((item): item is (typeof tools)[number] => Boolean(item));

  const siblingPosts = BLOG_POSTS.filter((p) => p.slug !== post.slug).slice(
    0,
    3
  );

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(canonicalUrl);
      setCopiedUrl(true);
      window.setTimeout(() => setCopiedUrl(false), 2000);
    } catch {
      setCopiedUrl(false);
    }
  };

  const shareOnXUrl = `https://x.com/intent/tweet?text=${encodeURIComponent(
    `${post.title}`
  )}&url=${encodeURIComponent(canonicalUrl)}`;

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Article',
        headline: post.title,
        description: post.description,
        url: canonicalUrl,
        datePublished: post.date || undefined,
        dateModified: post.updated || post.date || undefined,
        author: {
          '@type': 'Organization',
          name: SITE_NAME,
          url: `${SITE_URL}/about`
        },
        publisher: {
          '@type': 'Organization',
          name: SITE_NAME,
          url: `${SITE_URL}/`
        },
        mainEntityOfPage: canonicalUrl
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
            item: `${SITE_URL}/blog`
          },
          {
            '@type': 'ListItem',
            position: 3,
            name: post.title,
            item: canonicalUrl
          }
        ]
      }
    ]
  };

  return (
    <Box
      sx={{
        maxWidth: 860,
        mx: 'auto',
        px: { xs: 2, sm: 3, md: 4 },
        py: { xs: 3, md: 4 }
      }}
    >
      <Helmet>
        <title>{`${post.title} | Toolso.me Blog`}</title>
        <meta name="description" content={post.description} />
        <link rel="canonical" href={canonicalUrl} />
        <meta property="og:type" content="article" />
        <meta property="og:title" content={post.title} />
        <meta property="og:description" content={post.description} />
        <script type="application/ld+json">{JSON.stringify(jsonLd)}</script>
      </Helmet>

      <ToolBreadcrumb
        items={[
          { title: 'All Tools', link: '/' },
          { title: 'Blog', link: '/blog' },
          { title: post.title }
        ]}
      />

      <Box mt={2.5} mb={3}>
        <Stack
          direction="row"
          flexWrap="wrap"
          gap={1.25}
          alignItems="center"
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
          {post.date && (
            <Typography variant="caption" color="text.secondary">
              {formatBlogDate(post.date)}
            </Typography>
          )}
          <Typography variant="caption" color="text.secondary">
            · {post.readMinutes} min read
          </Typography>
        </Stack>

        <Typography
          variant="h1"
          sx={{
            fontSize: 'clamp(1.55rem, 1.25rem + 1.1vw, 2.15rem)',
            fontWeight: 700,
            color: 'text.primary',
            lineHeight: 1.2,
            mb: 1.25
          }}
        >
          {post.title}
        </Typography>

        <Typography
          variant="body1"
          color="text.secondary"
          sx={{ fontSize: '1rem', lineHeight: 1.6, mb: 2 }}
        >
          {post.description}
        </Typography>

        <Stack direction="row" flexWrap="wrap" gap={1.25} alignItems="center">
          <Button
            size="small"
            variant="outlined"
            onClick={handleCopyUrl}
            startIcon={
              <Icon
                icon={copiedUrl ? 'lucide:check' : 'lucide:link-2'}
                fontSize={15}
              />
            }
            sx={{ textTransform: 'none', fontWeight: 500 }}
          >
            {copiedUrl ? 'Link Copied' : 'Copy Link'}
          </Button>
          <Button
            size="small"
            variant="outlined"
            component="a"
            href={shareOnXUrl}
            target="_blank"
            rel="noopener noreferrer"
            startIcon={<Icon icon="lucide:share-2" fontSize={15} />}
            sx={{ textTransform: 'none', fontWeight: 500 }}
          >
            Share on X
          </Button>
        </Stack>
      </Box>

      {/* Main article body */}
      <Box
        component="article"
        sx={{
          p: { xs: 2.25, sm: 3.5 },
          borderRadius: '12px',
          bgcolor: 'background.paper',
          border: `1px solid ${theme.palette.divider}`,
          '& .gt-prose h2': {
            fontSize: '1.25rem',
            fontWeight: 700,
            color: theme.palette.text.primary,
            margin: '1.75rem 0 0.75rem',
            lineHeight: 1.3
          },
          '& .gt-prose h2:first-of-type': {
            marginTop: 0
          },
          '& .gt-prose h3': {
            fontSize: '1.05rem',
            fontWeight: 600,
            color: theme.palette.text.primary,
            margin: '1.35rem 0 0.5rem'
          },
          '& .gt-prose p': {
            fontSize: '0.96rem',
            lineHeight: 1.72,
            color: theme.palette.text.secondary,
            margin: '0 0 1rem'
          },
          '& .gt-prose ul, & .gt-prose ol': {
            margin: '0 0 1rem',
            paddingLeft: '1.5rem',
            color: theme.palette.text.secondary,
            fontSize: '0.95rem',
            lineHeight: 1.7
          },
          '& .gt-prose li': {
            marginBottom: '0.4rem'
          },
          '& .gt-prose strong': {
            color: theme.palette.text.primary,
            fontWeight: 600
          },
          '& .gt-prose a': {
            color: theme.palette.primary.main,
            fontWeight: 500,
            textDecoration: 'underline',
            textUnderlineOffset: '2px'
          },
          '& .gt-prose code': {
            fontSize: '0.86em',
            padding: '0.12rem 0.38rem',
            borderRadius: '5px',
            bgcolor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.06)',
            color: theme.palette.text.primary
          },
          '& .gt-prose .gt-code-wrap': {
            position: 'relative',
            margin: '1rem 0 1.25rem'
          },
          '& .gt-prose pre': {
            margin: 0,
            padding: '1rem 4.75rem 1rem 1.1rem',
            borderRadius: '10px',
            overflowX: 'auto',
            bgcolor: isDark ? '#0D1017' : '#F4F6FA',
            border: `1px solid ${theme.palette.divider}`
          },
          '& .gt-prose pre code': {
            padding: 0,
            bgcolor: 'transparent',
            fontSize: '0.85rem',
            lineHeight: 1.6
          },
          '& .gt-prose .gt-code-copy-btn': {
            position: 'absolute',
            top: 8,
            right: 8,
            padding: '4px 10px',
            fontSize: '0.72rem',
            fontWeight: 600,
            borderRadius: '6px',
            border: `1px solid ${theme.palette.divider}`,
            background: theme.palette.background.paper,
            color: theme.palette.text.secondary,
            cursor: 'pointer'
          },
          '& .gt-prose .gt-code-copy-btn:hover': {
            color: theme.palette.primary.main,
            borderColor: theme.palette.primary.main
          },
          '& .gt-prose blockquote': {
            margin: '1rem 0',
            padding: '0.75rem 1rem',
            borderLeft: `3px solid ${theme.palette.primary.main}`,
            bgcolor: isDark
              ? 'rgba(133, 150, 245, 0.08)'
              : 'rgba(77, 97, 218, 0.06)',
            borderRadius: '0 8px 8px 0'
          },
          '& .gt-prose table': {
            width: '100%',
            borderCollapse: 'collapse',
            margin: '1rem 0 1.25rem',
            fontSize: '0.88rem'
          },
          '& .gt-prose th, & .gt-prose td': {
            border: `1px solid ${theme.palette.divider}`,
            padding: '0.6rem 0.75rem',
            textAlign: 'left'
          },
          '& .gt-prose th': {
            color: theme.palette.text.primary,
            fontWeight: 600,
            bgcolor: isDark ? 'rgba(255,255,255,0.03)' : '#F8F9FC'
          }
        }}
      >
        <div
          ref={contentRef}
          className="gt-prose"
          dangerouslySetInnerHTML={{ __html: renderedHtml }}
        />

        {post.sourceUrl && (
          <>
            <Divider sx={{ my: 2.5 }} />
            <Typography variant="caption" color="text.secondary">
              Reference:{' '}
              <a
                href={post.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                style={{ color: theme.palette.primary.main }}
              >
                {post.sourceUrl}
              </a>
            </Typography>
          </>
        )}
      </Box>

      {/* Related Toolso.me utilities */}
      {relatedToolCards.length > 0 && (
        <Box mt={4}>
          <Typography
            variant="h2"
            sx={{ fontSize: '1.05rem', fontWeight: 600, mb: 1.5 }}
          >
            Try the Related Free Tools
          </Typography>
          <Grid container spacing={2}>
            {relatedToolCards.map((tool) => {
              const accent = getCategoryAccent(tool.type, isDark);
              return (
                <Grid item xs={12} sm={6} key={tool.path}>
                  <Box
                    component="article"
                    className="gt-card"
                    sx={{
                      p: 2,
                      borderRadius: '12px',
                      bgcolor: 'background.paper',
                      border: `1px solid ${theme.palette.divider}`,
                      display: 'flex',
                      alignItems: 'center',
                      gap: 1.5,
                      transition: 'border-color 150ms ease-out',
                      '&:hover': { borderColor: accent.color }
                    }}
                  >
                    <Box
                      aria-hidden="true"
                      sx={{
                        width: 38,
                        height: 38,
                        borderRadius: '9px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        bgcolor: accent.bg,
                        color: accent.color,
                        flexShrink: 0
                      }}
                    >
                      <Icon icon={tool.icon} fontSize={19} />
                    </Box>
                    <Box sx={{ minWidth: 0 }}>
                      <Typography
                        variant="subtitle2"
                        sx={{ fontWeight: 600, lineHeight: 1.3 }}
                      >
                        <Link to={`/${tool.path}`} className="gt-card-link">
                          {t(tool.name)}
                        </Link>
                      </Typography>
                      <Typography
                        variant="caption"
                        color="text.secondary"
                        sx={{
                          display: 'block',
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis'
                        }}
                      >
                        {t(tool.shortDescription)}
                      </Typography>
                    </Box>
                  </Box>
                </Grid>
              );
            })}
          </Grid>
        </Box>
      )}

      {/* Sibling blog posts for strong internal linking */}
      {siblingPosts.length > 0 && (
        <Box mt={4}>
          <Typography
            variant="h2"
            sx={{ fontSize: '1.05rem', fontWeight: 600, mb: 1.5 }}
          >
            More from the Blog
          </Typography>
          <Grid container spacing={2}>
            {siblingPosts.map((other) => (
              <Grid item xs={12} sm={4} key={other.slug}>
                <Box
                  component="article"
                  className="gt-card"
                  sx={{
                    p: 2,
                    height: '100%',
                    borderRadius: '12px',
                    bgcolor: 'background.paper',
                    border: `1px solid ${theme.palette.divider}`,
                    '&:hover': { borderColor: theme.palette.primary.main }
                  }}
                >
                  <Typography
                    variant="subtitle2"
                    sx={{ fontWeight: 600, mb: 0.5, lineHeight: 1.35 }}
                  >
                    <Link to={`/blog/${other.slug}`} className="gt-card-link">
                      {other.title}
                    </Link>
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    {other.readMinutes} min read
                  </Typography>
                </Box>
              </Grid>
            ))}
          </Grid>
        </Box>
      )}
    </Box>
  );
}
