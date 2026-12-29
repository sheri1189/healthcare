import { fireEvent } from '@testing-library/react-native';

import FamilyScreen from '@/app/(patient)/family';
import { useNetwork } from '@/lib/useNetwork';
import { renderWithTheme } from '@/test/render';

import { useProfiles } from '../api';
import type { Profile } from '../schema';

const mockPush = jest.fn();

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, back: jest.fn() }),
}));
jest.mock('../api');
jest.mock('@/lib/useNetwork');
jest.mock('@/features/profiles/activeProfile', () => ({
  useActiveProfile: () => ({ profile: null, isPending: false }),
}));

const mockedProfiles = useProfiles as jest.MockedFunction<typeof useProfiles>;
const mockedNetwork = useNetwork as jest.MockedFunction<typeof useNetwork>;

type Result = ReturnType<typeof useProfiles>;
const result = (overrides: Partial<Result>): Result =>
  ({ data: undefined, isPending: false, isError: false, refetch: jest.fn(), ...overrides }) as Result;

const self: Profile = {
  id: 'a',
  name: 'Fictional Owner',
  relation: 'self',
  birth_date: null,
  sex: null,
  blood_group: null,
  allergies: [],
  conditions: [],
  emergency_contacts: [],
};
const parent: Profile = { ...self, id: 'b', name: 'Fictional Parent', relation: 'parent' };

describe('FamilyScreen', () => {
  beforeEach(() => {
    mockPush.mockClear();
    mockedNetwork.mockReturnValue({ isOffline: false });
  });

  it('shows the loading state', async () => {
    mockedProfiles.mockReturnValue(result({ isPending: true }));
    const { getByLabelText } = await renderWithTheme(<FamilyScreen />);
    expect(getByLabelText('Loading')).toBeTruthy();
  });

  it('shows the offline state', async () => {
    mockedNetwork.mockReturnValue({ isOffline: true });
    mockedProfiles.mockReturnValue(result({}));
    const { getAllByText } = await renderWithTheme(<FamilyScreen />);
    expect(getAllByText('You are offline').length).toBeGreaterThan(0);
  });

  it('shows the error state and retries', async () => {
    const refetch = jest.fn();
    mockedProfiles.mockReturnValue(result({ isError: true, refetch }));
    const { getByText } = await renderWithTheme(<FamilyScreen />);
    fireEvent.press(getByText('Try again'));
    expect(refetch).toHaveBeenCalled();
  });

  it('shows the empty hint when only the own profile exists', async () => {
    mockedProfiles.mockReturnValue(result({ data: [self] }));
    const { getByText } = await renderWithTheme(<FamilyScreen />);
    expect(getByText('Fictional Owner')).toBeTruthy();
    expect(getByText('No family members yet')).toBeTruthy();
  });

  it('lists family and opens the editor', async () => {
    mockedProfiles.mockReturnValue(result({ data: [self, parent] }));
    const { getByText, queryByText } = await renderWithTheme(<FamilyScreen />);
    expect(queryByText('No family members yet')).toBeNull();
    fireEvent.press(getByText('Fictional Parent'));
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/profile-form', params: { id: 'b' } });
  });
});
