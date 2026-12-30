import { withActivity } from '../experience/activity';
import { Stack } from '@mui/material';
import Button from '@mui/material/Button';
import DownloadIcon from '@mui/icons-material/Download';
import ContentPasteIcon from '@mui/icons-material/ContentPaste';
import React from 'react';
import { useTranslation } from 'react-i18next';

export default function ResultFooter({
  handleDownload,
  handleCopy,
  disabled,
  hideCopy,
  downloadLabel
}: {
  handleDownload: () => void;
  handleCopy?: () => void;
  disabled?: boolean;
  hideCopy?: boolean;
  downloadLabel?: string;
}) {
  const { t } = useTranslation();
  return (
    <Stack mt={1.25} direction="row" spacing={1} flexWrap="wrap">
      <Button
        size="small"
        variant="contained"
        disabled={disabled}
        onClick={withActivity(handleDownload)}
        startIcon={<DownloadIcon sx={{ fontSize: 16 }} />}
      >
        {downloadLabel || t('resultFooter.download')}
      </Button>
      {!hideCopy && handleCopy && (
        <Button
          size="small"
          variant="outlined"
          disabled={disabled}
          onClick={withActivity(handleCopy)}
          startIcon={<ContentPasteIcon sx={{ fontSize: 16 }} />}
        >
          {t('resultFooter.copy')}
        </Button>
      )}
    </Stack>
  );
}
