import React, { useRef, useState } from 'react';
import {
  Box,
  Button,
  IconButton,
  Stack,
  Typography,
  useTheme
} from '@mui/material';
import {
  CheckRounded,
  DownloadRounded,
  RemoveRounded,
  ReplayRounded
} from '@mui/icons-material';
import { Helmet } from 'react-helmet';
import ToolBreadcrumb from '@components/ToolBreadcrumb';
import { buildCanonicalUrl } from 'config/siteConfig';
import './sticky-preview.css';
import meta from '../../data/extensionManifestMeta.json';
import { markDownload } from 'lib/extensionDownload';
const sticky = meta['sticky-notes'];

const targets = ['Trail map', 'Packing list', 'Getting there'];
const colors = ['Honey', 'Mint', 'Sky', 'Rose'];

export default function StickyNotesPreview() {
  const theme = useTheme();
  const [target, attach] = useState(0);
  const [color, paint] = useState(0);
  const [text, write] = useState('Save the map before we lose signal.');
  const [collapsed, collapse] = useState(false);
  const editor = useRef<HTMLTextAreaElement>(null);
  const marker = useRef<HTMLButtonElement>(null);
  function open(i: number) {
    attach(i);
    collapse(false);
    requestAnimationFrame(() => editor.current?.focus({ preventScroll: true }));
  }
  function minimize() {
    collapse(true);
    requestAnimationFrame(() => marker.current?.focus({ preventScroll: true }));
  }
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
        <title>Sticky Notes browser extension | Toolso.me Desk</title>
        <link
          rel="canonical"
          href={buildCanonicalUrl('/extensions/sticky-notes')}
        />
        <meta
          name="description"
          content="Pin sticky notes to web pages. Download the extension, write offline and optionally sync selected notes with Toolso.me Desk."
        />
      </Helmet>
      <ToolBreadcrumb
        items={[
          { title: 'All Tools', link: '/' },
          { title: 'Extensions', link: '/extensions' },
          { title: 'Desk', link: '/extensions/desk' },
          { title: 'Sticky Notes' }
        ]}
      />
      <Stack
        direction="row"
        alignItems="center"
        gap={1.25}
        mt={3}
        flexWrap="wrap"
      >
        <img
          src="/images/extensions/icons/sticky-notes.svg"
          alt=""
          width={40}
          height={40}
        />
        <Typography
          variant="h1"
          sx={{
            fontSize: 'clamp(1.7rem,4vw,2.2rem)',
            fontWeight: 750,
            letterSpacing: '-.035em'
          }}
        >
          Sticky Notes
        </Typography>
        <Button
          href="/extensions/desk#notes"
          variant="outlined"
          sx={{ ml: 'auto', textTransform: 'none' }}
        >
          Manage my notes
        </Button>
      </Stack>
      <Typography color="text.secondary" sx={{ mt: 1 }}>
        Pin reminders to a page, a site or a specific element. Write offline or
        sync selected notes to your phone.
      </Typography>
      <Stack direction="row" gap={2} alignItems="center" flexWrap="wrap" my={2}>
        <Button
          variant="contained"
          href={sticky.downloadUrl}
          download={sticky.zipFile}
          onClick={(e) => markDownload(e, 'product')}
          startIcon={<DownloadRounded />}
          sx={{ textTransform: 'none', boxShadow: 'none' }}
        >
          Download ZIP
        </Button>
        <Typography variant="body2" color="text.secondary">
          Beta v{sticky.version} · {sticky.sizeLabel} · Desktop Chrome, Edge,
          Brave &amp; Arc
        </Typography>
      </Stack>
      <Typography component="h2" variant="h6" fontWeight={700} mt={3}>
        Try a sticky note
      </Typography>
      <Typography color="text.secondary" sx={{ mt: 0.5, mb: 2 }}>
        Choose a spot, edit the note, then collapse it into a marker.
      </Typography>
      <section
        className="note-demo"
        aria-label="Interactive Sticky Notes preview"
        data-dark={theme.palette.mode === 'dark'}
      >
        <div className="demo-window">
          <div className="demo-bar">
            <i aria-hidden="true" />
            field.guide / north-ridge
          </div>
          <div className="demo-landscape" />
          <h2>North Ridge</h2>
          <p>3 km loop · Easy · 50 minutes</p>
          <div className="demo-body">
            <div className="demo-targets">
              {targets.map((name, i) => (
                <button
                  key={name}
                  type="button"
                  aria-pressed={i === target}
                  onClick={() => open(i)}
                >
                  {name}
                </button>
              ))}
            </div>
            <div
              className="demo-anchor"
              data-tone={color}
              style={{ '--row': target } as React.CSSProperties}
            >
              {collapsed ? (
                <button
                  className="demo-marker"
                  ref={marker}
                  aria-label={'Open note on ' + targets[target]}
                  onClick={() => open(target)}
                >
                  <img
                    src="/images/extensions/icons/sticky-notes.svg"
                    width="30"
                    height="30"
                    alt=""
                  />
                </button>
              ) : (
                <div className="demo-paper">
                  <div>
                    On {targets[target]}
                    <IconButton
                      size="small"
                      aria-label="Collapse note"
                      onClick={minimize}
                      sx={{ color: 'inherit' }}
                    >
                      <RemoveRounded fontSize="small" />
                    </IconButton>
                  </div>
                  <textarea
                    ref={editor}
                    value={text}
                    dir="auto"
                    spellCheck={false}
                    aria-label="Sample sticky note"
                    placeholder="Write a reminder…"
                    onKeyDown={(e) => {
                      if (e.key === 'Escape') minimize();
                    }}
                    onChange={(e) => write(e.target.value)}
                  />
                  <footer>
                    {colors.map((name, i) => (
                      <button
                        type="button"
                        key={name}
                        data-tone={i}
                        aria-label={name}
                        aria-pressed={color === i}
                        onClick={() => paint(i)}
                      >
                        {color === i && <CheckRounded fontSize="inherit" />}
                      </button>
                    ))}
                  </footer>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>
      <Stack
        direction="row"
        mt={2}
        alignItems="center"
        justifyContent="space-between"
        gap={2}
        flexWrap="wrap"
      >
        <Typography variant="body2" color="text.secondary">
          This sample resets when you leave. It never syncs to your Desk.
        </Typography>
        <Button
          size="small"
          startIcon={<ReplayRounded />}
          sx={{ textTransform: 'none' }}
          onClick={() => {
            paint(0);
            open(0);
            write('Save the map before we lose signal.');
          }}
        >
          Reset demo
        </Button>
      </Stack>
      <Box
        component="section"
        mt={4}
        sx={{
          '& h2': { fontSize: '1.2rem', mb: 1, mt: 3 },
          '& p, & li': { color: 'text.secondary', lineHeight: 1.65 },
          '& a': { color: 'primary.main' }
        }}
      >
        <h2>Install on your computer</h2>
        <ol>
          <li>Extract the ZIP to a folder you’ll keep.</li>
          <li>
            Open your browser’s Extensions page and turn on Developer mode.
          </li>
          <li>
            Choose Load unpacked, select the toolsome-sticky-notes folder and
            pin Sticky Notes to the toolbar.
          </li>
        </ol>
        <h2>Use your notes on another device</h2>
        <p>
          Choose Sync in the extension and sign in with a passkey. Approve the
          connection in Desk, then return to the extension to select your notes.
          Use the same passkey on your phone at{' '}
          <a href="/extensions/desk#notes">My notes</a>. You only need the
          extension to place notes on web pages.
        </p>
        <h2>Permissions and privacy</h2>
        <p>
          Active tab and scripting place notes when you ask. The context menu
          adds a right-click shortcut. Storage keeps your notes on this device
          and alarms retry sync. Optional site access restores markers on sites
          you choose. Browser pages and embedded frames are unsupported.
        </p>
        <p>
          Sync needs access to toolso.me. Toolso.me can read synced notes and
          their placement details. Choose text-only sync to leave the site, page
          fingerprint and element selector on this device.{' '}
          <a href="/privacy">Read the privacy policy</a>.
        </p>
        <h2>Backups and updates</h2>
        <p>
          Export a backup from Sync before uninstalling or updating. To update,
          replace the files in the same folder and click Reload on your
          browser’s Extensions page. If you used the private 0.1 preview, keep
          it installed and copy your notes first. Its browser ID differs from
          this release.
        </p>
      </Box>
    </Box>
  );
}
