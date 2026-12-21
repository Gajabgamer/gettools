import { createTheme, ThemeOptions } from '@mui/material';

const sharedThemeOptions: ThemeOptions = {
  shape: {
    borderRadius: 8
  },
  typography: {
    fontFamily:
      "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
    h1: {
      fontWeight: 700,
      letterSpacing: '-0.025em',
      lineHeight: 1.2
    },
    h2: {
      fontWeight: 600,
      letterSpacing: '-0.015em',
      lineHeight: 1.3
    },
    h3: {
      fontWeight: 600,
      letterSpacing: '-0.01em',
      lineHeight: 1.35
    },
    h4: { fontWeight: 600, lineHeight: 1.35 },
    h5: { fontWeight: 600, lineHeight: 1.4 },
    h6: { fontWeight: 600, lineHeight: 1.4 },
    body1: { lineHeight: 1.55 },
    body2: { lineHeight: 1.5 },
    button: {
      textTransform: 'none',
      fontWeight: 500,
      letterSpacing: '-0.005em'
    }
  },
  zIndex: { snackbar: 100000 }
};

// WCAG AA verified palette:
// Light: #4D61DA on #FFFFFF = 5.08:1 | #FFFFFF on #4D61DA = 5.08:1 | #5A6478 on #FFFFFF = 6.02:1
// Dark:  #8596F5 on #181B22 = 6.13:1 | #0F1219 on #8596F5 = 6.62:1 | #9AA4B8 on #181B22 = 6.94:1
export const lightTheme = createTheme({
  ...sharedThemeOptions,
  palette: {
    mode: 'light',
    primary: {
      main: '#4D61DA',
      light: '#EEF1FD',
      dark: '#3E50C2',
      contrastText: '#FFFFFF'
    },
    secondary: {
      main: '#5A6478',
      contrastText: '#FFFFFF'
    },
    background: {
      default: '#F6F7FB',
      paper: '#FFFFFF',
      hover: '#F1F3F9',
      lightSecondary: '#F4F6FB',
      darkSecondary: '#4D61DA'
    },
    divider: '#E2E6F0',
    text: {
      primary: '#1B212E',
      secondary: '#5A6478'
    }
  },
  components: {
    MuiCssBaseline: {
      styleOverrides: {
        body: {
          backgroundColor: '#F6F7FB',
          color: '#1B212E',
          WebkitFontSmoothing: 'antialiased'
        }
      }
    },
    MuiButton: {
      defaultProps: { disableElevation: true },
      styleOverrides: {
        root: {
          borderRadius: 8,
          fontWeight: 500,
          minHeight: 36,
          paddingInline: 16,
          transition:
            'background-color 150ms ease-out, border-color 150ms ease-out, transform 120ms ease-out',
          '&:active': {
            transform: 'scale(0.98)'
          }
        },
        sizeSmall: {
          minHeight: 32,
          paddingInline: 12,
          fontSize: '0.8125rem'
        },
        contained: {
          backgroundColor: '#4D61DA',
          color: '#FFFFFF',
          '&:hover': { backgroundColor: '#3E50C2' }
        },
        outlined: {
          borderColor: '#D0D6E4',
          color: '#1B212E',
          '&:hover': {
            borderColor: '#4D61DA',
            backgroundColor: '#EEF1FD'
          }
        }
      }
    },
    MuiPaper: {
      styleOverrides: {
        root: { backgroundImage: 'none' }
      }
    },
    MuiCard: {
      defaultProps: { elevation: 0 },
      styleOverrides: {
        root: {
          border: '1px solid #E2E6F0',
          boxShadow: 'none',
          backgroundImage: 'none',
          borderRadius: 12
        }
      }
    },
    MuiOutlinedInput: {
      styleOverrides: {
        root: {
          borderRadius: 8,
          backgroundColor: '#FFFFFF',
          '& .MuiOutlinedInput-notchedOutline': { borderColor: '#D5DBE7' },
          '&:hover .MuiOutlinedInput-notchedOutline': {
            borderColor: '#B8C1D4'
          },
          '&.Mui-focused .MuiOutlinedInput-notchedOutline': {
            borderColor: '#4D61DA',
            borderWidth: 1.5
          }
        }
      }
    },
    MuiDivider: {
      styleOverrides: { root: { borderColor: '#E2E6F0' } }
    }
  }
});

export const darkTheme = createTheme({
  ...sharedThemeOptions,
  palette: {
    mode: 'dark',
    primary: {
      main: '#8596F5',
      light: '#1E2540',
      dark: '#9BA9F8',
      contrastText: '#0F1219'
    },
    secondary: {
      main: '#9AA4B8',
      contrastText: '#111318'
    },
    background: {
      default: '#101319',
      paper: '#181C24',
      hover: '#202530',
      lightSecondary: '#1C202B',
      darkSecondary: '#4D61DA'
    },
    divider: '#2A303D',
    text: {
      primary: '#E9EDF5',
      secondary: '#9AA4B8'
    }
  },
  components: {
    MuiCssBaseline: {
      styleOverrides: {
        body: {
          backgroundColor: '#101319',
          color: '#E9EDF5',
          WebkitFontSmoothing: 'antialiased'
        }
      }
    },
    MuiButton: {
      defaultProps: { disableElevation: true },
      styleOverrides: {
        root: {
          borderRadius: 8,
          fontWeight: 500,
          minHeight: 36,
          paddingInline: 16,
          transition:
            'background-color 150ms ease-out, border-color 150ms ease-out, transform 120ms ease-out',
          '&:active': {
            transform: 'scale(0.98)'
          }
        },
        sizeSmall: {
          minHeight: 32,
          paddingInline: 12,
          fontSize: '0.8125rem'
        },
        contained: {
          backgroundColor: '#8596F5',
          color: '#0F1219',
          '&:hover': { backgroundColor: '#9BA9F8' }
        },
        outlined: {
          borderColor: '#363D4E',
          color: '#E9EDF5',
          '&:hover': {
            borderColor: '#8596F5',
            backgroundColor: '#1E2540'
          }
        }
      }
    },
    MuiPaper: {
      styleOverrides: {
        root: { backgroundImage: 'none' }
      }
    },
    MuiCard: {
      defaultProps: { elevation: 0 },
      styleOverrides: {
        root: {
          border: '1px solid #2A303D',
          boxShadow: 'none',
          backgroundImage: 'none',
          borderRadius: 12
        }
      }
    },
    MuiOutlinedInput: {
      styleOverrides: {
        root: {
          borderRadius: 8,
          backgroundColor: '#141720',
          '& .MuiOutlinedInput-notchedOutline': { borderColor: '#313847' },
          '&:hover .MuiOutlinedInput-notchedOutline': {
            borderColor: '#485166'
          },
          '&.Mui-focused .MuiOutlinedInput-notchedOutline': {
            borderColor: '#8596F5',
            borderWidth: 1.5
          }
        }
      }
    },
    MuiDivider: {
      styleOverrides: { root: { borderColor: '#2A303D' } }
    }
  }
});
