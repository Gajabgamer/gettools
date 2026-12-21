import { Box, Stack, Typography } from '@mui/material';
import ExampleCard, { ExampleCardProps } from './ExampleCard';
import React from 'react';
import { GetGroupsType } from '@components/options/ToolOptions';
import { useFormikContext } from 'formik';
import { useTranslation } from 'react-i18next';

export type CardExampleType<T> = Omit<
  ExampleCardProps<T>,
  'getGroups' | 'changeInputResult'
>;

export interface ExampleProps<T> {
  title: string;
  subtitle?: string;
  exampleCards: CardExampleType<T>[];
  getGroups: GetGroupsType<T> | null;
  setInput?: React.Dispatch<React.SetStateAction<any>>;
}

export default function ToolExamples<T>({
  title,
  subtitle,
  exampleCards,
  getGroups,
  setInput
}: ExampleProps<T>) {
  const { t } = useTranslation();
  const { setValues } = useFormikContext<T>();

  function changeInputResult(newInput: string | undefined, newOptions: T) {
    setInput?.(newInput);
    setValues(newOptions);
    const toolsElement = document.getElementById('tool');
    if (toolsElement) {
      toolsElement.scrollIntoView({ behavior: 'smooth' });
    }
  }

  return (
    <Box id="examples" mt={1}>
      <Stack direction="row" spacing={1} alignItems="baseline" mb={2}>
        <Typography
          component="h2"
          sx={{ fontSize: '1rem', fontWeight: 600, color: 'text.primary' }}
        >
          {t('toolExamples.title', { title })}
        </Typography>
        <Typography variant="caption" color="text.secondary">
          {subtitle ?? t('toolExamples.subtitle')}
        </Typography>
      </Stack>

      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: {
            xs: 'minmax(0, 1fr)',
            md: 'repeat(2, minmax(0, 1fr))',
            lg: 'repeat(3, minmax(0, 1fr))'
          },
          gap: 2
        }}
      >
        {exampleCards.map((card, index) => (
          <Box key={index} sx={{ minWidth: 0 }}>
            <ExampleCard
              title={card.title}
              description={card.description}
              sampleText={card.sampleText}
              sampleResult={card.sampleResult}
              sampleOptions={card.sampleOptions}
              getGroups={getGroups}
              changeInputResult={changeInputResult}
            />
          </Box>
        ))}
      </Box>
    </Box>
  );
}
