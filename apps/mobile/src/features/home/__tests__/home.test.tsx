import { renderWithTheme } from '@/test/render';

import HomeScreen from '@/app/(patient)/home';

const mockPush = jest.fn();

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, back: jest.fn() }),
}));
jest.mock('@/features/profiles/ProfileSwitcher', () => ({
  ProfileSwitcher: () => null,
}));
jest.mock('@/lib/useNetwork', () => ({
  useNetwork: () => ({ isOffline: false }),
}));

describe('HomeScreen', () => {
  it('shows a greeting and the emergency action without server diagnostics', async () => {
    const { getByText, queryByText } = await renderWithTheme(<HomeScreen />);
    expect(getByText('Your care, in one calm place.')).toBeTruthy();
    expect(getByText('Emergency help')).toBeTruthy();
    expect(queryByText('Server connection')).toBeNull();
  });
});
