export const globalInputHeight = 300;
export const codeInputHeightOffset = 7; // Offset to visually match Monaco and MUI TextField heights
export const globalDescriptionFontSize = 13;

// OmniTools-inspired joyful category palette (kept flat & WCAG-readable)
export const categoriesColors: string[] = [
  '#6BA33E', // Green
  '#1E96C8', // Sky blue
  '#A66E3E', // Warm copper
  '#C89200', // Golden amber
  '#9C5485' // Soft plum
];

export interface CategoryAccent {
  fg: string;
  bgLight: string;
  bgDark: string;
  fgDark: string;
}

const DEFAULT_ACCENT: CategoryAccent = {
  fg: '#4D61DA',
  fgDark: '#8596F5',
  bgLight: '#EEF1FD',
  bgDark: '#1E2540'
};

export const CATEGORY_ACCENTS: Record<string, CategoryAccent> = {
  'image-generic': {
    fg: '#5C9132',
    fgDark: '#92C962',
    bgLight: '#EEF6E7',
    bgDark: '#1E2A17'
  },
  pdf: {
    fg: '#1986B5',
    fgDark: '#5CC0E8',
    bgLight: '#E6F5FB',
    bgDark: '#142731'
  },
  string: {
    fg: '#9C6335',
    fgDark: '#D69C6A',
    bgLight: '#F7EFE7',
    bgDark: '#2B2017'
  },
  video: {
    fg: '#B37E00',
    fgDark: '#EFC248',
    bgLight: '#FDF6DF',
    bgDark: '#2B2412'
  },
  time: {
    fg: '#944D7D',
    fgDark: '#D68DBE',
    bgLight: '#F7ECF3',
    bgDark: '#2A1B25'
  },
  audio: {
    fg: '#1A8582',
    fgDark: '#57C4C0',
    bgLight: '#E6F4F3',
    bgDark: '#132727'
  },
  json: {
    fg: '#4D61DA',
    fgDark: '#8596F5',
    bgLight: '#EEF1FD',
    bgDark: '#1E2540'
  },
  list: {
    fg: '#BE5252',
    fgDark: '#E88B8B',
    bgLight: '#FBECEC',
    bgDark: '#2C1B1B'
  },
  csv: {
    fg: '#25825A',
    fgDark: '#63C698',
    bgLight: '#E7F5EE',
    bgDark: '#15271F'
  },
  number: {
    fg: '#4463A0',
    fgDark: '#86A4DF',
    bgLight: '#EBF0F9',
    bgDark: '#1A2233'
  },
  png: {
    fg: '#608228',
    fgDark: '#A0C95A',
    bgLight: '#EFF5E5',
    bgDark: '#212A16'
  },
  xml: {
    fg: '#B85A26',
    fgDark: '#E8925F',
    bgLight: '#FAEDE6',
    bgDark: '#2B1D15'
  },
  gif: {
    fg: '#7150B5',
    fgDark: '#AB90E8',
    bgLight: '#F1ECFA',
    bgDark: '#231C31'
  },
  converters: {
    fg: '#25769E',
    fgDark: '#65B5DC',
    bgLight: '#E8F3F8',
    bgDark: '#16252E'
  }
};

export function getCategoryAccent(
  category: string | undefined,
  isDark: boolean
) {
  const accent = (category && CATEGORY_ACCENTS[category]) || DEFAULT_ACCENT;
  return {
    color: isDark ? accent.fgDark : accent.fg,
    bg: isDark ? accent.bgDark : accent.bgLight
  };
}
