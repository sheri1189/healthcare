import * as Speech from 'expo-speech';
import { fireEvent, waitFor } from '@testing-library/react-native';

import type { MedicineItem } from '@/features/medicines/schema';
import { renderWithTheme } from '@/test/render';

import { ReadAloud } from '../ReadAloud';

const item: MedicineItem = {
  id: 'i1',
  name: 'Examplefen',
  strength: null,
  frequency: 'once_daily',
  interval_hours: null,
  weekday: null,
  timing: null,
  duration_days: null,
  confirmed_at: null,
  schedule: { id: 's1', times: ['08:00'], start_date: '2026-01-01', end_date: null, active: true },
};

const voices = Speech.getAvailableVoicesAsync as jest.Mock;

describe('ReadAloud', () => {
  it('shows large text and a notice when the phone has no voice', async () => {
    voices.mockResolvedValue([]);
    const { findByText, queryByText } = await renderWithTheme(<ReadAloud item={item} />);
    expect(await findByText(/Examplefen/)).toBeTruthy();
    expect(await findByText(/no voice for English/)).toBeTruthy();
    expect(queryByText('Listen')).toBeNull();
  });

  it('speaks the template text when a voice exists', async () => {
    voices.mockResolvedValue([{ identifier: 'v', name: 'v', quality: 'Default', language: 'en-US' }]);
    const { findByText } = await renderWithTheme(<ReadAloud item={item} />);
    fireEvent.press(await findByText('Listen'));
    await waitFor(() => expect(Speech.speak).toHaveBeenCalled());
    const [text, options] = (Speech.speak as jest.Mock).mock.calls[0];
    expect(text).toContain('Medicine: Examplefen.');
    expect(options.language).toBe('en-US');
  });
});
