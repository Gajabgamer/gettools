import { withActivity } from '../../components/experience/activity';
import { NotFoundPage } from '../../config/routesConfig';
import { ErrorFallback, Pending } from '../../components/experience/Feedback';
import React, {
  useLayoutEffect,
  useEffect,
  useMemo,
  useRef,
  useState
} from 'react';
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
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Icon } from '@iconify/react';
import { marked } from 'marked';
import DOMPurify from 'dompurify';
import { useTranslation } from 'react-i18next';
import { useJournal } from '../../data/useJournal';
import { Story } from './index';
import { tools } from '@tools/index';
import { validNamespaces } from '../../i18n';
import { getCategoryAccent } from 'config/uiConfig';
import {
  PUBLISHER,
  buildCanonicalUrl,
  SITE_NAME,
  SITE_URL
} from 'config/siteConfig';
import { formatBlogDate } from '../../data/blog';

export default function BlogPostPage() {
  const { slug } = useParams<{ slug: string }>();
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';
  const navigate = useNavigate();
  const { t } = useTranslation(validNamespaces);
  const contentRef = useRef<HTMLDivElement | null>(null);
  const [copiedUrl, setCopiedUrl] = useState(false);

  const { post, posts, failed, missing, retry } = useJournal(slug);
  const [sections, setSections] = useState<string[]>([]);
  useLayoutEffect(() => {
    const list = [...(contentRef.current?.querySelectorAll('h2') || [])];
    setSections(
      list.map((el, i) => {
        el.id = 'section-' + i;
        return el.textContent || '';
      })
    );
  }, [post]);

  const renderedHtml = useMemo(() => {
    if (!post) return '';
    const rawHtml = marked.parse(post.body, {
      gfm: true,
      breaks: false
    }) as string;
    return DOMPurify.sanitize(rawHtml, {
      USE_PROFILES: { html: true },
      FORBID_TAGS: [
        'style',
        'form',
        'input',
        'button',
        'iframe',
        'video',
        'audio',
        'img'
      ],
      FORBID_ATTR: ['style', 'id', 'name']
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
      addedButtons.forEach((b) => {
        const parent = b.parentElement;
        const pre = parent?.querySelector('pre');
        if (parent && pre) parent.replaceWith(pre);
      });
    };
  }, [renderedHtml, navigate]);

  if (!post)
    return missing ? (
      <NotFoundPage />
    ) : failed ? (
      <ErrorFallback retry={retry} title="Couldn’t load this article" />
    ) : (
      <Pending kind="article" label="Loading article" />
    );

  const canonicalUrl = buildCanonicalUrl(`/blog/${post.slug}`);

  const relatedToolCards = post.relatedTools
    .map((route) => {
      const clean = route.replace(/^\/+/, '');
      return tools.find((item) => item.path === clean);
    })
    .filter((item): item is (typeof tools)[number] => Boolean(item));

  const siblingPosts = posts.filter((p) => p.slug !== post.slug).slice(0, 3);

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
        image: SITE_URL + post.cover,
        description: post.description,
        url: canonicalUrl,
        datePublished: post.date || undefined,
        dateModified: post.updated || post.date || undefined,
        author: {
          '@type': 'Organization',
          name: SITE_NAME,
          url: `${SITE_URL}/about`
        },
        publisher: PUBLISHER,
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
        maxWidth: 1100,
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
        <meta property="og:image" content={SITE_URL + post.cover} />
        <meta name="twitter:card" content="summary_large_image" />
        <meta property="og:title" content={post.title} />
        <meta property="og:description" content={post.description} />
        <script type="application/ld+json">
          {JSON.stringify(jsonLd).replace(/</g, '\\u003c')}
        </script>
      </Helmet>

      <Box textAlign="center" sx={{ maxWidth: 910, mx: 'auto', mb: 3 }}>
        <Stack
          direction="row"
          alignItems="center"
          justifyContent="center"
          gap={1.3}
          color="text.secondary"
          fontSize={14}
          flexWrap="wrap"
        >
          <Box
            component={Link}
            to="/blog"
            sx={{
              fontWeight: 650,
              color: 'primary.main',
              textDecoration: 'none'
            }}
          >
            ← Blog
          </Box>
          <span> / </span>
          <span>{post.category}</span>
          <span>·</span>
          <span>{post.readMinutes} min read</span>
        </Stack>
        <Typography
          variant="h1"
          sx={{
            fontSize: 'clamp(2rem,4vw,3.55rem)',
            letterSpacing: '-.047em',
            lineHeight: 1.09,
            fontWeight: 760,
            my: 2.5,
            overflowWrap: 'anywhere'
          }}
        >
          {post.title}
        </Typography>
        <Typography
          sx={{
            fontSize: { xs: '1.02rem', md: '1.19rem' },
            lineHeight: 1.6,
            maxWidth: 745,
            mx: 'auto',
            mb: 2.5
          }}
          color="text.secondary"
        >
          {post.description}
        </Typography>
        <Stack
          direction="row"
          alignItems="center"
          justifyContent="center"
          gap={1}
          flexWrap="wrap"
          mb={2.5}
        >
          <Typography variant="body2" fontWeight={650}>
            Toolso.me
          </Typography>
          <Typography variant="body2" color="text.secondary">
            · {formatBlogDate(post.date)}
            {post.updated !== post.date
              ? ' · Updated ' + formatBlogDate(post.updated)
              : ''}
          </Typography>
        </Stack>
        <Box
          component="img"
          src={post.cover}
          alt={post.coverAlt || ''}
          sx={{
            width: '100%',
            aspectRatio: '1200/690',
            objectFit: 'cover',
            display: 'block',
            borderRadius: 2.25,
            mb: 2.5
          }}
        />
        {post.coverCredit && (
          <Typography
            component="p"
            variant="caption"
            color="text.secondary"
            sx={{ mt: -1.5, mb: 2.5 }}
          >
            {post.coverCredit.kind === 'ai' ? (
              'Illustration generated with FLUX.1 Schnell'
            ) : (
              <>
                Photo by{' '}
                <a
                  href={post.coverCredit.source}
                  target="_blank"
                  rel="noreferrer"
                >
                  {post.coverCredit.creator}
                </a>{' '}
                ·{' '}
                <a
                  href="https://creativecommons.org/publicdomain/zero/1.0/"
                  target="_blank"
                  rel="noreferrer"
                >
                  CC0
                </a>{' '}
                · cropped
              </>
            )}
          </Typography>
        )}
        <Stack
          direction="row"
          justifyContent="center"
          flexWrap="wrap"
          gap={1.25}
          alignItems="center"
        >
          <Button
            size="small"
            variant="outlined"
            onClick={withActivity(handleCopyUrl)}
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

      <Box sx={{ maxWidth: 728, mx: 'auto' }}>
        {sections.length > 1 && (
          <Box
            component="details"
            sx={{
              borderBlock: '1px solid',
              borderColor: 'divider',
              py: 2,
              mb: 4,
              '& summary': { cursor: 'pointer', fontWeight: 650 },
              '& a': {
                display: 'block',
                mt: 1.5,
                textDecoration: 'none',
                color: 'primary.main'
              }
            }}
          >
            <summary>In this article</summary>
            {sections.map((h, i) => (
              <a key={i} href={'#section-' + i}>
                {h}
              </a>
            ))}
          </Box>
        )}
        <Box
          component="article"
          ref={contentRef}
          // eslint-disable-next-line tailwindcss/no-custom-classname -- Blog typography is defined in the site stylesheet.
          className="gt-prose"
          dangerouslySetInnerHTML={{ __html: renderedHtml }}
          sx={{
            fontSize: { xs: '1.04rem', md: '1.14rem' },
            lineHeight: 1.82,
            letterSpacing: '-.007em',
            overflowWrap: 'anywhere',
            '& p': { mb: '1.32em', mt: 0 },
            '& h2, & h3': {
              scrollMarginTop: 95,
              fontWeight: 720,
              mt: '1.85em',
              mb: 1.75,
              letterSpacing: '-.029em',
              lineHeight: 1.22
            },
            '& h2': { fontSize: '1.52em' },
            '& h3': { fontSize: '1.22em' },
            '& a': {
              color: 'primary.main',
              textUnderlineOffset: 4,
              textDecoration: 'underline'
            },
            '& ul,& ol': { pl: 3, mb: 3 },
            '& li': { mb: 1 },
            '& ul': { listStyle: 'disc' },
            '& ol': { listStyle: 'decimal' },
            '& li::marker': { color: 'primary.main' },
            '& blockquote': {
              borderLeft: 4,
              borderColor: 'primary.main',
              pl: 2.5,
              mx: 0,
              fontSize: '1.1em'
            },
            '& hr': { border: 0, borderTop: 1, borderColor: 'divider', my: 4 },
            '& code': {
              fontSize: '.87em',
              bgcolor: 'action.hover',
              borderRadius: 0.5,
              px: 0.5
            },
            '& pre code': { bgcolor: 'transparent', p: 0 },
            '& pre': {
              m: 0,
              p: 2.5,
              pt: 5.5,
              bgcolor: '#121a30',
              color: '#e5ebff',
              overflowX: 'auto',
              borderRadius: 2,
              lineHeight: 1.65
            },
            '& .gt-code-wrap': { position: 'relative', my: 3 },
            '& .gt-code-copy-btn': {
              position: 'absolute',
              right: 12,
              top: 9,
              color: '#fff',
              bgcolor: '#354364',
              fontSize: 13,
              fontWeight: 600,
              px: 1.3,
              py: 0.25,
              borderRadius: 1,
              cursor: 'pointer'
            },
            '& table': { display: 'block', overflowX: 'auto', mb: 3 },
            '& td,& th': {
              border: 1,
              borderColor: 'divider',
              p: 1.25,
              textAlign: 'left',
              fontSize: '.9em'
            }
          }}
        />
        {post.sourceUrl && (
          <Typography
            variant="body2"
            sx={{ mt: 4, color: 'text.secondary', overflowWrap: 'anywhere' }}
          >
            Source ·{' '}
            <a href={post.sourceUrl} rel="noopener noreferrer" target="_blank">
              {post.sourceUrl}
            </a>
          </Typography>
        )}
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
      </Box>
      <Divider sx={{ my: 5 }} />
      <Typography variant="h2" fontSize={26} fontWeight={700} mb={3}>
        Keep reading
      </Typography>
      <Grid container spacing={3}>
        {siblingPosts.map((item) => (
          <Grid item xs={12} sm={6} md={4} key={item.slug}>
            <Story post={item} />
          </Grid>
        ))}
      </Grid>
    </Box>
  );
}
