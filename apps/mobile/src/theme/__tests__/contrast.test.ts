import { gradientsFor } from '../gradients';
import { colors, contrastRatio, type ColorScheme } from '../tokens';

const schemes: ColorScheme[] = ['light', 'dark'];

describe('WCAG AA contrast', () => {
  it.each(schemes)('%s: text tones meet 4.5 on background and surface', (scheme) => {
    const palette = colors[scheme];
    const foregrounds = [
      palette.textPrimary,
      palette.textSecondary,
      palette.primary,
      palette.success,
      palette.warning,
      palette.danger,
    ];
    for (const foreground of foregrounds) {
      expect(contrastRatio(foreground, palette.surface)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(foreground, palette.background)).toBeGreaterThanOrEqual(4.5);
    }
  });

  it.each(schemes)('%s: accent text meets 4.5 on surface', (scheme) => {
    const palette = colors[scheme];
    expect(contrastRatio(palette.accent, palette.surface)).toBeGreaterThanOrEqual(4.5);
  });

  it.each(schemes)('%s: text on soft primary meets 4.5', (scheme) => {
    const palette = colors[scheme];
    expect(contrastRatio(palette.primary, palette.primarySoft)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(palette.textPrimary, palette.primarySoft)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(palette.textSecondary, palette.primarySoft)).toBeGreaterThanOrEqual(4.5);
  });

  it.each(schemes)('%s: onPrimary meets 4.5 on both gradient stops', (scheme) => {
    const palette = colors[scheme];
    const gradients = gradientsFor(scheme);
    for (const stop of [...gradients.hero, ...gradients.emergency]) {
      expect(contrastRatio(palette.onPrimary, stop)).toBeGreaterThanOrEqual(4.5);
    }
    expect(contrastRatio(palette.onPrimary, palette.danger)).toBeGreaterThanOrEqual(4.5);
  });

  it.each(schemes)('%s: primary text meets 4.5 on the ambient gradient', (scheme) => {
    const palette = colors[scheme];
    for (const stop of gradientsFor(scheme).ambient) {
      expect(contrastRatio(palette.textPrimary, stop)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(palette.textSecondary, stop)).toBeGreaterThanOrEqual(4.5);
    }
  });
});
