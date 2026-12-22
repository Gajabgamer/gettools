import { Box, Grid, Typography } from '@mui/material';
import ToolCard from './ToolCard';
import { IconifyIcon } from '@iconify/react';
import { useTranslation } from 'react-i18next';
import { FullI18nKey } from '../../i18n';

export interface ToolCardProps {
  title: FullI18nKey;
  description: FullI18nKey;
  link: string;
  icon: IconifyIcon | string;
  category?: string;
  badge?: string;
}

interface AllToolsProps {
  title: string;
  toolCards: ToolCardProps[];
}

export default function AllTools({ title, toolCards }: AllToolsProps) {
  const { t } = useTranslation();
  if (toolCards.length === 0) return null;

  return (
    <Box mt={4} mb={4}>
      <Typography
        variant="h6"
        component="h2"
        sx={{
          mb: 2,
          fontSize: '1rem',
          fontWeight: 600,
          color: 'text.primary'
        }}
      >
        {title}
      </Typography>
      <Grid container spacing={2}>
        {toolCards.map((card) => (
          <Grid item xs={12} sm={6} lg={4} xl={3} key={card.link}>
            <ToolCard
              //@ts-ignore
              title={t(card.title)}
              //@ts-ignore
              description={t(card.description)}
              link={card.link}
              icon={card.icon}
              category={card.category}
            />
          </Grid>
        ))}
      </Grid>
    </Box>
  );
}
