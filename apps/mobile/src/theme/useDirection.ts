import { useTheme } from './useTheme';

export function useDirection(): { isRtl: boolean; direction: 1 | -1 } {
  const { isRtl, direction } = useTheme();
  return { isRtl, direction };
}
