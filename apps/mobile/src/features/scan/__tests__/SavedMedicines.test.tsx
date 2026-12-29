import * as Speech from 'expo-speech';
import { fireEvent, waitFor } from '@testing-library/react-native';

import type { MedicineItem } from '@/features/medicines/schema';
import { renderWithTheme } from '@/test/render';

import { SavedMedicines } from '../SavedMedicines';

const item = (id: string, name: string): MedicineItem => ({
  id,
  name,
  strength: '500 mg',
  frequency: 'twice_daily',
  interval_hours: null,
  weekday: null,
  timing: null,
  duration_days: 5,
  confirmed_at: '2026-03-01T00:00:00Z',
  schedule: {
    id: `s-${id}`,
    times: ['08:00', '20:00'],
    start_date: '2026-03-01',
    end_date: '2026-03-05',
    active: true,
  },
});

const voices = Speech.getAvailableVoicesAsync as jest.Mock;

describe('SavedMedicines', () => {
  it('offers read aloud for every saved medicine before finishing', async () => {
    voices.mockResolvedValue([
      { identifier: 'v', name: 'v', quality: 'Default', language: 'en-US' },
    ]);
    const onDone = jest.fn();
    const { findByText, getAllByText } = await renderWithTheme(
      <SavedMedicines items={[item('i1', 'Samplecillin'), item('i2', 'Examplefen')]} onDone={onDone} />,
    );
    expect(await findByText('Saved. Now listen and check')).toBeTruthy();
    expect(await findByText('Not pharmacist-checked')).toBeTruthy();
    expect(getAllByText('Read aloud')).toHaveLength(2);
    expect(getAllByText('Listen')).toHaveLength(2);
    fireEvent.press(getAllByText('Listen')[0]);
    await waitFor(() => expect(Speech.speak).toHaveBeenCalled());
    expect((Speech.speak as jest.Mock).mock.calls[0][0]).toContain('Medicine: Samplecillin.');
    fireEvent.press(await findByText('Done'));
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it('still shows large text when the phone has no voice', async () => {
    voices.mockResolvedValue([]);
    const { findByText, queryByText } = await renderWithTheme(
      <SavedMedicines items={[item('i1', 'Samplecillin')]} onDone={jest.fn()} />,
    );
    expect(await findByText(/Medicine: Samplecillin/)).toBeTruthy();
    expect(await findByText(/no voice for English/)).toBeTruthy();
    expect(queryByText('Listen')).toBeNull();
    expect(await findByText('Done')).toBeTruthy();
  });
});

describe('SavedMedicines sample label', () => {
  it('labels sample data clearly and hides the label otherwise', async () => {
    voices.mockResolvedValue([]);
    const sample = await renderWithTheme(
      <SavedMedicines items={[item('i1', 'Samplecillin')]} isSample onDone={jest.fn()} />,
    );
    expect(await sample.findByText('Sample data')).toBeTruthy();
    expect(await sample.findByText(/not real medicines/)).toBeTruthy();
    sample.unmount();
    const real = await renderWithTheme(
      <SavedMedicines items={[item('i1', 'Samplecillin')]} onDone={jest.fn()} />,
    );
    expect(real.queryByText('Sample data')).toBeNull();
  });
});
