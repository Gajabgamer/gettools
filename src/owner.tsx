import { withActivity } from './components/experience/activity';
import {
  Pending,
  ErrorBoundary,
  TopProgressBar
} from './components/experience/Feedback';
import { lazy, Suspense } from 'react';
const Studio = lazy(() => import('./studio'));
const studio = location.pathname === '/admin/studio';
import { createRoot } from 'react-dom/client';
import { useEffect, useState } from 'react';
import {
  Box,
  Button,
  Card,
  Chip,
  Container,
  CssBaseline,
  IconButton,
  Stack,
  TextField,
  ThemeProvider,
  Typography,
  Tooltip,
  MenuItem,
  Alert,
  ToggleButton,
  ToggleButtonGroup,
  LinearProgress
} from '@mui/material';
import LockOutlined from '@mui/icons-material/LockOutlined';
import DarkModeOutlined from '@mui/icons-material/DarkModeOutlined';
import LightModeOutlined from '@mui/icons-material/LightModeOutlined';
import Refresh from '@mui/icons-material/Refresh';
import Logout from '@mui/icons-material/Logout';
import FileDownloadOutlined from '@mui/icons-material/FileDownloadOutlined';
import ArrowForward from '@mui/icons-material/ArrowForward';
import { BrandWordmark } from './components/layout/BrandMark';
import { lightTheme, darkTheme } from './config/muiConfig';
import { LIVE_EXTENSIONS } from './data/extensions';

type Row = {
  day: string;
  slug: string;
  country: string;
  source: string;
  via: string;
  downloads: number;
};
type Report = {
  rows: Row[];
  discovery?: (Omit<Row, 'downloads'> & {
    stage: 'view' | 'open' | 'detail' | 'intent';
    events: number;
  })[];
  totals: Pick<Row, 'slug' | 'downloads'>[];
  asOf: string;
  expires: number;
};
type Field = 'slug' | 'country' | 'source' | 'via';
const names = new Map(
  LIVE_EXTENSIONS.map((e) => [e.slug, e.name.replace('Toolso.me ', '')])
);
const countries = new Intl.DisplayNames('en', { type: 'region' });
const label = (key: Field, value: string) => {
  if (key === 'slug') return names.get(value) || value;
  if (key === 'country')
    return /^[A-Z]{2}$/.test(value) ? countries.of(value) || value : 'Unknown';
  const labels: Record<string, string> = {
    hub: 'Extension hub',
    home: 'Homepage',
    developer: 'Developer tools',
    screenshot: 'Screenshot tools',
    text: 'Text tools',
    image: 'Image tools',
    product: 'Product page',
    search: 'Site search',
    clipboard: 'Online Clipboard',
    'direct-or-unknown': 'Direct or unknown',
    'other-referral': 'Other referrals',
    github: 'GitHub',
    youtube: 'YouTube',
    whatsapp: 'WhatsApp',
    chatgpt: 'ChatGPT',
    linkedin: 'LinkedIn',
    producthunt: 'Product Hunt'
  };
  return (
    labels[value] ||
    value.replace('_', ' ').replace(/^./, (c) => c.toUpperCase())
  );
};
const fmt = (n: number) => n.toLocaleString('en');
const day = (d: Date) => d.toISOString().slice(0, 10);
const short = (d: Date) =>
  d.toLocaleDateString('en-GB', {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC'
  });
function bins(asOf: string, period: string) {
  const end = new Date(asOf.slice(0, 10) + 'T00:00:00Z');
  const n = period === 'Daily' ? 14 : 12;
  const step = period === 'Weekly' ? 7 : 1;
  const dates = Array.from({ length: n * 2 + 1 }, (_, i) => {
    const d = new Date(end);
    if (period === 'Monthly') d.setUTCMonth(d.getUTCMonth() + i - n * 2 + 1, 1);
    else d.setUTCDate(d.getUTCDate() + 1 + (i - n * 2) * step);
    return d;
  });
  return dates.slice(0, -1).map((date, i) => {
    const last = new Date(
      Math.min(end.getTime(), dates[i + 1].getTime() - 86400000)
    );
    return {
      start: day(date),
      end: day(last),
      title:
        period === 'Monthly'
          ? date.toLocaleDateString('en', {
              month: 'short',
              year: 'numeric',
              timeZone: 'UTC'
            })
          : short(date) + (step === 7 ? ' – ' + short(last) : ''),
      value: 0
    };
  });
}
function rank(rows: Row[], key: Field) {
  const by = new Map<string, number>();
  rows.forEach((r) => by.set(r[key], (by.get(r[key]) || 0) + r.downloads));
  return [...by].sort((a, b) => b[1] - a[1]);
}
const total = (rows: { downloads: number }[]) =>
  rows.reduce((n, r) => n + r.downloads, 0);
const panel = { p: { xs: 2, sm: 3 }, borderRadius: 2.25 };
const muted = { fontSize: 13, color: 'text.secondary' };
const fields: Field[] = ['slug', 'country', 'source', 'via'];
const titles = {
  slug: 'Extensions',
  country: 'Countries',
  source: 'Traffic sources',
  via: 'Download placements'
};
function Dashboard({ report }: { report: Report }) {
  const [period, change] = useState('Daily');
  const [filter, set] = useState({
    slug: '',
    country: '',
    source: '',
    via: ''
  });
  const buckets = bins(report.asOf, period);
  const bars = buckets.slice(buckets.length / 2);
  const start = bars[0].start;
  const within = report.rows.filter(
    (r) =>
      r.day >= buckets[0].start &&
      fields.every((k) => !filter[k] || filter[k] === r[k])
  );
  const current = within.filter((r) => r.day >= start);
  const journey = new Map<string, number[]>();
  function add(via: string, col: number, n: number) {
    const line = journey.get(via) ?? [0, 0, 0, 0, 0];
    line[col] += n;
    journey.set(via, line);
  }
  for (const row of report.discovery ?? []) {
    if (
      row.day >= start &&
      fields.every((k) => !filter[k] || filter[k] === row[k])
    )
      add(
        row.via,
        { view: 0, open: 1, detail: 2, intent: 3 }[row.stage],
        row.events
      );
  }
  for (const row of current) add(row.via, 4, row.downloads);
  const count = total(current);
  const previous = total(within) - count;
  const previousLabel =
    period === 'Daily'
      ? '14 days'
      : period === 'Weekly'
        ? '12 weeks'
        : '12 months';
  for (const row of current) {
    const bar = bars.find((b) => row.day >= b.start && row.day <= b.end);
    if (bar) bar.value += row.downloads;
  }
  const max = Math.max(1, ...bars.map((b) => b.value));
  const active = fields.filter((k) => filter[k]);
  const update = (key: Field, value: string) =>
    set({ ...filter, [key]: filter[key] === value ? '' : value });
  const history = report.totals.filter(
    (r) => !filter.slug || filter.slug === r.slug
  );
  const known = report.rows.filter(
    (r) => !filter.slug || filter.slug === r.slug
  );
  const csv = () => {
    const rows = [
      ['UTC day', 'Extension', 'Country', 'Source', 'Page', 'Downloads'],
      ...current.map((r) => [
        r.day,
        label('slug', r.slug),
        label('country', r.country),
        r.source,
        r.via,
        String(r.downloads)
      ])
    ];
    const blob = new Blob(
      [
        rows
          .map((row) =>
            row.map((x) => '"' + x.replaceAll('"', '""') + '"').join(',')
          )
          .join('\r\n')
      ],
      { type: 'text/csv' }
    );
    const a = document.createElement('a');
    a.download = 'toolsome-' + start + '.csv';
    a.href = URL.createObjectURL(blob);
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  return (
    <Stack spacing={2.25}>
      <Stack
        spacing={1.5}
        direction={{ xs: 'column', sm: 'row' }}
        alignItems={{ sm: 'center' }}
        justifyContent="space-between"
      >
        <Box>
          <Typography
            variant="h4"
            component="h1"
            fontWeight={750}
            sx={{ fontSize: { xs: 25, sm: 32 } }}
          >
            Extension analytics
          </Typography>
          <Typography sx={muted}>
            {short(new Date(start))} – {short(new Date(report.asOf))} · UTC ·
            Updated {report.asOf.slice(11, 16)}
          </Typography>
        </Box>
        <Stack direction="row" spacing={1} alignItems="center">
          <TextField
            select
            size="small"
            label="Extension"
            sx={{ minWidth: 0, flex: 1, width: { sm: 210 } }}
            value={filter.slug}
            onChange={(e) => set({ ...filter, slug: e.target.value })}
            SelectProps={{ displayEmpty: true }}
            InputLabelProps={{ shrink: true }}
          >
            <MenuItem value="">All extensions</MenuItem>
            {[...names].map(([k, v]) => (
              <MenuItem key={k} value={k}>
                {v}
              </MenuItem>
            ))}
          </TextField>
          <Button
            variant="outlined"
            disabled={!count}
            startIcon={<FileDownloadOutlined />}
            onClick={csv}
          >
            CSV
          </Button>
        </Stack>
      </Stack>
      {!!active.length && (
        <Stack direction="row" gap={1} flexWrap="wrap">
          {active.map((k) => (
            <Chip
              key={k}
              size="small"
              label={label(k, filter[k])}
              onDelete={() => update(k, '')}
            />
          ))}
          <Button
            size="small"
            onClick={() => set({ slug: '', country: '', source: '', via: '' })}
          >
            Clear filters
          </Button>
        </Stack>
      )}
      <Card sx={panel}>
        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          gap={1.5}
          justifyContent="space-between"
          alignItems={{ sm: 'center' }}
        >
          <Box>
            <Typography sx={muted}>Filtered downloads</Typography>
            <Stack direction="row" spacing={1.5} alignItems="center">
              <Typography variant="h4" fontWeight={750}>
                {fmt(count)}
              </Typography>
              <Typography sx={muted}>
                {previous
                  ? (count > previous ? '+' : '') +
                    fmt(count - previous) +
                    ' vs. previous ' +
                    previousLabel
                  : 'No recorded downloads in prior period'}
              </Typography>
            </Stack>
          </Box>
          <ToggleButtonGroup
            value={period}
            exclusive
            color="primary"
            size="small"
            onChange={(_, p) => p && change(p)}
          >
            {['Daily', 'Weekly', 'Monthly'].map((p) => (
              <ToggleButton key={p} value={p} sx={{ px: { xs: 1.4, sm: 2 } }}>
                {p}
              </ToggleButton>
            ))}
          </ToggleButtonGroup>
        </Stack>
        <Box sx={{ position: 'relative', mt: 2.5 }}>
          <Box
            sx={{
              display: 'flex',
              gap: { xs: 0.35, sm: 1.2 },
              alignItems: 'end',
              height: 154,
              borderBottom: 1,
              borderColor: 'divider',
              background:
                'repeating-linear-gradient(to top, transparent 0 37px, rgba(120,135,165,.13) 37px 38px)'
            }}
          >
            {bars.map((b) => (
              <Tooltip
                key={b.start}
                title={b.title + ' · ' + fmt(b.value)}
                enterTouchDelay={0}
              >
                <Box
                  tabIndex={0}
                  aria-label={b.title + ' · ' + fmt(b.value)}
                  sx={{
                    flex: 1,
                    display: 'flex',
                    alignItems: 'end',
                    height: '100%',
                    justifyContent: 'center',
                    position: 'relative',
                    '&:hover': { bgcolor: 'action.hover' }
                  }}
                >
                  <Box
                    sx={{
                      width: '76%',
                      maxWidth: 44,
                      borderRadius: '6px 6px 0 0',
                      bgcolor: 'primary.main',
                      height: b.value ? Math.max(4, (125 * b.value) / max) : 2,
                      opacity: b.value ? 1 : 0.25
                    }}
                  />
                  {b.value > 0 && (
                    <Typography
                      sx={{
                        position: 'absolute',
                        bottom: Math.max(4, (125 * b.value) / max) + 2,
                        fontSize: 12,
                        display: { xs: 'none', sm: 'block' }
                      }}
                    >
                      {fmt(b.value)}
                    </Typography>
                  )}
                </Box>
              </Tooltip>
            ))}
          </Box>
          {!count && (
            <Box
              sx={{
                position: 'absolute',
                inset: 0,
                display: 'grid',
                placeItems: 'center',
                pointerEvents: 'none'
              }}
            >
              <Typography
                sx={{ ...muted, px: 2, py: 1, bgcolor: 'background.paper' }}
              >
                No filtered downloads in this period
              </Typography>
            </Box>
          )}
        </Box>
        <Stack direction="row" justifyContent="space-between" mt={1}>
          {[
            bars[0],
            bars[Math.floor(bars.length / 2)],
            bars[bars.length - 1]
          ].map((b) => (
            <Typography key={b.start} sx={{ ...muted, fontSize: 11 }}>
              {b.title}
            </Typography>
          ))}
        </Stack>
        {period === 'Monthly' && (
          <Typography mt={1} sx={muted}>
            The current month is still in progress.
          </Typography>
        )}
      </Card>
      <Card sx={panel}>
        <Typography variant="h6" component="h2" fontSize={18}>
          Extension discovery
        </Typography>
        <Typography sx={muted}>
          Events by placement. Direct visits can skip steps. ZIPs served include
          earlier downloads and exclude repeat requests.
        </Typography>
        {journey.size ? (
          <Box
            sx={{
              overflowX: 'auto',
              mt: 1,
              '& table': {
                width: '100%',
                borderCollapse: 'collapse',
                textAlign: 'right',
                fontVariantNumeric: 'tabular-nums'
              },
              '& td,& th': {
                p: 1,
                fontSize: 14,
                whiteSpace: 'nowrap',
                borderBottom: '1px solid',
                borderColor: 'divider'
              },
              '& th:first-of-type': { textAlign: 'left' }
            }}
          >
            <table aria-label="Extension discovery by placement">
              <thead>
                <tr>
                  {[
                    'Placement',
                    'Seen',
                    'Clicked',
                    'Details opened',
                    'Download clicks',
                    'ZIPs served'
                  ].map((title) => (
                    <th scope="col" key={title}>
                      {title}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {[...journey].map(([via, line]) => (
                  <tr key={via}>
                    <th scope="row">
                      <Button
                        size="small"
                        sx={{ textTransform: 'none' }}
                        onClick={() => update('via', via)}
                      >
                        {label('via', via)}
                      </Button>
                    </th>
                    {line.map((n, i) => (
                      <td key={i}>{fmt(n)}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </Box>
        ) : (
          <Typography sx={muted}>No activity in this period.</Typography>
        )}
      </Card>
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' },
          gap: 2.25,
          alignItems: 'stretch'
        }}
      >
        {fields.map((k) => {
          const data = rank(current, k);
          return (
            <Card key={k} sx={panel}>
              <Stack
                direction="row"
                alignItems="center"
                justifyContent="space-between"
              >
                <Typography variant="h6" component="h2" fontSize={18}>
                  {titles[k]}
                </Typography>
                <Chip label={data.length} size="small" />
              </Stack>
              {!data.length && (
                <Typography py={2} sx={muted}>
                  No downloads yet
                </Typography>
              )}
              <Box sx={{ maxHeight: 300, overflowY: 'auto', mt: 1 }}>
                {data.map(([v, n]) => (
                  <Box
                    component="button"
                    key={v}
                    onClick={() => update(k, v)}
                    aria-pressed={filter[k] === v}
                    sx={{
                      display: 'block',
                      width: '100%',
                      border: 0,
                      bgcolor: 'transparent',
                      color: 'text.primary',
                      font: 'inherit',
                      cursor: 'pointer',
                      p: 1,
                      borderRadius: 1,
                      '&:hover': { bgcolor: 'action.hover' }
                    }}
                  >
                    <Stack direction="row" alignItems="center" gap={1} mb={0.8}>
                      <Typography
                        variant="body2"
                        textAlign="left"
                        flex={1}
                        fontWeight={550}
                      >
                        {label(k, v)}
                      </Typography>
                      <Typography sx={muted}>
                        {Math.round((100 * n) / count)}%
                      </Typography>
                      <b>{fmt(n)}</b>
                      <ArrowForward fontSize="inherit" color="action" />
                    </Stack>
                    <LinearProgress
                      variant="determinate"
                      value={(100 * n) / count}
                      sx={{
                        borderRadius: 4,
                        height: 5,
                        bgcolor: 'action.hover'
                      }}
                    />
                  </Box>
                ))}
              </Box>
            </Card>
          );
        })}
      </Box>
      <Card sx={panel}>
        <Typography fontWeight={650}>
          Public counter · {fmt(total(history))}{' '}
          {filter.slug ? label('slug', filter.slug) : 'across all extensions'}
        </Typography>
        <Typography sx={muted}>
          {fmt(total(history) - total(known))} downloads outside the available
          filtered history, including earlier crawler requests. The public total
          ignores date, country, source and page filters.
        </Typography>
        <Typography mt={1} sx={muted}>
          Charts show successful download requests after bot and repeat
          filtering. They don’t measure installs. Select a row to filter all
          charts. Untagged links may appear as direct or unknown.
        </Typography>
      </Card>
    </Stack>
  );
}

async function api(action: string, input: Record<string, unknown> = {}) {
  const r = await fetch(studio ? '/admin/studio/api' : '/admin/analytics/api', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    cache: 'no-store',
    body: JSON.stringify({ action, ...input })
  });
  if (!r.ok)
    throw new Error(
      (await r.json().catch(() => ({}))).error ||
        'Session expired or unavailable. Sign in again.'
    );
  return r.json();
}
function Owner() {
  const [dark, toggle] = useState(
    () =>
      localStorage.theme === 'dark' ||
      (!['light', 'dark'].includes(localStorage.theme) &&
        matchMedia('(prefers-color-scheme: dark)').matches)
  );
  const [report, show] = useState<Report | null>(null);
  const [busy, loading] = useState(true);
  const [error, fail] = useState('');
  const refresh = async () => {
    loading(true);
    fail('');
    try {
      const status = await api('status');
      show(
        status.current
          ? studio
            ? { rows: [], totals: [], expires: status.expires, asOf: '' }
            : await api('report')
          : null
      );
    } catch {
      if (!studio) show(null);
      fail('Unable to check access. Please refresh.');
    } finally {
      loading(false);
    }
  };
  useEffect(() => {
    refresh();
    const restore = (e: PageTransitionEvent) => {
      if (e.persisted) location.reload();
    };
    window.addEventListener('pageshow', restore);
    return () => window.removeEventListener('pageshow', restore);
  }, []);
  useEffect(() => {
    if (!report) return;
    const timer = setTimeout(
      () => show(null),
      Math.max(0, report.expires - Date.now())
    );
    const check = () => {
      if (!document.hidden) refresh();
    };
    document.addEventListener('visibilitychange', check);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', check);
    };
  }, [report]);
  const logout = () => window.location.assign('/cdn-cgi/access/logout');
  return (
    <ThemeProvider theme={dark ? darkTheme : lightTheme}>
      <CssBaseline />
      <Box
        component="header"
        sx={{
          bgcolor: 'background.paper',
          borderBottom: 1,
          borderColor: 'divider'
        }}
      >
        <Container maxWidth="lg">
          <Stack direction="row" alignItems="center" height={66} gap={0.5}>
            <Box
              component="a"
              href="/"
              sx={{ mr: 'auto', textDecoration: 'none' }}
            >
              <BrandWordmark
                markSize={32}
                compact={studio && !!report && window.innerWidth < 375}
              />
            </Box>
            <Chip
              size="small"
              icon={<LockOutlined />}
              label="Owner only"
              sx={{ mr: 1, display: { xs: 'none', sm: 'inline-flex' } }}
            />
            <Button
              size="small"
              href={studio ? '/admin/analytics' : '/admin/studio'}
            >
              {studio ? 'Analytics' : 'Studio'}
            </Button>
            <IconButton aria-label="Change theme" onClick={() => toggle(!dark)}>
              {dark ? <LightModeOutlined /> : <DarkModeOutlined />}
            </IconButton>
            {report && (
              <>
                <IconButton
                  aria-label="Refresh"
                  sx={{ display: studio ? 'none' : 'inline-flex' }}
                  disabled={busy}
                  onClick={withActivity(refresh)}
                >
                  <Refresh />
                </IconButton>
                <IconButton
                  aria-label="Sign out"
                  disabled={busy}
                  onClick={logout}
                >
                  <Logout />
                </IconButton>
              </>
            )}
          </Stack>
        </Container>
      </Box>
      {busy && <LinearProgress />}
      <Container maxWidth="lg" component="main" sx={{ py: { xs: 3, sm: 5 } }}>
        {!!error && (
          <Alert severity="error" sx={{ mb: 2 }}>
            {error}
          </Alert>
        )}
        {report ? (
          studio ? (
            <Suspense fallback={<Pending kind="form" />}>
              <Studio api={api} />
            </Suspense>
          ) : (
            <Dashboard report={report} />
          )
        ) : (
          <Card
            sx={{
              ...panel,
              maxWidth: 420,
              mx: 'auto',
              mt: '10vh',
              textAlign: 'center',
              p: 3
            }}
          >
            {busy ? (
              <LinearProgress />
            ) : (
              <Stack spacing={2}>
                <Typography variant="h6">Sign in to continue</Typography>
                <Button variant="contained" onClick={() => location.reload()}>
                  Continue with Cloudflare Access
                </Button>
              </Stack>
            )}
          </Card>
        )}
      </Container>
    </ThemeProvider>
  );
}
createRoot(document.getElementById('root')!).render(
  <ErrorBoundary>
    <TopProgressBar />
    <Owner />
  </ErrorBoundary>
);
