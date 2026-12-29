import { fireEvent, waitFor } from '@testing-library/react-native';

import MedicinesScreen from '@/app/(patient)/medicines';
import { useActiveProfile } from '@/features/profiles/activeProfile';
import { useNetwork } from '@/lib/useNetwork';
import { entryOf } from '@/test/medicineFixtures';
import { renderWithTheme } from '@/test/render';

import { useMedicines } from '../api';
import { recordDose } from '../engine';
import { MemoryStore } from '../localStore';
import type { Prescription } from '../schema';
import { setLocalStoreForTests } from '../store';

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn(), back: jest.fn() }),
}));
jest.mock('../api');
jest.mock('../engine', () => ({
  ...jest.requireActual('../engine'),
  recordDose: jest.fn().mockResolvedValue(undefined),
  pullServerDoses: jest.fn().mockResolvedValue(undefined),
  snoozeReminder: jest.fn().mockResolvedValue(true),
}));
jest.mock('../reminders', () => ({
  ...jest.requireActual('../reminders'),
  getReminderPermission: jest.fn().mockResolvedValue('granted'),
}));
jest.mock('@/features/profiles/activeProfile');
jest.mock('@/features/profiles/ProfileSwitcher', () => ({ ProfileSwitcher: () => null }));
jest.mock('@/lib/useNetwork');

const mockedMedicines = useMedicines as jest.MockedFunction<typeof useMedicines>;
const mockedProfile = useActiveProfile as jest.MockedFunction<typeof useActiveProfile>;
const mockedNetwork = useNetwork as jest.MockedFunction<typeof useNetwork>;
const mockedRecord = recordDose as jest.MockedFunction<typeof recordDose>;

const result = (overrides: object) =>
  ({ data: undefined, isPending: false, refetch: jest.fn(), ...overrides }) as unknown as ReturnType<
    typeof useMedicines
  >;

const prescription = (source: Prescription['source'] = 'manual', isSample = false): Prescription => ({
  id: 'p1',
  profile_id: 'pr1',
  document_id: source === 'ai' ? 'd1' : null,
  source,
  verification_status: 'unverified',
  is_sample: isSample,
  created_at: '2026-03-01T00:00:00Z',
  items: [entryOf({ frequency: 'once_daily', times: ['00:00'], startDate: '2026-01-01' }).item],
});

describe('MedicinesScreen', () => {
  beforeEach(() => {
    setLocalStoreForTests(new MemoryStore());
    mockedRecord.mockClear();
    mockedNetwork.mockReturnValue({ isOffline: false });
    mockedProfile.mockReturnValue({ profile: { id: 'pr1', name: 'Fictional Owner' } } as unknown as ReturnType<
      typeof useActiveProfile
    >);
  });

  it('shows the loading state', async () => {
    mockedMedicines.mockReturnValue(result({ isPending: true }));
    const { getByLabelText } = await renderWithTheme(<MedicinesScreen />);
    expect(getByLabelText('Loading')).toBeTruthy();
  });

  it('shows the empty state', async () => {
    mockedMedicines.mockReturnValue(result({ data: [] }));
    const { getByText } = await renderWithTheme(<MedicinesScreen />);
    expect(getByText('No medicines yet')).toBeTruthy();
    expect(getByText('No doses are due today')).toBeTruthy();
  });

  it('shows the error state and retries', async () => {
    const refetch = jest.fn();
    mockedMedicines.mockReturnValue(result({ refetch }));
    const { getByText } = await renderWithTheme(<MedicinesScreen />);
    fireEvent.press(getByText('Try again'));
    expect(refetch).toHaveBeenCalled();
  });

  it('shows the offline state without cached data', async () => {
    mockedNetwork.mockReturnValue({ isOffline: true });
    mockedMedicines.mockReturnValue(result({}));
    const { getAllByText } = await renderWithTheme(<MedicinesScreen />);
    expect(getAllByText('You are offline').length).toBeGreaterThan(0);
  });

  it('lists medicines and records a dose as taken', async () => {
    mockedMedicines.mockReturnValue(result({ data: [prescription()] }));
    const { getAllByText, getByText } = await renderWithTheme(<MedicinesScreen />);
    expect(getAllByText('Samplecillin · 500 mg').length).toBeGreaterThan(0);
    await waitFor(() => expect(getByText('Taken')).toBeTruthy());
    fireEvent.press(getByText('Taken'));
    await waitFor(() => expect(mockedRecord).toHaveBeenCalledWith('s1', expect.any(Number), 'taken'));
  });

  it('shows the unverified badge only for AI medicines', async () => {
    mockedMedicines.mockReturnValue(result({ data: [prescription('ai')] }));
    const ai = await renderWithTheme(<MedicinesScreen />);
    expect(ai.getByText('Not pharmacist-checked')).toBeTruthy();
    ai.unmount();
    mockedMedicines.mockReturnValue(result({ data: [prescription('manual')] }));
    const manual = await renderWithTheme(<MedicinesScreen />);
    expect(manual.queryByText('Not pharmacist-checked')).toBeNull();
  });

  it('shows the sample badge only for sample prescriptions', async () => {
    mockedMedicines.mockReturnValue(result({ data: [prescription('ai', true)] }));
    const sample = await renderWithTheme(<MedicinesScreen />);
    expect(await sample.findByText('Sample')).toBeTruthy();
    sample.unmount();
    mockedMedicines.mockReturnValue(result({ data: [prescription('ai', false)] }));
    const real = await renderWithTheme(<MedicinesScreen />);
    expect(real.queryByText('Sample')).toBeNull();
  });
});
