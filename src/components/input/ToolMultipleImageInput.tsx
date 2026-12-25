import UploadPanel from './UploadPanel';
import React, { useRef } from 'react';
import { Box, useTheme } from '@mui/material';
import Typography from '@mui/material/Typography';
import InputHeader from '../InputHeader';
import InputFooter from './InputFooter';
import ImageIcon from '@mui/icons-material/Image';
import { useTranslation } from 'react-i18next';
import { heicTo, isHeic } from 'heic-to';
import useFileDrop from '../../hooks/useFileDrop';

interface MultiImageInputComponentProps {
  accept: string[];
  title?: string;
  type: 'image';
  value: MultiImageInput[];
  onChange: (files: MultiImageInput[]) => void;
}

export interface MultiImageInput {
  file: File;
  order: number;
  preview?: string;
}

export default function ToolMultiImageInput({
  value,
  onChange,
  accept,
  title,
  type
}: MultiImageInputComponentProps) {
  const { t } = useTranslation();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const theme = useTheme();
  const { isDragging, dropHandlers, addFiles } = useFileDrop({
    accept,
    onFiles: async (acceptedFiles) => {
      const newFiles: MultiImageInput[] = await Promise.all(
        acceptedFiles.map(async (file, index) => {
          let processedFile = file;

          try {
            if (await isHeic(file)) {
              const convertedBlob = await heicTo({
                blob: file,
                type: 'image/jpeg'
              });

              processedFile = new File(
                [convertedBlob],
                file.name.replace(/\.[^/.]+$/, '') + '.jpg',
                { type: 'image/jpeg' }
              );
            }
          } catch (err) {
            console.warn('HEIC conversion failed:', file.name, err);
          }

          return {
            file: processedFile,
            order: value.length + index,
            preview: URL.createObjectURL(processedFile)
          };
        })
      );

      onChange([...value, ...newFiles]);
    }
  });

  const latest = useRef(value);
  latest.current = value;
  React.useEffect(
    () => () => {
      latest.current.forEach((item) => {
        if (item.preview) URL.revokeObjectURL(item.preview);
      });
    },
    []
  );
  const handleFileChange = async (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const files = event.target.files;
    if (!files) return;

    await addFiles(files);

    event.target.value = '';
  };

  const handleImportClick = () => {
    fileInputRef.current?.click();
  };

  function handleClear() {
    value.forEach((f) => {
      if (f.preview) URL.revokeObjectURL(f.preview);
    });
    onChange([]);
  }

  function handleRemove(index: number) {
    const fileToRemove = value[index];
    if (fileToRemove?.preview) {
      URL.revokeObjectURL(fileToRemove.preview);
    }

    const updatedFiles = value.filter((_, i) => i !== index);
    onChange(updatedFiles);
  }

  function fileNameTruncate(fileName: string) {
    const maxLength = 10;
    return fileName.length > maxLength
      ? fileName.slice(0, maxLength) + '...'
      : fileName;
  }

  if (!value.length)
    return (
      <UploadPanel type={type} accept={accept} multiple onFiles={addFiles} />
    );

  return (
    <Box>
      <InputHeader
        title={
          title ||
          t('toolMultipleInput.inputTitle', {
            type: type.charAt(0).toUpperCase() + type.slice(1)
          })
        }
      />
      <Box
        sx={{
          width: '100%',
          height: '300px',
          borderRadius: '12px',
          bgcolor: isDragging ? 'primary.light' : 'background.paper',
          border: value?.length
            ? `1px solid ${theme.palette.divider}`
            : `1.5px dashed ${
                isDragging ? theme.palette.primary.main : theme.palette.divider
              }`,
          position: 'relative',
          overflow: 'hidden',
          transition:
            'border-color 150ms ease-out, background-color 150ms ease-out',
          '&:hover': value?.length ? {} : { borderColor: 'primary.main' }
        }}
        {...dropHandlers}
      >
        <Box
          width="100%"
          height="100%"
          onClick={value?.length ? undefined : handleImportClick}
          sx={{
            overflow: 'auto',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexWrap: 'wrap',
            position: 'relative',
            cursor: value?.length ? undefined : 'pointer'
          }}
        >
          {value?.length ? (
            value.map((file, index) => (
              <Box
                key={index}
                sx={{
                  margin: 1,
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  width: value.length === 1 ? 'min(92%, 460px)' : '120px',
                  border: 1,
                  borderRadius: 1,
                  padding: 1,
                  position: 'relative'
                }}
              >
                {file.preview ? (
                  <Box
                    component="img"
                    src={file.preview}
                    alt={file.file.name}
                    sx={{
                      width: '100%',
                      height: value.length === 1 ? '206px' : '80px',
                      objectFit: 'contain',
                      borderRadius: 1
                    }}
                  />
                ) : (
                  <ImageIcon sx={{ fontSize: 40 }} />
                )}
                <Box
                  sx={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    width: '100%',
                    mt: 0.5
                  }}
                >
                  <Typography variant="caption">
                    {fileNameTruncate(file.file.name)}
                  </Typography>
                  <Box
                    component="button"
                    aria-label="Remove image"
                    type="button"
                    sx={{
                      bgcolor: 'transparent',
                      border: 0,
                      color: 'inherit',
                      cursor: 'pointer'
                    }}
                    onClick={() => handleRemove(index)}
                  >
                    ✖
                  </Box>
                </Box>
              </Box>
            ))
          ) : isDragging ? (
            <Typography variant="body2" color="primary">
              {t('toolMultipleInput.dropFilesHere')}
            </Typography>
          ) : (
            <Typography
              variant="body2"
              color="text.secondary"
              align="center"
              sx={{ px: 2 }}
            >
              {t('toolMultipleInput.selectFilesDescription')}
            </Typography>
          )}
        </Box>
      </Box>

      <InputFooter handleImport={handleImportClick} handleClear={handleClear} />
      <input
        ref={fileInputRef}
        style={{ display: 'none' }}
        type="file"
        accept={accept.join(',')}
        onChange={handleFileChange}
        multiple
      />
    </Box>
  );
}
