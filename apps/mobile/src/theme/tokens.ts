export type ColorScheme = 'light' | 'dark';

export type ColorTokens = {
  primary: string;
  onPrimary: string;
  primarySoft: string;
  accent: string;
  background: string;
  surface: string;
  border: string;
  textPrimary: string;
  textSecondary: string;
  success: string;
  warning: string;
  danger: string;
};

export const colors: Record<ColorScheme, ColorTokens> = {
  light: {
    primary: '#00736F',
    onPrimary: '#FFFFFF',
    primarySoft: '#E0F4F2',
    accent: '#C94F27',
    background: '#F5F8F8',
    surface: '#FFFFFF',
    border: '#DCE5E6',
    textPrimary: '#10201F',
    textSecondary: '#526463',
    success: '#1B7F3B',
    warning: '#8A5A00',
    danger: '#C62F32',
  },
  dark: {
    primary: '#2BBDB8',
    onPrimary: '#04211F',
    primarySoft: '#0F3332',
    accent: '#FF8A63',
    background: '#0B1216',
    surface: '#121C22',
    border: '#24333B',
    textPrimary: '#EAF2F2',
    textSecondary: '#9DB1B1',
    success: '#4FCB74',
    warning: '#F2B53A',
    danger: '#FF6B6E',
  },
};

export const chartSeries: Record<ColorScheme, readonly [string, string, string, string, string]> = {
  light: ['#00918F', '#E8663D', '#4A63D0', '#B7791F', '#B0487F'],
  dark: ['#1FA3A5', '#E06A45', '#6F86E8', '#B98520', '#C9609A'],
};

export const qrColors = { foreground: '#000000', background: '#FFFFFF' } as const;

export const fontSizes = { xs: 13, sm: 15, md: 17, lg: 20, xl: 24, xxl: 32 } as const;

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;

export const radius = { input: 12, card: 16, sheet: 24, pill: 999 } as const;

export const motion = { fast: 150, normal: 200, slow: 250, deliberate: 300 } as const;

export const control = { sm: 40, md: 48, lg: 56 } as const;

export type ControlSize = keyof typeof control;

export const touchTarget = 48;

export const ICON_STROKE = 1.75;

export const iconSizes = { xs: 16, sm: 20, md: 24, lg: 32, xl: 48 } as const;

export type IconSize = keyof typeof iconSizes;

export const blur = { sheet: 40, toast: 60 } as const;

const channel = (value: number): number => {
  const scaled = value / 255;
  return scaled <= 0.03928 ? scaled / 12.92 : Math.pow((scaled + 0.055) / 1.055, 2.4);
};

const parseHex = (hex: string): [number, number, number] => {
  const clean = hex.replace('#', '');
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
};

export const relativeLuminance = (hex: string): number => {
  const [r, g, b] = parseHex(hex);
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
};

export const contrastRatio = (foreground: string, background: string): number => {
  const a = relativeLuminance(foreground);
  const b = relativeLuminance(background);
  const lighter = Math.max(a, b);
  const darker = Math.min(a, b);
  return (lighter + 0.05) / (darker + 0.05);
};

export const mixColors = (from: string, to: string, amount: number): string => {
  const a = parseHex(from);
  const b = parseHex(to);
  const mixed = a.map((value, index) => Math.round(value + (b[index] - value) * amount));
  return `#${mixed.map((value) => value.toString(16).padStart(2, '0')).join('').toUpperCase()}`;
};

export const withAlpha = (hex: string, alpha: number): string => {
  const [r, g, b] = parseHex(hex);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
};
