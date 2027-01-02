import { useEffect, useRef, useState } from 'react';
import { Box, Button, Stack, Typography } from '@mui/material';
import CloudUploadOutlined from '@mui/icons-material/CloudUploadOutlined';
import Add from '@mui/icons-material/Add';
import VerifiedUserOutlined from '@mui/icons-material/VerifiedUserOutlined';
import { useLocation, useNavigate } from 'react-router-dom';
import useFileDrop from '../../hooks/useFileDrop';

// The file never enters URL parameters, browser history or persistent storage.
let pending: { key: string; file: File; path: string } | undefined;

export function takeVoiceFile(path: string, key?: string) {
  if (!pending || !key || pending.path !== path || pending.key !== key) return;
  const { file } = pending;
  pending = undefined;
  return file;
}
export function ContinueWith({ file }: { file: File }) {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const targets = file.type.startsWith('audio/')
    ? [
        ['/audio/audio-to-text', 'Transcribe audio'],
        ['/video/subtitle-generator', 'Create subtitles']
      ]
    : file.type.startsWith('video/')
      ? [
          ['/video/video-to-text', 'Transcribe video'],
          ['/video/subtitle-generator', 'Create subtitles']
        ]
      : file.type === 'application/pdf'
        ? [
            ['/pdf/compress-pdf', 'Compress PDF'],
            ['/pdf/editor', 'Edit PDF'],
            ['/pdf/split-pdf', 'Split PDF'],
            ['/pdf/merge-pdf', 'Merge PDF']
          ]
        : /^image\/(png|jpeg|webp)$/.test(file.type)
          ? [
              ['/image-generic/resize', 'Resize'],
              ['/image-generic/compress', 'Compress'],
              ['/image-generic/editor', 'Edit image'],
              ['/converters/convert-to-webp', 'Convert to WebP']
            ]
          : [];
  if (!targets.length || pathname === '/pdf/protect-pdf') return null;
  return (
    <Stack spacing={1} alignItems="center" mt={3}>
      <Typography variant="subtitle2">Continue with this file</Typography>
      <Stack
        direction="row"
        useFlexGap
        flexWrap="wrap"
        justifyContent="center"
        gap={1}
      >
        {targets
          .filter(([path]) => path !== pathname)
          .slice(0, 3)
          .map(([path, label]) => (
            <Button
              key={path}
              variant="outlined"
              size="small"
              onClick={() => {
                const key = crypto.randomUUID();
                pending = { key, file, path };
                window.setTimeout(() => {
                  if (pending?.key === key) pending = undefined;
                }, 60000);
                navigate(path, { state: { transfer: key } });
              }}
            >
              {label}
            </Button>
          ))}
      </Stack>
    </Stack>
  );
}

export default function UploadPanel({
  accept,
  type,
  multiple = false,
  onFiles
}: {
  accept: string[];
  type: 'pdf' | 'image' | 'audio' | 'video';
  multiple?: boolean;
  onFiles: (files: File[]) => void | Promise<void>;
}) {
  const { pathname, state } = useLocation();
  const ref = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const { isDragging, dropHandlers, addFiles } = useFileDrop({
    accept,
    onFiles: async (files) => {
      setBusy(true);
      try {
        await onFiles(multiple ? files : files.slice(0, 1));
      } finally {
        setBusy(false);
      }
    }
  });
  useEffect(() => {
    if (
      pending &&
      pending.path === pathname &&
      pending.key === state?.transfer
    ) {
      const { file } = pending;
      pending = undefined;
      void addFiles([file]);
    }
  }, [pathname, state, addFiles]);
  const name = {
    pdf: 'PDF',
    image: 'image',
    video: 'video',
    audio: 'audio file'
  }[type];
  const formats = [
    ...new Set(
      accept
        .map((a) =>
          a.includes('/*')
            ? ''
            : a
                .split('/')
                .pop()
                ?.replace(/^\./, '')
                .replace('+xml', '')
                .toUpperCase()
        )
        .filter(Boolean)
    )
  ].join(' · ');
  return (
    <Box data-upload-panel sx={{ maxWidth: 760, mx: 'auto' }}>
      <Stack
        {...dropHandlers}
        alignItems="center"
        justifyContent="center"
        spacing={1.6}
        onClick={() => {
          if (!busy) ref.current?.click();
        }}
        sx={{
          p: { xs: 2.5, sm: 4 },
          minHeight: { xs: 220, sm: 274 },
          border: '1.5px dashed',
          borderColor: isDragging ? 'primary.main' : 'divider',
          borderRadius: '16px',
          cursor: 'pointer',
          bgcolor: isDragging ? 'action.selected' : 'background.paper',
          '&:hover': { borderColor: 'primary.main' },
          textAlign: 'center'
        }}
      >
        <Box
          sx={{
            color: 'primary.main',
            display: 'flex',
            p: 1.5,
            borderRadius: '14px',
            bgcolor: 'action.selected'
          }}
        >
          <CloudUploadOutlined sx={{ fontSize: 34 }} />
        </Box>
        <Button
          variant="contained"
          size="large"
          disabled={busy}
          aria-busy={busy}
          data-gt-busy={busy ? '' : undefined}
          startIcon={<Add />}
          sx={{
            minHeight: 48,
            px: 3.5,
            fontSize: '1rem',
            fontWeight: 600,
            textTransform: 'none'
          }}
        >
          {'Select ' + name + (multiple ? 's' : '')}
        </Button>
        <Typography variant="body2" color="text.secondary">
          {isDragging ? 'Drop here' : 'or drag and drop here'}
          {!multiple && type === 'image' ? ' · Paste with Ctrl+V' : ''}
        </Typography>
        {formats && (
          <Typography
            variant="caption"
            color="text.secondary"
            sx={{ overflowWrap: 'anywhere' }}
          >
            {formats}
          </Typography>
        )}
      </Stack>
      <input
        ref={ref}
        type="file"
        hidden
        multiple={multiple}
        accept={accept.join(',')}
        onChange={(e) => {
          const files = Array.from(e.currentTarget.files ?? []);
          e.currentTarget.value = '';
          if (files.length) void addFiles(files);
        }}
      />
      <Stack
        direction="row"
        alignItems="center"
        justifyContent="center"
        gap={0.75}
        mt={1.75}
        color="text.secondary"
      >
        <VerifiedUserOutlined sx={{ fontSize: 16 }} />
        <Typography variant="caption">Processed in your browser</Typography>
      </Stack>
    </Box>
  );
}
