import type { ColorTokens } from './tokens';

export type Tone =
  | 'primary'
  | 'secondary'
  | 'brand'
  | 'onPrimary'
  | 'accent'
  | 'danger'
  | 'success'
  | 'warning';

const toneKey: Record<Tone, keyof ColorTokens> = {
  primary: 'textPrimary',
  secondary: 'textSecondary',
  brand: 'primary',
  onPrimary: 'onPrimary',
  accent: 'accent',
  danger: 'danger',
  success: 'success',
  warning: 'warning',
};

export const toneColor = (palette: ColorTokens, tone: Tone): string => palette[toneKey[tone]];
