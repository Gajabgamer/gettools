import React from 'react';
import { Breadcrumbs, Typography, useTheme } from '@mui/material';
import { Link } from 'react-router-dom';

interface BreadcrumbItem {
  title: string;
  link?: string;
}

interface BreadcrumbComponentProps {
  items: BreadcrumbItem[];
}

const ToolBreadcrumb: React.FC<BreadcrumbComponentProps> = ({ items }) => {
  const theme = useTheme();
  return (
    <Breadcrumbs
      aria-label="breadcrumb"
      sx={{ fontSize: '0.82rem', color: 'text.secondary' }}
    >
      {items.map((item, index) => {
        if (index === items.length - 1 || !item.link) {
          return (
            <Typography
              key={index}
              sx={{
                fontSize: '0.82rem',
                color: 'text.primary',
                fontWeight: 500
              }}
            >
              {item.title}
            </Typography>
          );
        }
        return (
          <Link
            to={item.link}
            key={index}
            style={{
              color: theme.palette.text.secondary,
              textDecoration: 'none'
            }}
          >
            {item.title}
          </Link>
        );
      })}
    </Breadcrumbs>
  );
};

export default ToolBreadcrumb;
