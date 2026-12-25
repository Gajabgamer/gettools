import { useRef } from 'react';
import { Box, Button, IconButton, Stack, Typography } from '@mui/material';
import ArrowUpward from '@mui/icons-material/ArrowUpward';
import ArrowDownward from '@mui/icons-material/ArrowDownward';
import Close from '@mui/icons-material/Close';
import useFileDrop from '../../hooks/useFileDrop';
import UploadPanel from './UploadPanel';

const accept = ['application/pdf', '.pdf'];
export default function ToolMultiplePdfInput({
  files,
  onChange
}: {
  files: File[];
  onChange: (files: File[]) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const from = useRef<number | null>(null);
  const append = (next: File[]) => onChange([...files, ...next]);
  const { addFiles, dropHandlers, isDragging } = useFileDrop({
    accept,
    onFiles: append
  });
  if (!files.length)
    return <UploadPanel type="pdf" multiple accept={accept} onFiles={append} />;
  function move(index: number, target: number) {
    if (target < 0 || target >= files.length || index === target) return;
    const ordered = files.slice();
    ordered.splice(target, 0, ordered.splice(index, 1)[0]);
    onChange(ordered);
  }
  return (
    <Stack
      spacing={1.25}
      {...dropHandlers}
      sx={{
        bgcolor: isDragging ? 'action.selected' : 'transparent',
        borderRadius: '12px'
      }}
    >
      <Typography variant="body2" color="text.secondary">
        Drag or use the arrows to arrange files from first to last.
      </Typography>
      {files.map((file, i) => (
        <Stack
          key={i}
          direction="row"
          alignItems="center"
          draggable
          onDragStart={(e) => {
            from.current = i;
            e.dataTransfer.setData('text/plain', String(i));
            e.dataTransfer.effectAllowed = 'move';
          }}
          onDragEnd={() => {
            from.current = null;
          }}
          onDragEnter={(e) => {
            if (from.current !== null) e.stopPropagation();
          }}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            if (from.current !== null) {
              e.preventDefault();
              move(from.current, i);
              from.current = null;
            }
          }}
          sx={{
            border: 1,
            borderColor: 'divider',
            bgcolor: 'background.paper',
            borderRadius: '12px',
            px: { xs: 1, sm: 2 },
            py: 1.5,
            gap: 1,
            cursor: 'grab'
          }}
        >
          <Typography color="primary" fontWeight={700}>
            {i + 1}
          </Typography>
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Typography
              noWrap
              title={file.name}
              fontWeight={600}
              variant="body2"
            >
              {file.name}
            </Typography>
            <Typography variant="caption" color="text.secondary">
              {(file.size / 1024).toFixed(1)} KB
            </Typography>
          </Box>
          <IconButton
            aria-label={'Move up ' + file.name}
            disabled={!i}
            onClick={() => move(i, i - 1)}
          >
            <ArrowUpward fontSize="small" />
          </IconButton>
          <IconButton
            aria-label={'Move down ' + file.name}
            disabled={i === files.length - 1}
            onClick={() => move(i, i + 1)}
          >
            <ArrowDownward fontSize="small" />
          </IconButton>
          <IconButton
            aria-label={'Remove ' + file.name}
            onClick={() => onChange(files.filter((_, j) => i !== j))}
          >
            <Close fontSize="small" />
          </IconButton>
        </Stack>
      ))}
      <Stack direction="row" justifyContent="space-between">
        <Button variant="outlined" onClick={() => input.current?.click()}>
          Add PDFs
        </Button>
        <Button onClick={() => onChange([])}>Clear all</Button>
        <input
          ref={input}
          hidden
          type="file"
          multiple
          accept={accept.join(',')}
          onChange={(e) => {
            void addFiles(Array.from(e.target.files ?? []));
            e.target.value = '';
          }}
        />
      </Stack>
    </Stack>
  );
}
