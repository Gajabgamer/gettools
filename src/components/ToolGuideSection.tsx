import AdSlot from './ads/AdSlot';
import React, { useMemo } from 'react';
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Box,
  Button,
  Grid,
  Stack,
  Typography,
  useTheme
} from '@mui/material';
import { Icon } from '@iconify/react';
import { Link } from 'react-router-dom';
import {
  getCategoryDocumentation,
  getToolDocumentation
} from '../data/toolGuideContent';
import { getCategoryAccent } from 'config/uiConfig';

interface ToolGuideSectionProps {
  category: string;
  slug: string;
  title: string;
  description: string;
}

export default function ToolGuideSection({
  category,
  slug,
  title,
  description
}: ToolGuideSectionProps) {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';
  const accent = getCategoryAccent(category, isDark);

  const doc = useMemo(
    () => getToolDocumentation({ category, slug, title, description }),
    [category, slug, title, description]
  );

  const cardSx = {
    p: { xs: 2.25, sm: 2.75 },
    height: '100%',
    borderRadius: '12px',
    bgcolor: 'background.paper',
    border: `1px solid ${theme.palette.divider}`
  };

  return (
    <Box
      component="section"
      aria-label={`Documentation and FAQ for ${title}`}
      sx={{ mt: 5 }}
    >
      <Box sx={{ mb: 3 }}>
        {/* Tool-specific steps stay visible. */}

        <Box sx={cardSx}>
          <Stack direction="row" spacing={1} alignItems="center" mb={1.25}>
            <Icon
              icon="lucide:list-ordered"
              fontSize={18}
              style={{ color: theme.palette.primary.main }}
            />
            <Typography
              variant="h2"
              sx={{ fontSize: '1.05rem', fontWeight: 700 }}
            >
              How to use
            </Typography>
          </Stack>
          <Box
            component="ol"
            sx={{
              m: 0,
              p: 0,
              listStyle: 'none',
              display: 'grid',
              gap: 0.85,
              color: 'text.secondary',
              fontSize: '0.875rem',
              lineHeight: 1.65
            }}
          >
            {doc.steps.map((step, index) => (
              <Stack
                component="li"
                key={step}
                direction="row"
                alignItems="flex-start"
                gap={1.25}
              >
                <Box
                  component="span"
                  sx={{
                    borderRadius: '50%',
                    color: 'primary.main',
                    bgcolor: 'action.selected',
                    width: 23,
                    height: 23,
                    fontWeight: 600,
                    fontSize: 13,
                    display: 'grid',
                    placeItems: 'center',
                    flexShrink: 0
                  }}
                >
                  {index + 1}
                </Box>
                <span>{step}</span>
              </Stack>
            ))}
          </Box>

          {doc.tips.length > 0 && (
            <Box
              sx={{
                mt: 2.25,
                pt: 1.75,
                borderTop: `1px solid ${theme.palette.divider}`
              }}
            >
              <Typography
                variant="subtitle2"
                fontWeight={600}
                color="text.primary"
                mb={0.75}
              >
                Practical tips
              </Typography>
              <Box
                component="ul"
                sx={{
                  m: 0,
                  pl: 2.25,
                  display: 'grid',
                  gap: 0.55,
                  color: 'text.secondary',
                  fontSize: '0.84rem',
                  lineHeight: 1.6
                }}
              >
                {doc.tips.map((tip) => (
                  <li key={tip}>{tip}</li>
                ))}
              </Box>
            </Box>
          )}
        </Box>
      </Box>
      {/* Matching in depth guide callout when available */}
      {doc.relatedGuide && (
        <Box
          sx={{
            mb: 3,
            p: { xs: 2, sm: 2.25 },
            borderRadius: '12px',
            bgcolor: accent.bg,
            border: `1px solid ${theme.palette.divider}`,
            display: 'flex',
            flexDirection: { xs: 'column', sm: 'row' },
            alignItems: { xs: 'flex-start', sm: 'center' },
            justifyContent: 'space-between',
            gap: 2
          }}
        >
          <Stack direction="row" spacing={1.5} alignItems="center">
            <Box
              sx={{
                width: 36,
                height: 36,
                borderRadius: '9px',
                bgcolor: 'background.paper',
                color: accent.color,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
                border: `1px solid ${theme.palette.divider}`
              }}
            >
              <Icon icon="lucide:book-open" fontSize={18} />
            </Box>
            <Box>
              <Typography
                variant="caption"
                sx={{
                  fontWeight: 600,
                  color: accent.color,
                  display: 'block',
                  lineHeight: 1.3
                }}
              >
                Step by step walkthrough
              </Typography>
              <Typography
                variant="subtitle2"
                fontWeight={600}
                color="text.primary"
              >
                {doc.relatedGuide.title}
              </Typography>
            </Box>
          </Stack>

          <Button
            component={Link}
            to={doc.relatedGuide.href}
            variant="outlined"
            size="small"
            sx={{
              textTransform: 'none',
              fontWeight: 600,
              flexShrink: 0,
              bgcolor: 'background.paper'
            }}
          >
            Read full guide
          </Button>
        </Box>
      )}

      <Accordion
        disableGutters
        elevation={0}
        sx={{
          border: 1,
          borderColor: 'divider',
          borderRadius: '12px',
          overflow: 'hidden',
          '&:before': { display: 'none' }
        }}
      >
        <AccordionSummary expandIcon={<Icon icon="lucide:chevron-down" />}>
          <Typography fontWeight={600}>
            About {title}, technical details and privacy
          </Typography>
        </AccordionSummary>
        <AccordionDetails>
          <Grid container spacing={2.25}>
            <Grid item xs={12} md={12}>
              <Box sx={cardSx}>
                <Stack
                  direction="row"
                  spacing={1}
                  alignItems="center"
                  mb={1.25}
                >
                  <Icon
                    icon="lucide:info"
                    fontSize={18}
                    style={{ color: theme.palette.primary.main }}
                  />
                  <Typography
                    variant="h2"
                    sx={{ fontSize: '1.05rem', fontWeight: 700 }}
                  >
                    {doc.aboutHeading}
                  </Typography>
                </Stack>
                <Stack spacing={1.25}>
                  {doc.aboutParagraphs.map((paragraph, idx) => (
                    <Typography
                      key={idx}
                      variant="body2"
                      color="text.secondary"
                      sx={{ lineHeight: 1.7, fontSize: '0.9rem' }}
                    >
                      {paragraph}
                    </Typography>
                  ))}
                </Stack>

                {doc.useCases.length > 0 && (
                  <Box mt={2.25}>
                    <Typography
                      variant="subtitle2"
                      fontWeight={600}
                      color="text.primary"
                      mb={1}
                    >
                      Common use cases
                    </Typography>
                    <Box
                      component="ul"
                      sx={{
                        m: 0,
                        pl: 2.25,
                        display: 'grid',
                        gap: 0.6,
                        color: 'text.secondary',
                        fontSize: '0.875rem',
                        lineHeight: 1.6
                      }}
                    >
                      {doc.useCases.map((item) => (
                        <li key={item}>{item}</li>
                      ))}
                    </Box>
                  </Box>
                )}
              </Box>
            </Grid>

            <Grid item xs={12} md={6}>
              <Box sx={cardSx}>
                <Stack
                  direction="row"
                  spacing={1}
                  alignItems="center"
                  mb={1.25}
                >
                  <Icon
                    icon="lucide:cpu"
                    fontSize={18}
                    style={{ color: theme.palette.primary.main }}
                  />
                  <Typography
                    variant="h2"
                    sx={{ fontSize: '1.02rem', fontWeight: 700 }}
                  >
                    Technical details
                  </Typography>
                </Stack>
                <Typography
                  variant="caption"
                  sx={{
                    display: 'block',
                    fontWeight: 600,
                    color: 'text.primary',
                    mb: 0.75,
                    fontSize: '0.8rem'
                  }}
                >
                  Engine: {doc.engineLabel}
                </Typography>
                <Typography
                  variant="body2"
                  color="text.secondary"
                  sx={{ lineHeight: 1.7, fontSize: '0.88rem', mb: 1.25 }}
                >
                  {doc.technicalDetails}
                </Typography>
                <Typography
                  variant="body2"
                  color="text.secondary"
                  sx={{ lineHeight: 1.65, fontSize: '0.85rem' }}
                >
                  {doc.limitsNote}
                </Typography>
              </Box>
            </Grid>

            <Grid item xs={12} md={6}>
              <Box sx={cardSx}>
                <Stack
                  direction="row"
                  spacing={1}
                  alignItems="center"
                  mb={1.25}
                >
                  <Icon
                    icon="lucide:shield-check"
                    fontSize={18}
                    style={{ color: isDark ? '#86efac' : '#15803d' }}
                  />
                  <Typography
                    variant="h2"
                    sx={{ fontSize: '1.02rem', fontWeight: 700 }}
                  >
                    Privacy and local security
                  </Typography>
                </Stack>
                <Typography
                  variant="body2"
                  color="text.secondary"
                  sx={{ lineHeight: 1.7, fontSize: '0.88rem', mb: 1.5 }}
                >
                  {doc.privacyNote}
                </Typography>
                <Typography
                  variant="body2"
                  color="text.secondary"
                  sx={{ lineHeight: 1.65, fontSize: '0.85rem' }}
                >
                  Want to verify how files and cookies are handled across the
                  site? Read our{' '}
                  <Link
                    to="/privacy"
                    style={{
                      color: theme.palette.primary.main,
                      fontWeight: 600,
                      textDecoration: 'none'
                    }}
                  >
                    Privacy Policy
                  </Link>{' '}
                  or learn more on the{' '}
                  <Link
                    to="/about"
                    style={{
                      color: theme.palette.primary.main,
                      fontWeight: 600,
                      textDecoration: 'none'
                    }}
                  >
                    About page
                  </Link>
                  .
                </Typography>
              </Box>
            </Grid>
          </Grid>
        </AccordionDetails>
      </Accordion>
      <Box sx={{ my: 4 }}>
        <AdSlot slot="toolBottom" />
      </Box>
      {/* Frequently Asked Questions */}
      {doc.faqs.length > 0 && (
        <Box mt={3.5}>
          <Typography
            variant="h2"
            sx={{ fontSize: '1.05rem', fontWeight: 700, mb: 1.5 }}
          >
            Frequently asked questions
          </Typography>
          <Stack spacing={1.1}>
            {doc.faqs.map((faq, idx) => (
              <Accordion
                key={faq.question}
                defaultExpanded={idx === 0}
                disableGutters
                elevation={0}
                sx={{
                  borderRadius: '12px !important',
                  border: `1px solid ${theme.palette.divider}`,
                  bgcolor: 'background.paper',
                  '&:before': { display: 'none' },
                  overflow: 'hidden'
                }}
              >
                <AccordionSummary
                  expandIcon={
                    <Icon
                      icon="lucide:chevron-down"
                      fontSize={18}
                      style={{ color: theme.palette.text.secondary }}
                    />
                  }
                  sx={{ px: 2.25, py: 0.4 }}
                >
                  <Typography
                    variant="subtitle2"
                    fontWeight={600}
                    color="text.primary"
                    sx={{ fontSize: '0.9rem' }}
                  >
                    {faq.question}
                  </Typography>
                </AccordionSummary>
                <AccordionDetails sx={{ px: 2.25, pt: 0, pb: 2 }}>
                  <Typography
                    variant="body2"
                    color="text.secondary"
                    sx={{ lineHeight: 1.7, fontSize: '0.88rem' }}
                  >
                    {faq.answer}
                  </Typography>
                </AccordionDetails>
              </Accordion>
            ))}
          </Stack>
        </Box>
      )}
    </Box>
  );
}

interface CategoryGuideSectionProps {
  category: string;
  title: string;
}

export function CategoryGuideSection({
  category,
  title
}: CategoryGuideSectionProps) {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';
  const doc = useMemo(() => getCategoryDocumentation(category), [category]);

  return (
    <Box component="section" aria-label={`About ${title}`} sx={{ mt: 6 }}>
      <Grid container spacing={2.25}>
        <Grid item xs={12} md={7}>
          <Box
            sx={{
              p: { xs: 2.25, sm: 2.75 },
              height: '100%',
              borderRadius: '12px',
              bgcolor: 'background.paper',
              border: `1px solid ${theme.palette.divider}`
            }}
          >
            <Typography
              variant="h2"
              sx={{ fontSize: '1.08rem', fontWeight: 700, mb: 1.25 }}
            >
              About {title}
            </Typography>
            <Typography
              variant="body2"
              color="text.secondary"
              sx={{ lineHeight: 1.7, fontSize: '0.9rem', mb: 1.5 }}
            >
              {doc.overview}
            </Typography>
            <Typography
              variant="subtitle2"
              fontWeight={600}
              color="text.primary"
              mb={0.75}
            >
              How these tools run
            </Typography>
            <Typography
              variant="body2"
              color="text.secondary"
              sx={{ lineHeight: 1.7, fontSize: '0.88rem' }}
            >
              {doc.engineDetails}
            </Typography>
          </Box>
        </Grid>

        <Grid item xs={12} md={5}>
          <Box
            sx={{
              p: { xs: 2.25, sm: 2.75 },
              height: '100%',
              borderRadius: '12px',
              bgcolor: 'background.paper',
              border: `1px solid ${theme.palette.divider}`
            }}
          >
            <Stack direction="row" spacing={1} alignItems="center" mb={1.25}>
              <Icon
                icon="lucide:shield-check"
                fontSize={18}
                style={{ color: isDark ? '#86efac' : '#15803d' }}
              />
              <Typography
                variant="h2"
                sx={{ fontSize: '1.05rem', fontWeight: 700 }}
              >
                Privacy and device notes
              </Typography>
            </Stack>
            <Typography
              variant="body2"
              color="text.secondary"
              sx={{ lineHeight: 1.7, fontSize: '0.88rem', mb: 1.25 }}
            >
              {doc.privacyNote}
            </Typography>
            <Typography
              variant="body2"
              color="text.secondary"
              sx={{ lineHeight: 1.65, fontSize: '0.85rem' }}
            >
              {doc.limitsNote}
            </Typography>
          </Box>
        </Grid>
      </Grid>

      <Box mt={3.5}>
        <Typography
          variant="h2"
          sx={{ fontSize: '1.05rem', fontWeight: 700, mb: 1.5 }}
        >
          Common questions about {title.toLowerCase()}
        </Typography>
        <Stack spacing={1.1}>
          {doc.faqs.map((faq, idx) => (
            <Accordion
              key={faq.question}
              defaultExpanded={idx === 0}
              disableGutters
              elevation={0}
              sx={{
                borderRadius: '12px !important',
                border: `1px solid ${theme.palette.divider}`,
                bgcolor: 'background.paper',
                '&:before': { display: 'none' },
                overflow: 'hidden'
              }}
            >
              <AccordionSummary
                expandIcon={
                  <Icon
                    icon="lucide:chevron-down"
                    fontSize={18}
                    style={{ color: theme.palette.text.secondary }}
                  />
                }
                sx={{ px: 2.25, py: 0.4 }}
              >
                <Typography variant="subtitle2" fontWeight={600}>
                  {faq.question}
                </Typography>
              </AccordionSummary>
              <AccordionDetails sx={{ px: 2.25, pt: 0, pb: 2 }}>
                <Typography
                  variant="body2"
                  color="text.secondary"
                  sx={{ lineHeight: 1.7, fontSize: '0.88rem' }}
                >
                  {faq.answer}
                </Typography>
              </AccordionDetails>
            </Accordion>
          ))}
        </Stack>
      </Box>
    </Box>
  );
}
