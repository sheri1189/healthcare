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

describe('CaregiversScreen phase 2', () => {
  it('shows an alerts error with retry', async () => {
    setup();
    const refetch = jest.fn();
    asMock(useCaregiverAlerts).mockReturnValue({ data: undefined, isPending: false, isError: true, refetch });
    const { getByText } = await renderWithTheme(<CaregiversScreen />);
    expect(getByText('Family alerts could not be loaded')).toBeTruthy();
    fireEvent.press(getByText('Try again'));
    expect(refetch).toHaveBeenCalled();
  });

  it('invites with the chosen manage scope', async () => {
    const { invite } = setup();
    const { getByText, getByLabelText } = await renderWithTheme(<CaregiversScreen />);
    await fireEvent.press(getByLabelText('View and help manage'));
    await fireEvent.press(getByText('Invite a caregiver'));
    await waitFor(() => expect(invite).toHaveBeenCalledWith({ days: null, scope: 'manage' }));
  });

  it('saves the caregiver alert delay', async () => {
    const { saveDelay } = setup();
    const { getByText, getByLabelText } = await renderWithTheme(<CaregiversScreen />);
    await fireEvent.changeText(getByLabelText('Minutes'), '120');
    await fireEvent.press(getByText('Save delay'));
    await waitFor(() => expect(saveDelay).toHaveBeenCalledWith(120));
  });

});
