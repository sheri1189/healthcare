import { renderWithTheme } from '@/test/render';

import { Badge } from '../Badge';

describe('Badge', () => {
  it.each(['success', 'warning', 'danger', 'neutral'] as const)(
    'shows the label for the %s tone',
    async (tone) => {
      const { getByText } = await renderWithTheme(<Badge tone={tone} label="Working" />);
      expect(getByText('Working')).toBeTruthy();
    },
  );
});
