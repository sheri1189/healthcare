import { fireEvent, waitFor } from '@testing-library/react-native';

import CaregiversScreen from '@/app/(patient)/caregivers';
import { useUpdateCaregiverDelay } from '@/features/account/api';
import { useConsents, useGrantConsent } from '@/features/consents/api';
import { useActiveProfile } from '@/features/profiles/activeProfile';
import { useNetwork } from '@/lib/useNetwork';
import { renderWithTheme } from '@/test/render';

import {
  useAcceptInvite,
  useAccessList,
  useCaregiverAlerts,
  useCreateInvite,
  useMarkAlertsSeen,
  useRevokeAccess,
  useSharedProfiles,
} from '../api';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush, back: jest.fn() }) }));
jest.mock('../api');
jest.mock('@/features/consents/api');
jest.mock('@/features/account/api');
jest.mock('@/lib/useNetwork');
jest.mock('@/features/profiles/activeProfile');
jest.mock('@/features/profiles/ProfileSwitcher', () => ({ ProfileSwitcher: () => null }));
jest.mock('@/components/ui/Toast', () => ({
  ...jest.requireActual('@/components/ui/Toast'),
  useToast: () => ({ show: jest.fn() }),
}));

const asMock = <T extends (...args: never[]) => unknown>(fn: T) => fn as unknown as jest.Mock;

const query = (data: unknown) => ({ data, isPending: false, isError: false, refetch: jest.fn() });
const mutation = (fn: jest.Mock = jest.fn()) => ({ mutateAsync: fn, mutate: jest.fn(), isPending: false });

const consent = (type: string) => ({
  id: type,
  type,
  version: '1',
  profile_id: null,
  granted_at: '2026-01-01T00:00:00Z',
  revoked_at: null,
});

const setup = (overrides: { consents?: unknown[]; alerts?: unknown[]; shared?: unknown[]; access?: unknown[] } = {}) => {
  const invite = jest.fn().mockResolvedValue({
    id: 'i1',
    code: 'ABCDE23456',
    invite_expires_at: '2026-02-12T00:00:00Z',
    expires_at: null,
  });
  const grant = jest.fn().mockResolvedValue(consent('share_record'));
  asMock(useActiveProfile).mockReturnValue({ profile: { id: 'p1', name: 'Me' } });
  asMock(useNetwork).mockReturnValue({ isOffline: false });
  asMock(useConsents).mockReturnValue(query(overrides.consents ?? [consent('share_record'), consent('caregiver_alerts')]));
  asMock(useGrantConsent).mockReturnValue(mutation(grant));
  asMock(useCaregiverAlerts).mockReturnValue(query(overrides.alerts ?? []));
  asMock(useSharedProfiles).mockReturnValue(query(overrides.shared ?? []));
  asMock(useAccessList).mockReturnValue(query(overrides.access ?? []));
  asMock(useCreateInvite).mockReturnValue(mutation(invite));
  asMock(useRevokeAccess).mockReturnValue(mutation());
  asMock(useAcceptInvite).mockReturnValue(mutation());
  asMock(useMarkAlertsSeen).mockReturnValue(mutation());
  const saveDelay = jest.fn().mockResolvedValue({});
  asMock(useUpdateCaregiverDelay).mockReturnValue(mutation(saveDelay));
  return { invite, grant, saveDelay };
};

describe('CaregiversScreen', () => {
  it('shows empty states', async () => {
    setup();
    const { getByText } = await renderWithTheme(<CaregiversScreen />);
    expect(getByText('No family alerts right now.')).toBeTruthy();
    expect(getByText('No one has access')).toBeTruthy();
    expect(getByText('No one has shared a profile with you yet.')).toBeTruthy();
  });

  it('creates an invitation code and shows it', async () => {
    const { invite } = setup();
    const { getByText, findByText } = await renderWithTheme(<CaregiversScreen />);
    fireEvent.press(getByText('Invite a caregiver'));
    await waitFor(() => expect(invite).toHaveBeenCalled());
    expect(await findByText('ABCDE-23456')).toBeTruthy();
  });

  it('asks for consent before the first invitation', async () => {
    const { invite, grant } = setup({ consents: [] });
    const { getByText, findByText } = await renderWithTheme(<CaregiversScreen />);
    fireEvent.press(getByText('Invite a caregiver'));
    expect(invite).not.toHaveBeenCalled();
    fireEvent.press(await findByText('Allow and continue'));
    await waitFor(() => expect(grant).toHaveBeenCalledWith('share_record'));
    await waitFor(() => expect(invite).toHaveBeenCalled());
  });

  it('explains not-synced alerts without calling them missed', async () => {
    setup({
      alerts: [
        {
          id: 'a1',
          profile_id: 'p2',
          profile_name: 'Parent',
          medicine_name: 'Examplefen',
          due_at: '2026-02-10T04:00:00Z',
          kind: 'not_synced',
          resolved: false,
          seen: true,
          created_at: '2026-02-10T05:00:00Z',
        },
      ],
    });
    const { getByText, queryByText } = await renderWithTheme(<CaregiversScreen />);
    expect(getByText(/phone has not synced/)).toBeTruthy();
    expect(getByText('Not synced')).toBeTruthy();
    expect(queryByText('Not recorded')).toBeNull();
  });

  it('hints at the alerts consent when it is missing', async () => {
    setup({ consents: [consent('share_record')] });
    const { getByText } = await renderWithTheme(<CaregiversScreen />);
    fireEvent.press(getByText('Open privacy settings'));
    expect(mockPush).toHaveBeenCalledWith('/consents');
  });
});
