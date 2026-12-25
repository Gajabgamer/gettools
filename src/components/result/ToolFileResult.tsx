import { FileWorkflow } from '../ToolLayout';
import { ContinueWith } from '../input/UploadPanel';
import { Box, CircularProgress, Typography, useTheme } from '@mui/material';
import React, { useContext } from 'react';
import InputHeader from '../InputHeader';
import greyPattern from '@assets/grey-pattern.png';
import { globalInputHeight } from '../../config/uiConfig';
import ResultFooter from './ResultFooter';
import { CustomSnackBarContext } from '../../contexts/CustomSnackBarContext';
import { useTranslation } from 'react-i18next';

export default function ToolFileResult({
  title = 'Result',
  value,
  extension,
  loading,
  loadingText
}: {
  title?: string;
  value: File | null;
  extension?: string;
  loading?: boolean;
  loadingText?: string;
}) {
  const { t } = useTranslation();
  const [preview, setPreview] = React.useState<string | null>(null);
  const { showSnackBar } = useContext(CustomSnackBarContext);
  const theme = useTheme();

  React.useEffect(() => {
    if (value) {
      const objectUrl = URL.createObjectURL(value);
      setPreview(objectUrl);

      return () => URL.revokeObjectURL(objectUrl);
    } else {
      setPreview(null);
    }
  }, [value]);

  const handleCopy = () => {
    if (value) {
      const blob = new Blob([value], { type: value.type });
      const clipboardItem = new ClipboardItem({ [value.type]: blob });

      navigator.clipboard
        .write([clipboardItem])
        .then(() => showSnackBar(t('toolFileResult.copied'), 'success'))
        .catch((err) => {
          showSnackBar(t('toolFileResult.copyFailed', { error: err }), 'error');
        });
    }
  };

  const handleDownload = () => {
    if (value) {
      let filename: string = value.name;
      if (extension) {
        // Split at the last period to separate filename and extension
        const parts = filename.split('.');
        // If there's more than one part (meaning there was a period)
        if (parts.length > 1) {
          // Remove the last part (the extension) and add the new extension
          parts.pop();
          filename = `${parts.join('.')}.${extension}`;
        } else {
          // No extension exists, just add it
          filename = `${filename}.${extension}`;
        }
      }
      const blob = new Blob([value], { type: value.type });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);
    }
  };

  type SupportedFileType = 'image' | 'video' | 'audio' | 'pdf' | 'unknown';
  // Determine the file type based on MIME type
  const getFileType = (): SupportedFileType => {
    if (!value) return 'unknown';
    if (value.type.startsWith('image/')) return 'image';
    if (value.type.startsWith('video/')) return 'video';
    if (value.type.startsWith('audio/')) return 'audio';
    if (value.type.startsWith('application/pdf')) return 'pdf';
    return 'unknown';
  };

  const fileType = getFileType();
  const staged = useContext(FileWorkflow);
  if (staged && !loading && !value) return null;

  return (
    <Box>
      <InputHeader title={title || t('toolFileResult.result')} />
      <Box
        sx={{
          width: '100%',
          height: globalInputHeight,
          border: `1px solid ${theme.palette.divider}`,
          borderRadius: '12px',
          bgcolor: 'background.paper',
          overflow: 'hidden',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center'
        }}
      >
        {loading ? (
          <Box
            sx={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              height: '100%'
            }}
          >
            <CircularProgress size={28} />
            <Typography variant="body2" color="text.secondary" sx={{ mt: 2 }}>
              {loadingText || t('toolFileResult.loading')}
            </Typography>
          </Box>
        ) : preview ? (
          <Box
            width={'100%'}
            height={'100%'}
            sx={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              backgroundImage:
                theme.palette.mode === 'dark' ? null : `url(${greyPattern})`
            }}
          >
            {fileType === 'image' && (
              <img
                src={preview}
                alt="Result"
                style={{ maxWidth: '100%', maxHeight: globalInputHeight }}
              />
            )}
            {fileType === 'video' && (
              <video
                src={preview}
                controls
                style={{ maxWidth: '100%', maxHeight: globalInputHeight }}
              />
            )}
            {fileType === 'audio' && (
              <audio
                src={preview}
                controls
                style={{ width: '100%', maxWidth: '500px' }}
              />
            )}
            {fileType === 'pdf' && (
              <iframe
                src={preview}
                width="100%"
                height="100%"
                style={{ maxWidth: '500px' }}
              />
            )}
            {fileType === 'unknown' && (
              <Box sx={{ padding: 2, textAlign: 'center' }}>
                File processed successfully. Click download to save the result.
              </Box>
            )}
          </Box>
        ) : (
          <Typography
            variant="body2"
            color="text.secondary"
            sx={{ px: 2, textAlign: 'center' }}
          >
            Result will appear here
          </Typography>
        )}
      </Box>
      {value && !loading && (
        <Typography
          variant="body2"
          color="text.secondary"
          sx={{ mt: 1, overflowWrap: 'anywhere' }}
        >
          {value.name} ·{' '}
          {(value.size / 1024).toLocaleString(undefined, {
            maximumFractionDigits: 1
          })}{' '}
          KB
        </Typography>
      )}
      <ResultFooter
        disabled={!value || loading}
        handleCopy={handleCopy}
        handleDownload={handleDownload}
        hideCopy={
          fileType === 'video' || fileType === 'audio' || fileType === 'pdf'
        }
      />
      {value && !loading && <ContinueWith file={value} />}
    </Box>
  );
}
