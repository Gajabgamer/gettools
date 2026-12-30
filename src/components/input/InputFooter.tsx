import { withActivity } from '../experience/activity';
import { Stack } from '@mui/material';
import Button from '@mui/material/Button';
import PublishIcon from '@mui/icons-material/Publish';
import ContentPasteIcon from '@mui/icons-material/ContentPaste';
import ClearIcon from '@mui/icons-material/Clear';
import { useTranslation } from 'react-i18next';

export default function InputFooter({
  handleImport,
  handleCopy,
  handleClear
}: {
  handleImport: () => void;
  handleCopy?: () => void;
  handleClear?: () => void;
}) {
  const { t } = useTranslation();

  return (
    <Stack mt={1.25} direction="row" spacing={1} flexWrap="wrap">
      <Button
        size="small"
        variant="outlined"
        onClick={withActivity(handleImport)}
        startIcon={<PublishIcon sx={{ fontSize: 16 }} />}
      >
        {t('inputFooter.importFromFile')}
      </Button>
      {handleCopy && (
        <Button
          size="small"
          variant="text"
          onClick={withActivity(handleCopy)}
          startIcon={<ContentPasteIcon sx={{ fontSize: 16 }} />}
        >
          {t('inputFooter.copyToClipboard')}
        </Button>
      )}
      {handleClear && (
        <Button
          size="small"
          variant="text"
          onClick={handleClear}
          startIcon={<ClearIcon sx={{ fontSize: 16 }} />}
          sx={{ color: 'text.secondary' }}
        >
          {t('inputFooter.clear')}
        </Button>
      )}
    </Stack>
  );
}
