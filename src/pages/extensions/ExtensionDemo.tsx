import React from 'react';
import { useProductView } from 'lib/extensionDiscovery';
import { Box, Button, useTheme } from '@mui/material';
import {
  CloudSyncOutlined,
  DashboardOutlined,
  DownloadRounded,
  ExpandMoreRounded,
  InstallDesktopRounded,
  ReplayRounded,
  ShieldOutlined,
  TimerOutlined,
  BackupOutlined
} from '@mui/icons-material';
import { Helmet } from 'react-helmet';
import ToolBreadcrumb from '@components/ToolBreadcrumb';
import { buildCanonicalUrl } from 'config/siteConfig';
import DeskShare, { shareInfo } from './DeskShare';
import { markDownload } from 'lib/extensionDownload';
import meta from '../../data/extensionManifestMeta.json';
import './extension-demo.css';

type Props = {
  slug: 'to-do' | 'sticky-notes' | 'timer';
  onReset: () => void;
  children: React.ReactNode;
};

export default function ExtensionDemo({ slug, onReset, children }: Props) {
  const { palette } = useTheme();
  const todo = slug === 'to-do';
  const timer = slug === 'timer';
  const board = slug === 'sticky-notes';
  const card = shareInfo(slug);
  const product = card.name;
  const section = timer ? 'timer' : todo ? 'tasks' : 'notes';
  const zip = meta[slug];
  const placement = useProductView(slug);
  const description = timer
    ? 'Start a focus session, count down or time a lap from your toolbar.'
    : todo
      ? 'Break tasks into steps and start a focus timer right in your tab.'
      : 'Pin a note to a page, a whole site or one spot on the page.';
  const guides = [
    {
      icon: InstallDesktopRounded,
      title: 'Install the extension',
      content: (
        <>
          <p>
            For Chrome, Edge, Brave and Arc on desktop. Beta v{zip.version} ·{' '}
            {zip.sizeLabel}
          </p>
          <ol>
            <li>Extract the ZIP to a folder you’ll keep.</li>
            <li>
              Open your browser’s Extensions page and turn on{' '}
              <strong>Developer mode</strong>.
            </li>
            <li>
              Choose <strong>Load unpacked</strong> and select the{' '}
              <strong>toolsome-{slug}</strong> folder containing manifest.json.
              Pin {product} to your toolbar.
            </li>
          </ol>
        </>
      )
    },
    timer
      ? {
          icon: TimerOutlined,
          title: 'Alerts and tones',
          content: (
            <p>
              Open the bell and select Test alert. If your system hides
              notifications, choose Use floating banner in the extension. Keep
              your browser running. For a synced timer in Desk, enable
              background alerts on the device that should notify you. Sleep and
              Focus mode can delay alerts. The demo is silent.
            </p>
          )
        }
      : todo
        ? {
            icon: TimerOutlined,
            title: 'Focus timers',
            content: (
              <p>
                Choose Focus on a task or subtask. Start a 25-minute session
                with a 5-minute break, set a countdown or run a stopwatch. The
                installed extension keeps time when you close the popup.
              </p>
            )
          }
        : {
            icon: BackupOutlined,
            title: 'Backups and updates',
            content: (
              <>
                <p>
                  Export a backup from Sync before updating or uninstalling. To
                  update, replace the files in the same folder and select{' '}
                  <strong>Reload</strong> on your browser’s Extensions page.
                </p>
                <p>
                  If you used the private 0.1 preview, copy your notes before
                  removing it. The preview uses a different extension ID.
                </p>
              </>
            )
          },
    {
      icon: CloudSyncOutlined,
      title: 'Sync across devices',
      content: (
        <>
          {timer ? (
            <p>
              Choose Connect to Desk in Timer settings. Sign in and approve
              Timer to control one shared session. Your local timer stays
              separate.
            </p>
          ) : (
            <p>
              Open <strong>{todo ? 'Sync & settings' : 'Sync'}</strong> in{' '}
              {product}. Sign in with your Desk passkey, approve the connection
              in Desk and choose which {section} to sync.
            </p>
          )}
          <p>
            On your phone, sign in to <a href={'/desk/app#' + section}>Desk</a>{' '}
            with the same passkey and open{' '}
            {timer ? 'Timer' : todo ? 'To-Do' : 'Notes'}.
          </p>
        </>
      )
    },
    {
      icon: ShieldOutlined,
      title: 'Permissions and privacy',
      content: (
        <>
          {timer ? (
            <p>
              Storage keeps your session and settings. Alarms check the
              deadline. An offscreen audio player plays your cue. Notifications
              and access to toolso.me for sync are optional.
            </p>
          ) : todo ? (
            <p>
              Tasks are stored on this device. Alarms run timers and retry sync.
              Timer notifications and access to toolso.me for sync are optional.
            </p>
          ) : (
            <>
              <p>
                The extension uses active tab and scripting access to place
                notes. Right-click to add a note. Optional site access restores
                markers on selected sites or all supported sites. Change access
                in Settings. Browser settings pages and embedded frames aren’t
                supported.
              </p>
              <p>
                Notes are stored on this device. Alarms retry sync, which needs
                access to toolso.me. Choose <strong>text-only sync</strong> to
                keep the site, page fingerprint and element selector on this
                device. Manual titles and styles sync with the note. Saved page
                links and suggested page titles stay on this device.
              </p>
              <p>
                Use <strong>Share note</strong> to send a copy. The website is
                optional. Review the preview before sending.
              </p>
            </>
          )}
          <p>
            Toolso.me can read{' '}
            {timer
              ? 'the timing and mode of sessions you sync'
              : todo
                ? 'tasks you sync'
                : 'synced notes and any placement details you include'}
            . <a href="/privacy">Privacy policy</a>
          </p>
        </>
      )
    }
  ];
  return (
    <Box
      className="ext-demo"
      data-todo-dark={palette.mode === 'dark'}
      sx={{
        '--hub-border': palette.divider,
        '--hub-surface': palette.background.paper,
        '--hub-muted': palette.text.secondary,
        '--hub-primary': palette.primary.main,
        maxWidth: 984,
        mx: 'auto',
        px: { xs: 2, sm: 3, md: 4 },
        py: { xs: 3, md: 4 }
      }}
    >
      <Helmet>
        <title>{product + ' browser extension | Toolso.me Desk'}</title>
        <link rel="canonical" href={card.url} />
        <meta
          property="og:title"
          content={product + ' browser extension | Toolso.me Desk'}
        />
        <meta property="og:url" content={card.url} />
        <meta property="og:type" content="website" />
        <meta property="og:description" content={card.description} />
        <meta property="og:image" content={buildCanonicalUrl(card.image)} />
        <meta property="og:image:alt" content={card.alt} />
        <meta property="og:image:width" content="1200" />
        <meta property="og:image:height" content="630" />
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:title" content={card.title} />
        <meta name="twitter:description" content={card.description} />
        <meta name="twitter:image" content={buildCanonicalUrl(card.image)} />
        <meta name="twitter:image:alt" content={card.alt} />
        <meta name="description" content={card.description} />
      </Helmet>
      <ToolBreadcrumb
        items={[
          { title: 'All Tools', link: '/' },
          { title: 'Extensions', link: '/extensions' },
          { title: 'Desk', link: '/extensions/desk' },
          { title: product }
        ]}
      />
      <div className="demo-intro">
        <div>
          <h1>
            <img
              src={'/images/extensions/icons/' + slug + '.svg'}
              alt=""
              width="38"
              height="38"
            />
            {product}
          </h1>
          <p>{description}</p>
        </div>
        <div className="demo-links">
          <Button
            variant="contained"
            size="small"
            href={zip.downloadUrl}
            download={zip.zipFile}
            onClick={(event) => markDownload(event, placement)}
            startIcon={<DownloadRounded />}
          >
            Download ZIP
          </Button>
          <Button
            variant="outlined"
            size="small"
            href={board ? '/board' : '/desk/app#' + section}
            aria-label={
              board ? 'Open Board' : 'Open Desk · Manage my ' + section
            }
            startIcon={<DashboardOutlined />}
          >
            {board ? 'Open Board' : 'Open Desk'}
          </Button>
          <DeskShare key={slug} slug={slug} productPage />
        </div>
      </div>
      <section className="demo-stage" aria-label={product + ' demo'}>
        <div className="demo-controls">
          <h2>Try {product}</h2>
          <Button
            size="small"
            startIcon={<ReplayRounded />}
            onClick={onReset}
            aria-label="Reset demo"
          >
            Reset
          </Button>
        </div>
        <p className="demo-hint">
          {timer
            ? 'Try a ten-second countdown.'
            : todo
              ? 'Open a task to see its steps.'
              : 'Drag the note by its top bar.'}{' '}
          Demo changes aren’t saved.
        </p>
        {children}
      </section>
      <section className="demo-guides" aria-label={product + ' help'}>
        {guides.map(({ title, icon: Icon, content }) => (
          <details key={title}>
            <summary>
              <Icon />
              {title}
              <ExpandMoreRounded />
            </summary>
            <div>{content}</div>
          </details>
        ))}
      </section>
    </Box>
  );
}
