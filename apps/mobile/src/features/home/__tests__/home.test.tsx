import { fireEvent } from '@testing-library/react-native';

import HomeScreen from '@/app/(patient)/home';
import { renderWithTheme } from '@/test/render';

const mockPush = jest.fn();
const mockMedicines = jest.fn();
const mockAnalytics = jest.fn();
const mockRecent = jest.fn();
const mockFollowups = jest.fn();
const mockAlerts = jest.fn();

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, back: jest.fn() }),
}));
jest.mock('@/features/profiles/ProfileSwitcher', () => ({ ProfileSwitcher: () => null }));
jest.mock('@/features/profiles/activeProfile', () => ({
  useActiveProfile: () => ({ profile: { id: 'p1', name: 'Test Person', relation: 'self' } }),
}));
jest.mock('@/lib/useNetwork', () => ({ useNetwork: () => ({ isOffline: false }) }));
jest.mock('@/features/medicines/api', () => ({ useMedicines: () => mockMedicines() }));
jest.mock('@/features/medicines/useTodayDoses', () => ({
  useTodayDoses: () => ({ doses: [], act: jest.fn(), nowMs: 0 }),
}));
jest.mock('@/features/vitals/api', () => ({ usePatientAnalytics: () => mockAnalytics() }));
jest.mock('@/features/caregivers/api', () => ({ useCaregiverAlerts: () => mockAlerts() }));
jest.mock('@/features/followups/api', () => ({ useFollowups: () => mockFollowups() }));
jest.mock('@/features/timeline/api', () => ({ useRecentTimeline: () => mockRecent() }));
jest.mock('@/features/clinic/api', () => ({
  useAppointments: () => ({ data: [], isPending: false }),
  useMyTokens: () => ({ data: [], isPending: false }),
}));

const analytics = {
  days: 7,
  from_date: '2026-01-01',
  to_date: '2026-01-07',
  daily: [],
  totals: { taken: 0, skipped: 0, missed: 0, due: 0 },
  adherence_percent: null,
  streak_days: 0,
};

describe('HomeScreen', () => {
  beforeEach(() => {
    mockPush.mockClear();
    mockFollowups.mockReturnValue({ data: [], isPending: false });
    mockAlerts.mockReturnValue({ data: [], isPending: false });
    mockMedicines.mockReturnValue({ data: [], isPending: false, refetch: jest.fn() });
    mockAnalytics.mockReturnValue({ data: analytics, isPending: false });
    mockRecent.mockReturnValue({ data: { items: [], total: 0, page: 1, limit: 5 }, isPending: false });
  });

  it('shows real empty states and quick actions without server diagnostics', async () => {
    const { getByText, getAllByText, queryByText } = await renderWithTheme(<HomeScreen />);
    expect(getByText('No medicines yet')).toBeTruthy();
    expect(getByText('Quick actions')).toBeTruthy();
    expect(getAllByText('Emergency').length).toBeGreaterThan(0);
    expect(queryByText('Server connection')).toBeNull();
    expect(queryByText('Recent activity')).toBeNull();
  });

  it('shows a due check-in and opens it', async () => {
    mockFollowups.mockReturnValue({
      data: [
        {
          id: 'f1',
          profile_id: 'p1',
          prescription_id: 'r1',
          day_number: 3,
          due_on: '2026-02-10',
          due: true,
          answer: null,
          answered_at: null,
          medicine_names: ['Examplefen'],
          contact_doctor: false,
        },
      ],
      isPending: false,
    });
    const { getByText } = await renderWithTheme(<HomeScreen />);
    fireEvent.press(getByText('Check-in'));
    expect(mockPush).toHaveBeenCalledWith('/followup');
  });

  it('shows unseen family alerts and opens them', async () => {
    mockAlerts.mockReturnValue({
      data: [
        {
          id: 'a1',
          profile_id: 'p2',
          profile_name: 'Parent',
          medicine_name: 'Examplefen',
          due_at: '2026-02-10T04:00:00Z',
          kind: 'missed',
          resolved: false,
          seen: false,
          created_at: '2026-02-10T05:00:00Z',
        },
      ],
      isPending: false,
    });
    const { getByText } = await renderWithTheme(<HomeScreen />);
    fireEvent.press(getByText('Family alerts'));
    expect(mockPush).toHaveBeenCalledWith('/caregivers');
  });

  it('opens the emergency screen from quick actions', async () => {
    const { getByLabelText } = await renderWithTheme(<HomeScreen />);
    fireEvent.press(getByLabelText('Emergency'));
    expect(mockPush).toHaveBeenCalledWith('/emergency');
  });

  it('shows a loading skeleton while medicines load', async () => {
    mockMedicines.mockReturnValue({ data: undefined, isPending: true, refetch: jest.fn() });
    const { getByLabelText } = await renderWithTheme(<HomeScreen />);
    expect(getByLabelText('Loading')).toBeTruthy();
  });

  it('shows recent activity when there is some', async () => {
    mockRecent.mockReturnValue({
      data: {
        items: [
          {
            kind: 'vital',
            id: 'v1',
            occurred_at: '2026-01-02T08:00:00Z',
            title: 'weight',
            detail: '70 kg',
            ref_id: null,
          },
        ],
        total: 1,
        page: 1,
        limit: 5,
      },
      isPending: false,
    });
    const { getByText } = await renderWithTheme(<HomeScreen />);
    expect(getByText('Recent activity')).toBeTruthy();
    expect(getByText('Weight')).toBeTruthy();
  });
});
