import { fireEvent } from '@testing-library/react-native';

import { renderWithTheme } from '@/test/render';

import { AdherenceWidget } from '../AdherenceWidget';

const analytics = {
  days: 7,
  from_date: '2026-01-01',
  to_date: '2026-01-07',
  daily: [],
  totals: { taken: 1, skipped: 0, missed: 0, due: 1 },
  adherence_percent: 100,
  streak_days: 3,
};

describe('AdherenceWidget', () => {
  it('is not tappable without onPress', async () => {
    const { getByText, queryByRole } = await renderWithTheme(<AdherenceWidget analytics={analytics} />);
    expect(getByText('Adherence')).toBeTruthy();
    expect(queryByRole('button')).toBeNull();
  });

  it('calls onPress when tappable', async () => {
    const onPress = jest.fn();
    const { getByRole } = await renderWithTheme(
      <AdherenceWidget analytics={analytics} onPress={onPress} />,
    );
    fireEvent.press(getByRole('button'));
    expect(onPress).toHaveBeenCalledTimes(1);
  });
});
