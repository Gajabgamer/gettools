import { withActivity } from '../../../../components/experience/activity';
import { useState } from 'react';
import { Stack, Button, Alert, Typography } from '@mui/material';
import ToolFileResult from '@components/result/ToolFileResult';
import ToolMultiplePdfInput from '@components/input/ToolMultiplePdfInput';
import { mergePdf } from './service';

export default function MergePdf() {
  const [files, setFiles] = useState<File[]>([]);
  const [result, setResult] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const change = (next: File[]) => {
    if (!busy) {
      setFiles(next);
      setError(false);
    }
  };
  const merge = async () => {
    setBusy(true);
    setError(false);
    try {
      setResult(await mergePdf(files));
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Stack id="tool" maxWidth={760} mx="auto" spacing={2.5}>
      {result ? (
        <>
          <Typography variant="h2" fontSize="1.2rem" role="status">
            {files.length} PDFs merged
          </Typography>
          <ToolFileResult title="Merged PDF" value={result} extension="pdf" />
          <Stack direction="row" justifyContent="center" spacing={1}>
            <Button onClick={() => setResult(null)}>Edit order</Button>
            <Button
              onClick={() => {
                setResult(null);
                change([]);
              }}
            >
              Start over
            </Button>
          </Stack>
        </>
      ) : (
        <>
          <div>
            <ToolMultiplePdfInput files={files} onChange={change} />
          </div>
          {error && (
            <Alert severity="error">
              Could not merge these files. Check that each PDF opens without a
              password and try again.
            </Alert>
          )}
          {files.length === 1 && (
            <Typography variant="body2" textAlign="center">
              Add another PDF to merge the documents.
            </Typography>
          )}
          {files.length > 1 && (
            <Button
              sx={{ alignSelf: 'center', minWidth: 200 }}
              size="large"
              variant="contained"
              disabled={busy}
              onClick={withActivity(merge)}
            >
              Merge PDF
            </Button>
          )}
        </>
      )}
    </Stack>
  );
}
