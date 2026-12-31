import React from 'react';
import { Box } from '@mui/material';
import { Link } from 'react-router-dom';
import { NorthEastRounded } from '@mui/icons-material';
import { BrandWordmark } from './BrandMark';
import { INFO_PAGES } from '../../data/legalPages';
import './siteFooter.css';

const columns = [
  {
    title: 'Workspace',
    links: [
      ['Desk', '/desk'],
      ['Board', '/online-whiteboard'],
      ['Online Clipboard', '/online-clipboard']
    ]
  },
  {
    title: 'Explore',
    links: [
      ['All tools', '/'],
      ['Browser extensions', '/extensions'],
      ['Guides', '/guides'],
      ['Blog', '/blog']
    ]
  },
  {
    title: 'Toolso.me',
    links: INFO_PAGES.map((page) => [page.navLabel, page.route])
  }
];
export default function SiteFooter() {
  return (
    <Box
      component="footer"
      className="site-end"
      sx={(theme) => ({
        '--rule': theme.palette.divider,
        '--secondary': theme.palette.text.secondary,
        '--highlight': theme.palette.primary.main,
        backgroundColor: theme.palette.background.paper
      })}
    >
      <div className="site-end-inner">
        <div className="site-end-grid">
          <div className="site-end-brand">
            <Link to="/" aria-label="Toolso.me home">
              <BrandWordmark markSize={30} />
            </Link>
            <p>Everyday tools, right in your browser.</p>
          </div>
          {columns.map(({ title, links }) => (
            <nav key={title} aria-label={'Footer ' + title}>
              <h2>{title}</h2>
              {links.map(([name, url]) => (
                <Link key={url} to={url}>
                  {name}
                </Link>
              ))}
            </nav>
          ))}
        </div>
        <div className="site-end-credit">
          <span>© {new Date().getFullYear()} Toolso.me</span>
          <span>
            MIT License <span aria-hidden="true">·</span> Powered by{' '}
            <a
              href="https://github.com/iib0011/omni-tools"
              target="_blank"
              rel="noopener noreferrer"
            >
              OmniTools <NorthEastRounded />
            </a>
          </span>
        </div>
      </div>
    </Box>
  );
}
