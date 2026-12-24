import React, { useMemo, useState } from 'react';
import {
  Box,
  Grid,
  InputAdornment,
  Stack,
  TextField,
  Typography,
  useTheme
} from '@mui/material';
import SearchIcon from '@mui/icons-material/Search';
import { useParams } from 'react-router-dom';
import { Helmet } from 'react-helmet';
import { useTranslation } from 'react-i18next';
import { Icon } from '@iconify/react';
import { filterTools, getToolsByCategory } from '../../tools';
import { getToolCategoryTitle } from '@utils/string';
import { validNamespaces } from '../../i18n';
import ToolBreadcrumb from '@components/ToolBreadcrumb';
import ToolCard from '@components/allTools/ToolCard';
import AdSlot from '@components/ads/AdSlot';
import { CategoryGuideSection } from '@components/ToolGuideSection';
import { getCategoryAccent } from 'config/uiConfig';
import { buildCanonicalUrl } from 'config/siteConfig';

export default function ToolsByCategory() {
  const theme = useTheme();
  const { categoryName } = useParams();
  const [searchTerm, setSearchTerm] = useState('');
  const { t } = useTranslation(validNamespaces);

  const rawTitle = getToolCategoryTitle(categoryName as string, t);
  const categoryInfo = useMemo(
    () => getToolsByCategory([], t).find(({ type }) => type === categoryName),
    [categoryName, t]
  );

  const categoryTools = useMemo(
    () => filterTools(categoryInfo?.tools ?? [], searchTerm, [], t),
    [categoryInfo, searchTerm, t]
  );

  return (
    <Box
      sx={{
        maxWidth: 1200,
        mx: 'auto',
        px: { xs: 2, md: 4 },
        py: { xs: 3, md: 4 }
      }}
    >
      <Helmet>
        <title>{`${rawTitle} | Toolso.me`}</title>
        <meta
          name="description"
          content={
            categoryInfo?.description ||
            `Free browser-based ${rawTitle.toLowerCase()} on Toolso.me.`
          }
        />
        <meta property="og:title" content={`${rawTitle} | Toolso.me`} />
        <meta
          property="og:description"
          content={
            categoryInfo?.description ||
            `Free browser-based ${rawTitle.toLowerCase()} on Toolso.me.`
          }
        />
        <link
          rel="canonical"
          href={buildCanonicalUrl(`/categories/${categoryName ?? ''}`)}
        />
        <script type="application/ld+json">
          {JSON.stringify({
            '@context': 'https://schema.org',
            '@type': 'CollectionPage',
            name: rawTitle,
            url: buildCanonicalUrl(`/categories/${categoryName}`)
          })}
        </script>
      </Helmet>

      <ToolBreadcrumb
        items={[{ title: 'All Tools', link: '/' }, { title: rawTitle }]}
      />

      <Stack
        direction={{ xs: 'column', md: 'row' }}
        justifyContent="space-between"
        alignItems={{ xs: 'stretch', md: 'flex-end' }}
        spacing={2}
        mt={2}
        mb={3}
      >
        <Stack direction="row" spacing={1.5} alignItems="center">
          {categoryInfo?.icon &&
            (() => {
              const accent = getCategoryAccent(
                categoryInfo.type,
                theme.palette.mode === 'dark'
              );
              return (
                <Box
                  sx={{
                    width: 48,
                    height: 48,
                    borderRadius: '12px',
                    bgcolor: accent.bg,
                    color: accent.color,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                    border: `1px solid ${theme.palette.divider}`
                  }}
                >
                  <Icon icon={categoryInfo.icon} fontSize={24} />
                </Box>
              );
            })()}
          <Box>
            <Typography
              variant="h1"
              sx={{
                fontSize: { xs: '1.4rem', md: '1.75rem' },
                fontWeight: 700
              }}
            >
              {rawTitle}
            </Typography>
            {categoryInfo?.description && (
              <Typography
                variant="body2"
                color="text.secondary"
                sx={{ maxWidth: 640 }}
              >
                {categoryInfo.description}
              </Typography>
            )}
          </Box>
        </Stack>

        <TextField
          size="small"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          placeholder={`Filter ${rawTitle.toLowerCase()}...`}
          sx={{ width: { xs: '100%', md: 270 } }}
          InputProps={{
            startAdornment: (
              <InputAdornment position="start">
                <SearchIcon fontSize="small" sx={{ color: 'text.secondary' }} />
              </InputAdornment>
            )
          }}
        />
      </Stack>

      <AdSlot slot="categoryTop" />

      <Grid container spacing={2}>
        {categoryTools.map((tool) => (
          <Grid item xs={12} sm={6} lg={4} xl={3} key={tool.path}>
            <ToolCard
              title={t(tool.name) as any}
              description={t(tool.shortDescription) as any}
              link={`/${tool.path}`}
              icon={tool.icon}
              category={categoryInfo?.type ?? tool.type}
            />
          </Grid>
        ))}
      </Grid>

      {categoryTools.length === 0 && (
        <Box
          sx={{
            py: 6,
            textAlign: 'center',
            borderRadius: 2,
            border: `1px dashed ${theme.palette.divider}`,
            bgcolor: 'background.paper'
          }}
        >
          <Typography variant="body2" color="text.secondary">
            No tools matched "{searchTerm}".
          </Typography>
        </Box>
      )}

      {categoryName && (
        <CategoryGuideSection category={categoryName} title={rawTitle} />
      )}
    </Box>
  );
}
