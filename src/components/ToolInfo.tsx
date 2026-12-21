import { Box, Typography } from '@mui/material';

interface ExampleProps {
  title: string;
  description: string;
}

export default function ToolInfo({ title, description }: ExampleProps) {
  return (
    <Box
      mt={4}
      p={2.5}
      sx={{
        borderRadius: 2.5,
        bgcolor: 'background.paper',
        border: 1,
        borderColor: 'divider'
      }}
    >
      <Typography mb={1} fontSize={18} fontWeight={600} color="text.primary">
        {title}
      </Typography>
      <Typography fontSize={14} color="text.secondary" lineHeight={1.65}>
        {description}
      </Typography>
    </Box>
  );
}
