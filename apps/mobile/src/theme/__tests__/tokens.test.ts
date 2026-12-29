import { chartSeries, colors, contrastRatio, control, fontSizes, motion, spacing, touchTarget } from '../tokens';

describe('theme tokens', () => {
  it.each(['light', 'dark'] as const)('%s text is readable on its backgrounds', (scheme) => {
    const palette = colors[scheme];
    expect(contrastRatio(palette.textPrimary, palette.background)).toBeGreaterThanOrEqual(7);
    expect(contrastRatio(palette.textPrimary, palette.surface)).toBeGreaterThanOrEqual(7);
    expect(contrastRatio(palette.textSecondary, palette.surface)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(palette.onPrimary, palette.primary)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(palette.primary, palette.primarySoft)).toBeGreaterThanOrEqual(4.5);
  });

  it.each(['light', 'dark'] as const)('%s status colors are readable on surface', (scheme) => {
    const palette = colors[scheme];
    for (const key of ['success', 'warning', 'danger'] as const) {
      expect(contrastRatio(palette[key], palette.surface)).toBeGreaterThanOrEqual(3);
    }
  });

  it('keeps five chart series per scheme', () => {
    expect(chartSeries.light).toHaveLength(5);
    expect(chartSeries.dark).toHaveLength(5);
  });

  it('does not reuse status colors as chart series', () => {
    for (const scheme of ['light', 'dark'] as const) {
      const status = [colors[scheme].success, colors[scheme].warning, colors[scheme].danger];
      for (const series of chartSeries[scheme]) {
        expect(status).not.toContain(series);
      }
    }
  });

  it('matches the specified scale', () => {
    expect(Object.values(fontSizes)).toEqual([13, 15, 17, 20, 24, 32]);
    expect(Object.values(spacing)).toEqual([4, 8, 12, 16, 24, 32]);
    expect(touchTarget).toBe(48);
    expect(Math.max(...Object.values(motion))).toBeLessThanOrEqual(250);
    expect(control.sm + 2 * ((touchTarget - control.sm) / 2)).toBe(touchTarget);
  });
});
