import { RouteObject } from 'react-router-dom';
import { lazy } from 'react';
import { USE_CASES } from '../data/useCases';
import { INFO_PAGES } from '../data/legalPages';

import { Helmet } from 'react-helmet';
import { Box, Typography, Link } from '@mui/material';

function NotFound() {
  return (
    <Box component="section" sx={{ py: 6, textAlign: 'center' }}>
      <Helmet>
        <title>Page not found | Toolso.me</title>
        <meta name="robots" content="noindex" />
      </Helmet>
      <Typography variant="h4" component="h1" gutterBottom>
        Page not found
      </Typography>
      <Link href="/">Browse all tools</Link>
    </Box>
  );
}

const Home = lazy(() => import('../pages/home'));
const ToolsByCategory = lazy(() => import('../pages/tools-by-category'));
const UseCaseLandingPage = lazy(() => import('../pages/use-cases'));
const GuidesPage = lazy(() => import('../pages/guides'));
const InfoPage = lazy(() => import('../pages/info'));
const BlogIndexPage = lazy(() => import('../pages/blog'));
const BlogPostPage = lazy(() => import('../pages/blog/post'));
const OnlineClipboardPage = lazy(() => import('../pages/online-clipboard'));
const TablesPage = lazy(() => import('../pages/tables'));
const ExtensionsPage = lazy(() => import('../pages/extensions'));

const StickyNotesPreview = lazy(
  () => import('../pages/extensions/StickyNotesPreview')
);
const TodoPage = lazy(() => import('../pages/extensions/TodoPage'));
const TimerPage = lazy(() => import('../pages/extensions/TimerPage'));
const Desk = lazy(() => import('../pages/desk'));
const routes: RouteObject[] = [
  { path: '/desk', element: <Desk /> },
  {
    path: '/',
    element: <Home />
  },
  {
    path: '/online-clipboard',
    element: <OnlineClipboardPage />
  },
  {
    path: '/tables',
    element: <TablesPage />
  },
  {
    path: '/extensions',
    element: <ExtensionsPage />
  },
  {
    path: '/extensions/desk',
    element: <ExtensionsPage />
  },
  {
    path: '/extensions/timer',
    element: <TimerPage />
  },
  {
    path: '/extensions/to-do',
    element: <TodoPage />
  },
  {
    path: '/extensions/sticky-notes',
    element: <StickyNotesPreview />
  },
  {
    path: '/guides',
    element: <GuidesPage />
  },
  {
    path: '/blog',
    element: <BlogIndexPage />
  },
  {
    path: '/blog/:slug',
    element: <BlogPostPage />
  },
  ...INFO_PAGES.map((page) => ({
    path: page.route,
    element: <InfoPage page={page} />
  })),
  {
    path: '/categories/:categoryName',
    element: <ToolsByCategory />
  },
  ...USE_CASES.map((page) => ({
    path: `/use-cases/${page.slug}`,
    element: <UseCaseLandingPage page={page} />
  })),
  {
    path: '*',
    element: <NotFound />
  }
];

export default routes;
