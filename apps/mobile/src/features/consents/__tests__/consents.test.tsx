import { fireEvent, waitFor } from '@testing-library/react-native';

import ConsentsScreen from '@/app/(patient)/consents';
import { useNetwork } from '@/lib/useNetwork';
import { renderWithTheme } from '@/test/render';

import { useConsents, useGrantConsent, useRevokeConsent } from '../api';
import type { Consent } from '../schema';

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn(), back: jest.fn() }),
}));
jest.mock('../api');
jest.mock('@/lib/useNetwork');
jest.mock('@/components/ui/Toast', () => ({
  ...jest.requireActual('@/components/ui/Toast'),
  useToast: () => ({ show: jest.fn() }),
}));

const mockedConsents = useConsents as jest.MockedFunction<typeof useConsents>;
const mockedGrant = useGrantConsent as jest.MockedFunction<typeof useGrantConsent>;
const mockedRevoke = useRevokeConsent as jest.MockedFunction<typeof useRevokeConsent>;
const mockedNetwork = useNetwork as jest.MockedFunction<typeof useNetwork>;

type Result = ReturnType<typeof useConsents>;
const result = (overrides: Partial<Result>): Result =>
  ({ data: undefined, isPending: false, isError: false, refetch: jest.fn(), ...overrides }) as Result;

const granted: Consent = {
  id: 'c1',
  type: 'terms',
  version: '1',
  profile_id: null,
  granted_at: '2026-01-01T00:00:00Z',
  revoked_at: null,
};

describe('ConsentsScreen', () => {
  const grant = jest.fn().mockResolvedValue(undefined);
  const revoke = jest.fn().mockResolvedValue(undefined);

  beforeEach(() => {
    grant.mockClear();
    revoke.mockClear();
    mockedNetwork.mockReturnValue({ isOffline: false });
    mockedGrant.mockReturnValue({ mutateAsync: grant } as unknown as ReturnType<typeof useGrantConsent>);
    mockedRevoke.mockReturnValue({ mutateAsync: revoke } as unknown as ReturnType<typeof useRevokeConsent>);
  });

  it('shows the loading state', async () => {
    mockedConsents.mockReturnValue(result({ isPending: true }));
    const { getByLabelText } = await renderWithTheme(<ConsentsScreen />);
    expect(getByLabelText('Loading')).toBeTruthy();
  });

  it('shows the error state', async () => {
    mockedConsents.mockReturnValue(result({ isError: true }));
    const { getByText } = await renderWithTheme(<ConsentsScreen />);
    expect(getByText('Could not load consents')).toBeTruthy();
  });

  it('grants a missing consent and withdraws a granted one', async () => {
    mockedConsents.mockReturnValue(result({ data: [granted] }));
    const { getAllByText } = await renderWithTheme(<ConsentsScreen />);
    fireEvent.press(getAllByText('Withdraw')[0]);
    await waitFor(() => expect(revoke).toHaveBeenCalledWith('c1'));
    fireEvent.press(getAllByText('Allow')[0]);
    await waitFor(() => expect(grant).toHaveBeenCalledWith('privacy'));
  });
});
