import { withActivity } from '../../components/experience/activity';
import ExtensionOffer from '@components/ExtensionOffer';
import { LIVE_EXTENSIONS } from '../../data/extensions';
import { markDownload } from 'lib/extensionDownload';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Checkbox,
  Divider,
  FormControlLabel,
  Grid,
  LinearProgress,
  Stack,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
  useTheme
} from '@mui/material';
import { Helmet } from 'react-helmet';
import { Link, useSearchParams } from 'react-router-dom';
import { Icon } from '@iconify/react';
import QRCode from 'qrcode';
import imageCompression from 'browser-image-compression';
import ToolBreadcrumb from '@components/ToolBreadcrumb';
import { PUBLISHER, buildCanonicalUrl, SITE_URL } from 'config/siteConfig';
import ShareButton from '@components/ShareButton';
import {
  decryptBytes,
  decryptText,
  encryptBytes,
  encryptText,
  generateClipKey,
  importClipKey
} from '@utils/clipCrypto';

type ClipMode = 'text' | 'image' | 'file';
type TabMode = 'send' | 'retrieve';
type TtlOption = '15m' | '1h' | '24h';

interface RemoteFile {
  id: string;
  name: string;
  mimeType: string;
  sizeBytes: number;
  downloaded: boolean;
}

interface RetrievedClip {
  code: string;
  kind: ClipMode;
  text: string;
  encrypted: boolean;
  burnAfterRead: boolean;
  expiresAt: number;
  burned: boolean;
  files: RemoteFile[];
  keyString?: string;
}

const MAX_FILE_BYTES = 5 * 1024 * 1024;
const MAX_CLIP_BYTES = 10 * 1024 * 1024;
const MAX_FILES = 3;

const BLOCKED_EXTENSIONS = new Set([
  'html',
  'htm',
  'xhtml',
  'svg',
  'exe',
  'bat',
  'cmd',
  'com',
  'scr',
  'apk',
  'msi',
  'ps1',
  'js',
  'mjs',
  'cjs',
  'vbs',
  'jar',
  'dll',
  'sh'
]);

const FAQS = [
  {
    q: 'How long are shared clips and files stored?',
    a: 'You choose the expiry: 15 minutes (default), 1 hour, or 24 hours. Once expired, Cloudflare automatically deletes the text, image, or file chunks. You can also enable Delete after reading or click Delete Now anytime.'
  },
  {
    q: 'How does the optional encryption work?',
    a: 'When Encrypt (QR / Link only) is turned on, your browser encrypts the text or file bytes locally using AES-GCM 256-bit before uploading. The secret key sits only in the #hash fragment of the share link and QR code, so our server never receives or reads the key.'
  },
  {
    q: 'What file sizes and types are supported?',
    a: 'You can send up to 100 KB of text, or up to 3 images/files (5 MB each, 10 MB total per 6-digit PIN). For visitor safety, unencrypted executable and script files (.html, .svg, .exe, .js, etc.) are blocked.'
  },
  {
    q: 'Can I paste a screenshot straight from my clipboard?',
    a: 'Yes. Switch to the Images tab and press Ctrl+V (or Cmd+V) to attach a screenshot directly. Optional auto-compression shrinks large PNG or JPEG captures before sending.'
  }
];

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function formatCountdown(ms: number): string {
  if (ms <= 0) return 'Expired';
  const totalSec = Math.floor(ms / 1000);
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  if (h > 0) return `${h}h ${m}m ${String(s).padStart(2, '0')}s`;
  return `${m}m ${String(s).padStart(2, '0')}s`;
}

function getExt(name: string): string {
  const dot = name.lastIndexOf('.');
  return dot === -1 ? '' : name.slice(dot + 1).toLowerCase();
}

export interface OnlineClipboardProps {
  embedded?: boolean;
  defaultMode?: ClipMode;
  defaultEncrypt?: boolean;
  defaultBurn?: boolean;
}

export default function OnlineClipboardPage({
  embedded = false,
  defaultMode = 'text',
  defaultEncrypt = false,
  defaultBurn = false
}: OnlineClipboardProps = {}) {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';
  const [searchParams, setSearchParams] = useSearchParams();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [tab, setTab] = useState<TabMode>('send');
  const [mode, setMode] = useState<ClipMode>(defaultMode);

  // Send state
  const [text, setText] = useState('');
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [ttl, setTtl] = useState<TtlOption>('15m');
  const [encrypt, setEncrypt] = useState(defaultEncrypt);
  const [burnAfterRead, setBurnAfterRead] = useState(defaultBurn);
  const [autoCompress, setAutoCompress] = useState(true);
  const [sending, setSending] = useState(false);
  const [uploadStatus, setUploadStatus] = useState('');
  const [error, setError] = useState('');

  // Sent result state
  const [sentCode, setSentCode] = useState<string | null>(null);
  const [sentExpiresAt, setSentExpiresAt] = useState<number | null>(null);
  const [sentLink, setSentLink] = useState('');
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [sentEncrypted, setSentEncrypted] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [showExtSteps, setShowExtSteps] = useState(false);

  // Retrieve state
  const [retrieveCode, setRetrieveCode] = useState('');
  const [retrieveKey, setRetrieveKey] = useState('');
  const [needsKey, setNeedsKey] = useState(false);
  const [retrieving, setRetrieving] = useState(false);
  const [retrieved, setRetrieved] = useState<RetrievedClip | null>(null);
  const [previewUrls, setPreviewUrls] = useState<Record<string, string>>({});
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  // Live countdown ticker
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!sentExpiresAt && !retrieved?.expiresAt) return;
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [sentExpiresAt, retrieved?.expiresAt]);

  // Revoke preview blob URLs on unmount
  useEffect(() => {
    return () => {
      Object.values(previewUrls).forEach((u) => URL.revokeObjectURL(u));
    };
  }, [previewUrls]);

  const flashCopied = (label: string) => {
    setCopiedKey(label);
    window.setTimeout(() => setCopiedKey(null), 1800);
  };

  const handleRetrieve = useCallback(
    async (explicitCode?: string, explicitKey?: string) => {
      const code = (explicitCode ?? retrieveCode)
        .replace(/\D/g, '')
        .slice(0, 6);
      const keyStr = (explicitKey ?? retrieveKey).trim();
      if (code.length !== 6) {
        setError('Enter a 6-digit numeric retrieval code.');
        return;
      }

      setError('');
      setNeedsKey(false);
      setRetrieving(true);
      setRetrieved(null);
      Object.values(previewUrls).forEach((u) => URL.revokeObjectURL(u));
      setPreviewUrls({});

      try {
        const res = await fetch(`/api/clip/${code}`);
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(data.error || 'Code not found or expired.');
        }

        let displayText = data.text || '';
        if (data.encrypted && displayText) {
          if (!keyStr) {
            setNeedsKey(true);
            throw new Error(
              'This clip is end-to-end encrypted. Scan the QR code or paste the full link with #key=...'
            );
          }
          const cryptoKey = await importClipKey(keyStr);
          displayText = await decryptText(cryptoKey, displayText);
        } else if (data.encrypted && data.files?.length > 0 && !keyStr) {
          setNeedsKey(true);
          throw new Error(
            'These files are end-to-end encrypted. Open the full share link or scan the QR code.'
          );
        }

        setRetrieved({
          code: data.code,
          kind: data.kind,
          text: displayText,
          encrypted: Boolean(data.encrypted),
          burnAfterRead: Boolean(data.burnAfterRead),
          expiresAt: Number(data.expiresAt),
          burned: Boolean(data.burned),
          files: Array.isArray(data.files) ? data.files : [],
          keyString: keyStr || undefined
        });
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Could not retrieve clip.');
      } finally {
        setRetrieving(false);
      }
    },
    [retrieveCode, retrieveKey, previewUrls]
  );

  // Auto-open Retrieve tab when arriving via QR code (?code=543210#key=...)
  useEffect(() => {
    const codeParam = searchParams.get('code');
    if (codeParam && /^\d{6}$/.test(codeParam)) {
      const hash = window.location.hash || '';
      const keyMatch = hash.match(/key=([A-Za-z0-9\-_]+)/);
      const parsedKey = keyMatch ? keyMatch[1] : '';
      setTab('retrieve');
      setRetrieveCode(codeParam);
      if (parsedKey) setRetrieveKey(parsedKey);
      void handleRetrieve(codeParam, parsedKey);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const addFiles = useCallback(
    (incoming: FileList | File[]) => {
      setError('');
      const arr = Array.from(incoming);
      const next = [...selectedFiles];
      for (const file of arr) {
        if (next.length >= MAX_FILES) {
          setError(`Maximum ${MAX_FILES} files per clip.`);
          break;
        }
        if (mode === 'image' && !file.type.startsWith('image/')) {
          setError('Please select image files (PNG, JPG, WebP, GIF).');
          continue;
        }
        if (!encrypt && BLOCKED_EXTENSIONS.has(getExt(file.name))) {
          setError(`File type ".${getExt(file.name)}" is blocked for safety.`);
          continue;
        }
        if (file.size > MAX_FILE_BYTES && !(mode === 'image' && autoCompress)) {
          setError(`"${file.name}" exceeds the 5 MB per-file limit.`);
          continue;
        }
        next.push(file);
      }
      setSelectedFiles(next);
    },
    [selectedFiles, mode, encrypt, autoCompress]
  );

  // Allow Ctrl+V / Cmd+V screenshot paste in Images mode
  useEffect(() => {
    if (tab !== 'send' || mode !== 'image') return;
    const onPaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      const imgs: File[] = [];
      for (const item of Array.from(items)) {
        if (item.type.startsWith('image/')) {
          const f = item.getAsFile();
          if (f) {
            const ext = item.type.split('/')[1] || 'png';
            imgs.push(
              new File([f], `screenshot-${Date.now()}.${ext}`, { type: f.type })
            );
          }
        }
      }
      if (imgs.length > 0) {
        e.preventDefault();
        addFiles(imgs);
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [tab, mode, addFiles]);

  const handleSend = async (overrideText?: string) => {
    setError('');
    setUploadStatus('');
    const textToSend = overrideText ?? text;

    if (mode === 'text' && !textToSend.trim()) {
      setError('Paste or type some text first.');
      return;
    }
    if ((mode === 'image' || mode === 'file') && selectedFiles.length === 0) {
      setError(
        `Choose at least one ${mode === 'image' ? 'image' : 'file'} to send.`
      );
      return;
    }

    setSending(true);
    try {
      let cryptoKey: CryptoKey | null = null;
      let keyString = '';
      if (encrypt) {
        const generated = await generateClipKey();
        cryptoKey = generated.key;
        keyString = generated.keyString;
      }

      const finalText =
        cryptoKey && textToSend.trim()
          ? await encryptText(cryptoKey, textToSend)
          : textToSend;

      setUploadStatus('Creating 6-digit PIN...');
      const createRes = await fetch('/api/clip', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kind: mode,
          text: mode === 'text' ? finalText : finalText.trim() ? finalText : '',
          encrypted: encrypt,
          burnAfterRead,
          ttl,
          expectedFiles: mode === 'text' ? 0 : selectedFiles.length
        })
      });
      const created = await createRes.json().catch(() => ({}));
      if (!createRes.ok) {
        throw new Error(created.error || 'Could not create clipboard item.');
      }

      // Upload attached images / files (with optional image compression & client encryption)
      if (mode === 'image' || mode === 'file') {
        let totalUploaded = 0;
        for (let i = 0; i < selectedFiles.length; i += 1) {
          let file = selectedFiles[i];
          if (
            mode === 'image' &&
            autoCompress &&
            file.type.startsWith('image/') &&
            file.type !== 'image/gif'
          ) {
            setUploadStatus(`Compressing ${file.name}...`);
            try {
              file = await imageCompression(file, {
                maxSizeMB: 1.5,
                maxWidthOrHeight: 2048,
                useWebWorker: true
              });
            } catch {
              // Keep original if compression fails
            }
          }

          const rawBytes = new Uint8Array(await file.arrayBuffer());
          const payloadBytes = cryptoKey
            ? await encryptBytes(cryptoKey, rawBytes)
            : rawBytes;

          if (payloadBytes.byteLength > MAX_FILE_BYTES) {
            throw new Error(
              `"${file.name}" exceeds 5 MB limit after compression.`
            );
          }
          totalUploaded += payloadBytes.byteLength;
          if (totalUploaded > MAX_CLIP_BYTES) {
            throw new Error('Combined files exceed 10 MB total limit.');
          }

          setUploadStatus(
            `Uploading ${i + 1} of ${selectedFiles.length} (${file.name})...`
          );
          const upRes = await fetch(`/api/clip/${created.code}/file`, {
            method: 'PUT',
            headers: {
              'X-Upload-Token': created.uploadToken,
              'X-File-Name': encodeURIComponent(file.name),
              'X-File-Mime': file.type || 'application/octet-stream',
              'X-File-Encrypted': encrypt ? '1' : '0'
            },
            body: payloadBytes as unknown as BodyInit
          });
          const upData = await upRes.json().catch(() => ({}));
          if (!upRes.ok) {
            throw new Error(upData.error || `Failed uploading ${file.name}.`);
          }
        }
      }

      const shareUrl = `${window.location.origin}/online-clipboard?code=${
        created.code
      }${keyString ? `#key=${keyString}` : ''}`;
      const qr = await QRCode.toDataURL(shareUrl, {
        width: 180,
        margin: 1,
        color: { dark: '#111827', light: '#FFFFFF' }
      });

      setSentCode(created.code);
      setSentExpiresAt(Number(created.expiresAt));
      setSentLink(shareUrl);
      setSentEncrypted(Boolean(created.encrypted));
      setQrDataUrl(qr);
      setUploadStatus('');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Send failed.');
      setUploadStatus('');
    } finally {
      setSending(false);
    }
  };

  const handleSendFromClipboard = async () => {
    setError('');
    try {
      const clipText = await navigator.clipboard.readText();
      if (!clipText.trim()) {
        setError('Your device clipboard is empty.');
        return;
      }
      setMode('text');
      setText(clipText);
      await handleSend(clipText);
    } catch {
      setError(
        'Browser blocked clipboard read. Paste directly inside the box with Ctrl+V.'
      );
    }
  };

  const handleDeleteSent = async (codeToDelete: string) => {
    try {
      await fetch(`/api/clip/${codeToDelete}`, { method: 'DELETE' });
    } catch {
      // Ignore
    }
    setSentCode(null);
    setSentExpiresAt(null);
    setSentLink('');
    setQrDataUrl('');
    setText('');
    setSelectedFiles([]);
    if (retrieved?.code === codeToDelete) {
      setRetrieved(null);
      setRetrieveCode('');
      setRetrieveKey('');
      setSearchParams({});
    }
  };

  const handleDownloadFile = async (file: RemoteFile, previewOnly = false) => {
    if (!retrieved) return;
    setDownloadingId(file.id);
    setError('');
    try {
      const res = await fetch(`/api/clip/${retrieved.code}/file/${file.id}`);
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || 'File expired or already deleted.');
      }
      const wasBurned = res.headers.get('X-Clip-Burned') === '1';
      let bytes: Uint8Array = new Uint8Array(await res.arrayBuffer());
      if (retrieved.encrypted) {
        if (!retrieved.keyString) {
          throw new Error('Missing decryption key in link.');
        }
        const cryptoKey = await importClipKey(retrieved.keyString);
        bytes = await decryptBytes(cryptoKey, bytes);
      }

      const safeMime = file.mimeType.startsWith('image/')
        ? file.mimeType
        : 'application/octet-stream';
      const blob = new Blob([bytes as BlobPart], { type: safeMime });
      const blobUrl = URL.createObjectURL(blob);

      if (file.mimeType.startsWith('image/')) {
        setPreviewUrls((prev) => ({ ...prev, [file.id]: blobUrl }));
      }

      if (!previewOnly || !file.mimeType.startsWith('image/')) {
        const a = document.createElement('a');
        a.href = blobUrl;
        a.download = file.name;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        if (!file.mimeType.startsWith('image/')) {
          window.setTimeout(() => URL.revokeObjectURL(blobUrl), 2000);
        }
      }

      if (wasBurned) {
        setRetrieved((prev) => (prev ? { ...prev, burned: true } : prev));
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Download failed.');
    } finally {
      setDownloadingId(null);
    }
  };

  const resetSend = () => {
    setSentCode(null);
    setSentExpiresAt(null);
    setSentLink('');
    setQrDataUrl('');
    setText('');
    setSelectedFiles([]);
    setError('');
  };

  const canonicalUrl = buildCanonicalUrl('/online-clipboard');

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebApplication',
        publisher: PUBLISHER,
        name: 'Toolso.me Online Clipboard',
        url: canonicalUrl,
        applicationCategory: 'UtilitiesApplication',
        operatingSystem: 'Any',
        isAccessibleForFree: true,
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
        description:
          'Transfer text, screenshots, images, and small files between phone, PC, and virtual machines using a simple 6-digit PIN or QR code. Auto-expires automatically with optional AES-GCM encryption.'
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
            name: 'Online Clipboard',
            item: canonicalUrl
          }
        ]
      }
    ]
  };

  const modeCards: Array<{
    id: ClipMode;
    label: string;
    desc: string;
    icon: string;
  }> = [
    {
      id: 'text',
      label: 'Text',
      desc: 'Send any snippet or link',
      icon: 'lucide:file-text'
    },
    {
      id: 'image',
      label: 'Images',
      desc: 'Paste or send screenshots',
      icon: 'lucide:image'
    },
    {
      id: 'file',
      label: 'Files',
      desc: 'Up to 3 files (5 MB each)',
      icon: 'lucide:paperclip'
    }
  ];

  return (
    <Box
      sx={
        embedded
          ? { maxWidth: 760, mx: 'auto', py: 1 }
          : {
              maxWidth: 760,
              mx: 'auto',
              px: { xs: 2, sm: 3 },
              py: { xs: 3, md: 4 }
            }
      }
    >
      {!embedded && (
        <>
          <Helmet>
            <title>
              Online Clipboard: Send Text, Images & Files | Toolso.me
            </title>
            <meta
              name="description"
              content="Copy and paste text, screenshots, images, and small files between phone, laptop, PC, or VM using a 6-digit PIN or QR code. No login, auto-expires, optional AES-GCM encryption."
            />
            <link rel="canonical" href={canonicalUrl} />
            <meta
              property="og:title"
              content="Online Clipboard: Send Text, Images & Files | Toolso.me"
            />
            <meta
              property="og:description"
              content="Send text, images, and files between devices instantly with a 6-digit PIN or QR code. Optional end-to-end encryption and Burn After Reading."
            />
            <script type="application/ld+json">{JSON.stringify(jsonLd)}</script>
          </Helmet>

          <ToolBreadcrumb
            items={[
              { title: 'All Tools', link: '/' },
              { title: 'Online Clipboard' }
            ]}
          />

          {/* Centered Hero */}
          <Box
            textAlign="center"
            mt={2}
            mb={3}
            sx={{ '& .MuiButton-startIcon': { width: 18 } }}
          >
            <img
              src="/images/extensions/icons/online-clipboard.png"
              alt=""
              width={40}
              height={40}
              style={{ display: 'block', margin: '0 auto 8px' }}
            />
            <Typography
              variant="h1"
              sx={{
                fontSize: 'clamp(1.5rem, 1.2rem + 1vw, 2.05rem)',
                fontWeight: 700,
                color: 'text.primary',
                lineHeight: 1.2,
                mb: 0.75
              }}
            >
              Online Clipboard
            </Typography>
            <Typography
              variant="body2"
              color="text.secondary"
              sx={{
                fontSize: '0.94rem',
                maxWidth: '52ch',
                mx: 'auto',
                mb: 1.25
              }}
            >
              Send text, screenshots, images, or small files between phone, PC,
              and remote desktops with a 6-digit PIN or QR code. No sign-up
              required.
            </Typography>
            <Stack
              direction="row"
              justifyContent="center"
              alignItems="center"
              gap={1}
              flexWrap="wrap"
            >
              <Button variant="outlined" href="/relay/app">Relay · My devices</Button>
              <ShareButton
                path="/online-clipboard"
                title="Online Clipboard"
                message="Send text, screenshots & small files phone to PC with a 6-digit PIN or QR code (no login). Also available as a Chrome extension + 130+ free tools on Toolso.me"
                label="Share tool"
              />
              <ExtensionOffer slug="online-clipboard" />
            </Stack>
          </Box>
        </>
      )}

      {/* 3 Mode Cards (online-clipboard.online style) */}
      <Grid container spacing={1.5} mb={2.25}>
        {modeCards.map((card) => {
          const active = tab === 'send' && mode === card.id;
          return (
            <Grid item xs={4} key={card.id}>
              <Box
                component="button"
                type="button"
                onClick={() => {
                  setMode(card.id);
                  setTab('send');
                  setSentCode(null);
                  setError('');
                  setSelectedFiles([]);
                }}
                sx={{
                  width: '100%',
                  height: '100%',
                  p: { xs: 1.25, sm: 1.75 },
                  borderRadius: '12px',
                  border: `1.5px solid ${
                    active ? theme.palette.primary.main : theme.palette.divider
                  }`,
                  bgcolor: active
                    ? isDark
                      ? 'rgba(133, 150, 245, 0.12)'
                      : 'rgba(77, 97, 218, 0.06)'
                    : 'background.paper',
                  color: 'text.primary',
                  cursor: 'pointer',
                  textAlign: 'center',
                  transition:
                    'border-color 150ms ease, background-color 150ms ease',
                  '&:hover': { borderColor: theme.palette.primary.main }
                }}
              >
                <Box aria-hidden="true" sx={{ height: 27 }}>
                  <Icon
                    icon={card.icon}
                    fontSize={22}
                    style={{
                      color: active
                        ? theme.palette.primary.main
                        : theme.palette.text.secondary,
                      marginBottom: 4
                    }}
                  />
                </Box>
                <Typography
                  sx={{
                    fontWeight: 600,
                    fontSize: { xs: '0.82rem', sm: '0.9rem' },
                    lineHeight: 1.25
                  }}
                >
                  {card.label}
                </Typography>
                <Typography
                  variant="caption"
                  color="text.secondary"
                  sx={{
                    display: { xs: 'none', sm: 'block' },
                    fontSize: '0.73rem',
                    mt: 0.25
                  }}
                >
                  {card.desc}
                </Typography>
              </Box>
            </Grid>
          );
        })}
      </Grid>

      {/* Segmented Send / Retrieve Tabs */}
      <ToggleButtonGroup
        exclusive
        fullWidth
        value={tab}
        onChange={(_, val: TabMode | null) => {
          if (!val) return;
          setTab(val);
          setError('');
        }}
        sx={{
          mb: 2,
          p: 0.5,
          borderRadius: '12px',
          bgcolor: isDark ? '#181C24' : '#ECEFF6',
          '& .MuiToggleButton-root': {
            border: 'none',
            borderRadius: '9px !important',
            py: 0.9,
            textTransform: 'none',
            fontWeight: 600,
            fontSize: '0.9rem',
            color: 'text.secondary',
            '&.Mui-selected': {
              bgcolor: 'background.paper',
              color: 'primary.main',
              boxShadow: isDark
                ? '0 1px 2px rgba(0,0,0,0.4)'
                : '0 1px 3px rgba(15,23,42,0.08)',
              '&:hover': { bgcolor: 'background.paper' }
            }
          }
        }}
      >
        <ToggleButton value="send">
          <span
            aria-hidden="true"
            style={{ width: 16, height: 16, marginRight: 6 }}
          >
            <Icon icon="lucide:arrow-up" fontSize={16} />
          </span>
          Send
        </ToggleButton>
        <ToggleButton value="retrieve">
          <span
            aria-hidden="true"
            style={{ width: 16, height: 16, marginRight: 6 }}
          >
            <Icon icon="lucide:arrow-down" fontSize={16} />
          </span>
          Retrieve
        </ToggleButton>
      </ToggleButtonGroup>

      {/* Main Clean Unobstructed Card */}
      <Box
        sx={{
          p: { xs: 2.25, sm: 3 },
          borderRadius: '14px',
          bgcolor: 'background.paper',
          border: `1px solid ${theme.palette.divider}`
        }}
      >
        {error && (
          <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError('')}>
            {error}
          </Alert>
        )}

        {tab === 'send' ? (
          sentCode ? (
            /* Sent Success Card (6 boxed digits + centered QR) */
            <Stack alignItems="center" spacing={2} textAlign="center">
              <Typography
                variant="caption"
                sx={{
                  display: 'inline-block',
                  px: 1.5,
                  py: 0.4,
                  borderRadius: '999px',
                  fontWeight: 600,
                  bgcolor: isDark
                    ? 'rgba(34, 197, 94, 0.16)'
                    : 'rgba(22, 163, 74, 0.1)',
                  color: isDark ? '#86efac' : '#15803d'
                }}
              >
                {sentEncrypted
                  ? 'Ready · End-to-End Encrypted'
                  : 'Ready to Retrieve'}
              </Typography>

              <Stack
                direction="row"
                alignItems="center"
                justifyContent="center"
                spacing={{ xs: 0.75, sm: 1 }}
                aria-label={`Retrieval PIN ${sentCode}`}
              >
                {sentCode.split('').map((digit, idx) => (
                  <React.Fragment key={`${digit}-${idx}`}>
                    {idx === 3 && (
                      <Box
                        aria-hidden="true"
                        sx={{
                          width: { xs: 8, sm: 12 },
                          height: 2,
                          borderRadius: 1,
                          bgcolor: 'divider',
                          mx: { xs: 0.25, sm: 0.5 }
                        }}
                      />
                    )}
                    <Box
                      sx={{
                        width: { xs: 44, sm: 56 },
                        height: { xs: 54, sm: 68 },
                        borderRadius: '12px',
                        border: `1.5px solid ${
                          isDark ? 'rgba(133, 150, 245, 0.35)' : '#D6DCF0'
                        }`,
                        bgcolor: isDark ? '#101319' : '#F6F7FB',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontFamily: "'JetBrains Mono', monospace",
                        fontSize: { xs: '1.7rem', sm: '2.15rem' },
                        fontWeight: 700,
                        color: 'text.primary',
                        lineHeight: 1,
                        userSelect: 'all'
                      }}
                    >
                      {digit}
                    </Box>
                  </React.Fragment>
                ))}
              </Stack>

              {sentExpiresAt && (
                <Typography
                  variant="caption"
                  color="text.secondary"
                  sx={{ display: 'block', fontSize: '0.82rem' }}
                >
                  Expires in {formatCountdown(sentExpiresAt - now)}
                  {burnAfterRead ? ' · Deletes after reading' : ''}
                </Typography>
              )}

              {qrDataUrl && (
                <Box
                  sx={{
                    p: 1.5,
                    borderRadius: '14px',
                    bgcolor: '#FFFFFF',
                    border: `1px solid ${theme.palette.divider}`
                  }}
                >
                  <img
                    src={qrDataUrl}
                    alt={`QR code for clip ${sentCode}`}
                    width={172}
                    height={172}
                    style={{ display: 'block' }}
                  />
                </Box>
              )}

              {sentEncrypted && (
                <Alert
                  severity="info"
                  sx={{ width: '100%', maxWidth: 480, textAlign: 'left' }}
                >
                  Share the <strong>QR code or full link</strong> so the
                  receiving device gets the decryption key (the 6-digit PIN
                  alone cannot decrypt it).
                </Alert>
              )}

              <Stack
                direction="row"
                flexWrap="wrap"
                justifyContent="center"
                alignItems="center"
                gap={1.25}
                sx={{ pt: 0.5 }}
              >
                <Button
                  variant="contained"
                  onClick={() => {
                    void navigator.clipboard.writeText(sentCode);
                    flashCopied('code');
                  }}
                  startIcon={
                    <Icon
                      icon={
                        copiedKey === 'code' ? 'lucide:check' : 'lucide:copy'
                      }
                      fontSize={16}
                    />
                  }
                  sx={{
                    textTransform: 'none',
                    fontWeight: 600,
                    boxShadow: 'none'
                  }}
                >
                  {copiedKey === 'code' ? 'Code Copied' : 'Copy PIN'}
                </Button>
                <Button
                  variant="outlined"
                  onClick={() => {
                    void navigator.clipboard.writeText(sentLink);
                    flashCopied('link');
                  }}
                  startIcon={
                    <Icon
                      icon={
                        copiedKey === 'link' ? 'lucide:check' : 'lucide:link-2'
                      }
                      fontSize={16}
                    />
                  }
                  sx={{ textTransform: 'none', fontWeight: 600 }}
                >
                  {copiedKey === 'link' ? 'Link Copied' : 'Copy Share Link'}
                </Button>
                <Button
                  variant="outlined"
                  color="error"
                  onClick={withActivity(() => handleDeleteSent(sentCode))}
                  startIcon={<Icon icon="lucide:trash-2" fontSize={16} />}
                  sx={{ textTransform: 'none', fontWeight: 600 }}
                >
                  Delete Now
                </Button>
                <Button
                  variant="text"
                  onClick={resetSend}
                  sx={{ textTransform: 'none', fontWeight: 600 }}
                >
                  Send Another
                </Button>
              </Stack>
            </Stack>
          ) : (
            /* Send Form */
            <Box>
              {mode === 'text' ? (
                <TextField
                  multiline
                  minRows={7}
                  maxRows={16}
                  fullWidth
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  placeholder="Paste your text, link, or code snippet here..."
                  InputProps={{
                    sx: {
                      fontFamily: "'JetBrains Mono', ui-monospace, monospace",
                      fontSize: '0.88rem',
                      lineHeight: 1.6
                    }
                  }}
                />
              ) : (
                <Box>
                  <input
                    ref={fileInputRef}
                    type="file"
                    multiple
                    accept={mode === 'image' ? 'image/*' : undefined}
                    hidden
                    onChange={(e) => {
                      if (e.target.files) addFiles(e.target.files);
                      e.target.value = '';
                    }}
                  />
                  <Box
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      e.preventDefault();
                      if (e.dataTransfer.files) addFiles(e.dataTransfer.files);
                    }}
                    onClick={() => fileInputRef.current?.click()}
                    sx={{
                      p: 4,
                      borderRadius: '12px',
                      border: `1.5px dashed ${theme.palette.divider}`,
                      bgcolor: isDark ? 'rgba(255,255,255,0.02)' : '#F8F9FC',
                      textAlign: 'center',
                      cursor: 'pointer',
                      '&:hover': { borderColor: theme.palette.primary.main }
                    }}
                  >
                    <Icon
                      icon={
                        mode === 'image'
                          ? 'lucide:image-plus'
                          : 'lucide:upload-cloud'
                      }
                      fontSize={28}
                      style={{ color: theme.palette.primary.main }}
                    />
                    <Typography fontWeight={600} mt={1}>
                      {mode === 'image'
                        ? 'Drop images, click to pick, or press Ctrl+V'
                        : 'Drop up to 3 files here or click to browse'}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      Max 5 MB per file · 10 MB total · Auto-expires
                    </Typography>
                  </Box>

                  {selectedFiles.length > 0 && (
                    <Stack spacing={1} mt={1.75}>
                      {selectedFiles.map((f, idx) => (
                        <Stack
                          key={`${f.name}-${idx}`}
                          direction="row"
                          alignItems="center"
                          justifyContent="space-between"
                          sx={{
                            px: 1.5,
                            py: 1,
                            borderRadius: '8px',
                            border: `1px solid ${theme.palette.divider}`
                          }}
                        >
                          <Box sx={{ minWidth: 0 }}>
                            <Typography variant="body2" fontWeight={600} noWrap>
                              {f.name}
                            </Typography>
                            <Typography
                              variant="caption"
                              color="text.secondary"
                            >
                              {formatBytes(f.size)}
                            </Typography>
                          </Box>
                          <Button
                            size="small"
                            color="error"
                            onClick={() =>
                              setSelectedFiles((prev) =>
                                prev.filter((_, i) => i !== idx)
                              )
                            }
                            sx={{ textTransform: 'none', minWidth: 'auto' }}
                          >
                            Remove
                          </Button>
                        </Stack>
                      ))}
                    </Stack>
                  )}

                  <TextField
                    fullWidth
                    size="small"
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                    placeholder="Optional note to include with your file(s)..."
                    sx={{ mt: 1.75 }}
                  />
                </Box>
              )}

              {/* Compact Hairline Settings Strip */}
              <Box
                sx={{
                  mt: 2,
                  pt: 1.75,
                  borderTop: `1px solid ${theme.palette.divider}`,
                  display: 'flex',
                  flexWrap: 'wrap',
                  gap: 1.5,
                  alignItems: 'center',
                  justifyContent: 'space-between'
                }}
              >
                <Stack direction="row" spacing={1} alignItems="center">
                  <Typography variant="caption" color="text.secondary">
                    Expires:
                  </Typography>
                  {(['15m', '1h', '24h'] as TtlOption[]).map((opt) => (
                    <Button
                      key={opt}
                      size="small"
                      variant={ttl === opt ? 'contained' : 'outlined'}
                      onClick={() => setTtl(opt)}
                      sx={{
                        minWidth: 50,
                        py: 0.25,
                        px: 1,
                        fontSize: '0.75rem',
                        textTransform: 'none',
                        boxShadow: 'none'
                      }}
                    >
                      {opt}
                    </Button>
                  ))}
                </Stack>

                <Stack direction="row" flexWrap="wrap" columnGap={1.5}>
                  {mode === 'image' && (
                    <FormControlLabel
                      control={
                        <Checkbox
                          size="small"
                          checked={autoCompress}
                          onChange={(e) => setAutoCompress(e.target.checked)}
                        />
                      }
                      label={
                        <Typography variant="caption">Auto-compress</Typography>
                      }
                    />
                  )}
                  <FormControlLabel
                    control={
                      <Checkbox
                        size="small"
                        checked={encrypt}
                        onChange={(e) => setEncrypt(e.target.checked)}
                      />
                    }
                    label={
                      <Typography variant="caption">
                        Encrypt (QR/Link)
                      </Typography>
                    }
                  />
                  <FormControlLabel
                    control={
                      <Checkbox
                        size="small"
                        checked={burnAfterRead}
                        onChange={(e) => setBurnAfterRead(e.target.checked)}
                      />
                    }
                    label={
                      <Typography variant="caption">
                        Delete after reading
                      </Typography>
                    }
                  />
                </Stack>
              </Box>

              {sending && (
                <Box mt={1.5}>
                  <LinearProgress sx={{ borderRadius: 2, mb: 0.5 }} />
                  <Typography variant="caption" color="text.secondary">
                    {uploadStatus || 'Sending...'}
                  </Typography>
                </Box>
              )}

              <Stack
                direction={{ xs: 'column', sm: 'row' }}
                spacing={1.25}
                mt={2.25}
              >
                <Button
                  variant="contained"
                  fullWidth
                  size="large"
                  disabled={sending}
                  onClick={withActivity(() => handleSend())}
                  startIcon={<Icon icon="lucide:arrow-up" fontSize={18} />}
                  sx={{
                    textTransform: 'none',
                    fontWeight: 600,
                    boxShadow: 'none',
                    '& .MuiButton-startIcon': { ml: 0, mr: 0.9 }
                  }}
                >
                  {mode === 'text'
                    ? 'Send Text'
                    : mode === 'image'
                      ? 'Send Image(s)'
                      : 'Send File(s)'}
                </Button>
                {mode === 'text' && (
                  <Button
                    variant="outlined"
                    size="large"
                    disabled={sending}
                    onClick={withActivity(() => handleSendFromClipboard())}
                    startIcon={
                      <Icon icon="lucide:clipboard-paste" fontSize={17} />
                    }
                    sx={{
                      textTransform: 'none',
                      fontWeight: 600,
                      whiteSpace: 'nowrap',
                      flexShrink: 0,
                      minWidth: 'fit-content',
                      px: 2.5,
                      '& .MuiButton-startIcon': { ml: 0, mr: 0.9 }
                    }}
                  >
                    Send Clipboard
                  </Button>
                )}
              </Stack>
            </Box>
          )
        ) : (
          /* Retrieve Tab */
          <Box>
            <Typography variant="body2" fontWeight={600} mb={0.5}>
              Retrieval code
            </Typography>
            <Typography
              variant="caption"
              color="text.secondary"
              display="block"
              mb={1.5}
            >
              Enter the 6-digit PIN you received on the other device.
            </Typography>

            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.25}>
              <TextField
                fullWidth
                value={retrieveCode}
                onChange={(e) =>
                  setRetrieveCode(e.target.value.replace(/\D/g, '').slice(0, 6))
                }
                onKeyDown={(e) => {
                  if (e.key === 'Enter') void handleRetrieve();
                }}
                placeholder="e.g. 543210"
                inputProps={{
                  inputMode: 'numeric',
                  maxLength: 6,
                  style: {
                    fontFamily: "'JetBrains Mono', monospace",
                    fontSize: '1.25rem',
                    letterSpacing: '0.2em',
                    textAlign: 'center'
                  }
                }}
              />
              <Button
                variant="contained"
                size="large"
                disabled={retrieving || retrieveCode.length !== 6}
                data-gt-busy={retrieving ? '' : undefined}
                aria-busy={retrieving}
                onClick={withActivity(() => handleRetrieve())}
                startIcon={<Icon icon="lucide:arrow-down" fontSize={18} />}
                sx={{
                  px: 3,
                  textTransform: 'none',
                  fontWeight: 600,
                  boxShadow: 'none',
                  whiteSpace: 'nowrap'
                }}
              >
                Retrieve
              </Button>
            </Stack>

            {needsKey && (
              <TextField
                fullWidth
                size="small"
                label="Decryption key (from #key=... in share link)"
                value={retrieveKey}
                onChange={(e) => setRetrieveKey(e.target.value)}
                sx={{ mt: 1.5 }}
              />
            )}

            {retrieved && (
              <Box mt={3}>
                <Divider sx={{ mb: 2 }} />
                <Stack
                  direction="row"
                  flexWrap="wrap"
                  gap={1}
                  alignItems="center"
                  justifyContent="space-between"
                  mb={1.5}
                >
                  <Stack direction="row" spacing={1} alignItems="center">
                    <Typography
                      variant="caption"
                      sx={{
                        fontFamily: "'JetBrains Mono', monospace",
                        fontWeight: 700
                      }}
                    >
                      PIN {retrieved.code}
                    </Typography>
                    {retrieved.encrypted && (
                      <Typography
                        variant="caption"
                        sx={{
                          px: 1,
                          py: 0.2,
                          borderRadius: '6px',
                          bgcolor: isDark
                            ? 'rgba(133, 150, 245, 0.14)'
                            : 'rgba(77, 97, 218, 0.1)',
                          color: 'primary.main',
                          fontWeight: 600
                        }}
                      >
                        Decrypted locally
                      </Typography>
                    )}
                  </Stack>
                  <Typography variant="caption" color="text.secondary">
                    {retrieved.burned
                      ? 'Deleted from server (burn after reading)'
                      : `Expires in ${formatCountdown(
                          retrieved.expiresAt - now
                        )}`}
                  </Typography>
                </Stack>

                {retrieved.text && (
                  <Box mb={retrieved.files.length ? 2.5 : 0}>
                    <TextField
                      multiline
                      minRows={4}
                      maxRows={14}
                      fullWidth
                      value={retrieved.text}
                      InputProps={{
                        readOnly: true,
                        sx: {
                          fontFamily:
                            "'JetBrains Mono', ui-monospace, monospace",
                          fontSize: '0.88rem'
                        }
                      }}
                    />
                    <Stack direction="row" flexWrap="wrap" gap={1.25} mt={1.25}>
                      <Button
                        variant="contained"
                        size="small"
                        onClick={() => {
                          void navigator.clipboard.writeText(retrieved.text);
                          flashCopied('retrieved-text');
                        }}
                        startIcon={
                          <Icon
                            icon={
                              copiedKey === 'retrieved-text'
                                ? 'lucide:check'
                                : 'lucide:copy'
                            }
                            fontSize={15}
                          />
                        }
                        sx={{
                          textTransform: 'none',
                          fontWeight: 600,
                          boxShadow: 'none'
                        }}
                      >
                        {copiedKey === 'retrieved-text'
                          ? 'Copied'
                          : 'Copy Text'}
                      </Button>
                      <Button
                        variant="outlined"
                        size="small"
                        onClick={() => {
                          const blob = new Blob([retrieved.text], {
                            type: 'text/plain;charset=utf-8'
                          });
                          const u = URL.createObjectURL(blob);
                          const a = document.createElement('a');
                          a.href = u;
                          a.download = `toolsome-clip-${retrieved.code}.txt`;
                          a.click();
                          URL.revokeObjectURL(u);
                        }}
                        startIcon={
                          <Icon icon="lucide:download" fontSize={15} />
                        }
                        sx={{ textTransform: 'none', fontWeight: 600 }}
                      >
                        Download .txt
                      </Button>
                    </Stack>
                  </Box>
                )}

                {retrieved.files.length > 0 && (
                  <Stack spacing={1.5}>
                    {retrieved.files.map((f) => {
                      const isImg = f.mimeType.startsWith('image/');
                      const preview = previewUrls[f.id];
                      return (
                        <Box
                          key={f.id}
                          sx={{
                            p: 1.75,
                            borderRadius: '10px',
                            border: `1px solid ${theme.palette.divider}`
                          }}
                        >
                          <Stack
                            direction={{ xs: 'column', sm: 'row' }}
                            spacing={1.25}
                            alignItems={{ xs: 'flex-start', sm: 'center' }}
                            justifyContent="space-between"
                          >
                            <Box sx={{ minWidth: 0 }}>
                              <Typography
                                variant="body2"
                                fontWeight={600}
                                noWrap
                              >
                                {f.name}
                              </Typography>
                              <Typography
                                variant="caption"
                                color="text.secondary"
                              >
                                {formatBytes(f.sizeBytes)}
                              </Typography>
                            </Box>
                            <Stack direction="row" spacing={1}>
                              {isImg && !preview && (
                                <Button
                                  size="small"
                                  variant="outlined"
                                  disabled={downloadingId === f.id}
                                  onClick={withActivity(() =>
                                    handleDownloadFile(f, true)
                                  )}
                                  sx={{
                                    textTransform: 'none',
                                    fontWeight: 600
                                  }}
                                >
                                  Preview
                                </Button>
                              )}
                              <Button
                                size="small"
                                variant="contained"
                                disabled={downloadingId === f.id}
                                onClick={withActivity(() =>
                                  handleDownloadFile(f, false)
                                )}
                                startIcon={
                                  <Icon icon="lucide:download" fontSize={15} />
                                }
                                sx={{
                                  textTransform: 'none',
                                  fontWeight: 600,
                                  boxShadow: 'none'
                                }}
                              >
                                Download
                              </Button>
                            </Stack>
                          </Stack>
                          {preview && (
                            <Box mt={1.5} textAlign="center">
                              <img
                                src={preview}
                                alt={f.name}
                                style={{
                                  maxWidth: '100%',
                                  maxHeight: 340,
                                  borderRadius: 8
                                }}
                              />
                            </Box>
                          )}
                        </Box>
                      );
                    })}
                  </Stack>
                )}

                <Button href="/relay/app#setup" sx={{ mt: 1 }}>Pair this device in Relay</Button>
                {!retrieved.burned && (
                  <Box mt={2} textAlign="right">
                    <Button
                      size="small"
                      color="error"
                      onClick={withActivity(() =>
                        handleDeleteSent(retrieved.code)
                      )}
                      startIcon={<Icon icon="lucide:trash-2" fontSize={14} />}
                      sx={{ textTransform: 'none' }}
                    >
                      Delete from server now
                    </Button>
                  </Box>
                )}
              </Box>
            )}
          </Box>
        )}
      </Box>

      {/* Honest Privacy Note */}
      <Alert
        severity="info"
        icon={<Icon icon="lucide:shield-check" fontSize={20} />}
        sx={{ mt: 2.5 }}
      >
        Unlike the browser-only converters on Toolso.me, Online Clipboard uses{' '}
        <strong>temporary encrypted cloud storage</strong> strictly for the
        expiry window you select (15 min to 24 hr), then deletes items
        automatically.
      </Alert>

      {/* Free Manual Browser Extension Download */}
      {!embedded && (
        <Box
          sx={{
            mt: 2.5,
            p: { xs: 2, sm: 2.25 },
            borderRadius: '14px',
            bgcolor: 'background.paper',
            border: `1px solid ${theme.palette.divider}`
          }}
        >
          <Stack
            direction={{ xs: 'column', sm: 'row' }}
            spacing={2}
            alignItems={{ xs: 'flex-start', sm: 'center' }}
            justifyContent="space-between"
          >
            <Stack direction="row" spacing={1.5} alignItems="center">
              <Box
                sx={{
                  width: 40,
                  height: 40,
                  borderRadius: '10px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                  bgcolor: isDark
                    ? 'rgba(133, 150, 245, 0.16)'
                    : 'rgba(77, 97, 218, 0.1)',
                  color: 'primary.main'
                }}
              >
                <img
                  alt=""
                  src="/images/extensions/icons/online-clipboard.png"
                  width="24"
                  height="24"
                />
              </Box>
              <Box>
                <Typography
                  variant="subtitle2"
                  sx={{ fontWeight: 700, lineHeight: 1.3 }}
                >
                  Relay for Chrome, Edge &amp; Brave
                </Typography>
                <Typography
                  variant="caption"
                  color="text.secondary"
                  sx={{ display: 'block', lineHeight: 1.45 }}
                >
                  Crop a screenshot and send it to a paired phone, or share once by PIN.{' '}
                  <Link
                    to="/extensions"
                    style={{
                      color: theme.palette.primary.main,
                      fontWeight: 600,
                      textDecoration: 'none'
                    }}
                  >
                    All {LIVE_EXTENSIONS.length} extensions
                  </Link>
                </Typography>
              </Box>
            </Stack>

            <Stack
              direction="row"
              spacing={1}
              alignItems="center"
              sx={{ flexShrink: 0, width: { xs: '100%', sm: 'auto' } }}
            >
              <Button
                variant="outlined"
                size="small"
                onClick={() => setShowExtSteps((prev) => !prev)}
                sx={{
                  textTransform: 'none',
                  fontWeight: 600,
                  whiteSpace: 'nowrap'
                }}
              >
                {showExtSteps ? 'Hide steps' : 'How to install'}
              </Button>
              <Button
                component="a"
                href="/downloads/toolsome-online-clipboard-extension.zip"
                download="toolsome-online-clipboard-extension.zip"
                onClick={(event) => markDownload(event, 'clipboard')}
                variant="contained"
                size="small"
                startIcon={<Icon icon="lucide:download" fontSize={16} />}
                sx={{
                  textTransform: 'none',
                  fontWeight: 600,
                  boxShadow: 'none',
                  whiteSpace: 'nowrap',
                  '& .MuiButton-startIcon': { ml: 0, mr: 0.75 }
                }}
              >
                Download .zip
              </Button>
            </Stack>
          </Stack>

          {showExtSteps && (
            <Box
              sx={{
                mt: 2,
                pt: 1.75,
                borderTop: `1px solid ${theme.palette.divider}`
              }}
            >
              <Typography
                variant="caption"
                color="text.secondary"
                sx={{ fontWeight: 700, display: 'block', mb: 1 }}
              >
                Install manually in 1 minute (Manifest V3):
              </Typography>
              <Box
                component="ol"
                sx={{
                  m: 0,
                  pl: 2.25,
                  display: 'grid',
                  gap: 0.75,
                  fontSize: '0.8125rem',
                  color: 'text.secondary'
                }}
              >
                <li>
                  Extract <code>toolsome-online-clipboard-extension.zip</code>{' '}
                  to a permanent folder on your computer.
                </li>
                <li>
                  Open <code>chrome://extensions</code> (or{' '}
                  <code>edge://extensions</code> /{' '}
                  <code>brave://extensions</code>).
                </li>
                <li>
                  Turn on <strong>Developer mode</strong> in the top-right
                  corner.
                </li>
                <li>
                  Click <strong>Load unpacked</strong>, select the extracted{' '}
                  <code>toolsome-online-clipboard</code> folder, and pin the
                  Toolso.me icon to your toolbar.
                </li>
              </Box>
            </Box>
          )}
        </Box>
      )}

      {/* How it works + FAQs (below card, ad-free spacing) */}
      {!embedded && (
        <>
          <Box mt={5}>
            <Typography
              variant="h2"
              sx={{ fontSize: '1.15rem', fontWeight: 700, mb: 2 }}
            >
              How It Works
            </Typography>
            <Grid container spacing={2}>
              {[
                {
                  step: '1',
                  title: 'Paste or drop',
                  text: 'Add text, paste a screenshot (Ctrl+V), or attach up to 3 small files.'
                },
                {
                  step: '2',
                  title: 'Get a 6-digit PIN & QR',
                  text: 'Pick your expiry window (or Burn After Reading) and optionally encrypt locally.'
                },
                {
                  step: '3',
                  title: 'Retrieve anywhere',
                  text: 'Type the 6 digits on your other device or scan the QR code to copy or download.'
                }
              ].map((item) => (
                <Grid item xs={12} sm={4} key={item.step}>
                  <Box
                    sx={{
                      p: 2,
                      height: '100%',
                      borderRadius: '12px',
                      bgcolor: 'background.paper',
                      border: `1px solid ${theme.palette.divider}`
                    }}
                  >
                    <Typography
                      variant="caption"
                      sx={{ fontWeight: 700, color: 'primary.main' }}
                    >
                      STEP {item.step}
                    </Typography>
                    <Typography
                      variant="subtitle2"
                      fontWeight={600}
                      mt={0.5}
                      mb={0.5}
                    >
                      {item.title}
                    </Typography>
                    <Typography
                      variant="caption"
                      color="text.secondary"
                      lineHeight={1.55}
                    >
                      {item.text}
                    </Typography>
                  </Box>
                </Grid>
              ))}
            </Grid>
          </Box>

          <Box mt={4.5}>
            <Typography
              variant="h2"
              sx={{ fontSize: '1.15rem', fontWeight: 700, mb: 1.5 }}
            >
              Frequently Asked Questions
            </Typography>
            <Stack spacing={1.5}>
              {FAQS.map((faq) => (
                <Box
                  key={faq.q}
                  sx={{
                    p: 2,
                    borderRadius: '12px',
                    bgcolor: 'background.paper',
                    border: `1px solid ${theme.palette.divider}`
                  }}
                >
                  <Typography variant="subtitle2" fontWeight={600} mb={0.5}>
                    {faq.q}
                  </Typography>
                  <Typography
                    variant="body2"
                    color="text.secondary"
                    fontSize="0.875rem"
                  >
                    {faq.a}
                  </Typography>
                </Box>
              ))}
            </Stack>
          </Box>

          <Box mt={4} textAlign="center">
            <Typography variant="caption" color="text.secondary">
              Looking for more?{' '}
              <Link
                to="/"
                style={{ color: theme.palette.primary.main, fontWeight: 600 }}
              >
                Browse all 134 browser tools
              </Link>{' '}
              ·{' '}
              <Link to="/privacy" style={{ color: theme.palette.primary.main }}>
                Privacy Policy
              </Link>
            </Typography>
          </Box>
        </>
      )}
    </Box>
  );
}
