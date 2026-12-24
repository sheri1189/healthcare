import { fireEvent, waitFor } from '@testing-library/react-native';
import { Share } from 'react-native';

import AccountScreen from '@/app/(patient)/account';
import { renderWithTheme } from '@/test/render';

const mockReplace = jest.fn();
const mockExport = jest.fn();
const mockDelete = jest.fn();
const mockSignOut = jest.fn();
const mockOffline = jest.fn();

jest.mock('expo-router', () => ({
  useRouter: () => ({ replace: mockReplace, back: jest.fn(), push: jest.fn() }),
}));
jest.mock('@/lib/useNetwork', () => ({ useNetwork: () => ({ isOffline: mockOffline() }) }));
jest.mock('@/features/account/api', () => ({
  useExportData: () => ({ mutateAsync: mockExport, isPending: false }),
  useDeleteAccount: () => ({ mutateAsync: mockDelete, isPending: false }),
}));
jest.mock('@/stores/session', () => ({
  useSession: (select: (state: { signOut: () => Promise<void> }) => unknown) =>
    select({ signOut: mockSignOut }),
}));

describe('AccountScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockOffline.mockReturnValue(false);
  });

  it('shares the exported data', async () => {
    mockExport.mockResolvedValue('{"ok":true}');
    const share = jest.spyOn(Share, 'share').mockResolvedValue({ action: 'sharedAction', activityType: undefined });
    const { getByText } = await renderWithTheme(<AccountScreen />);
    fireEvent.press(getByText('Export my data'));
    await waitFor(() => expect(share).toHaveBeenCalledWith(expect.objectContaining({ message: '{"ok":true}' })));
  });

  it('asks before deleting and signs out afterwards', async () => {
    mockDelete.mockResolvedValue(undefined);
    mockSignOut.mockResolvedValue(undefined);
    const { getByText, findByText } = await renderWithTheme(<AccountScreen />);
    fireEvent.press(getByText('Delete my account'));
    expect(mockDelete).not.toHaveBeenCalled();
    fireEvent.press(await findByText('Delete everything'));
    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith('/'));
    expect(mockDelete).toHaveBeenCalledTimes(1);
    expect(mockSignOut).toHaveBeenCalledTimes(1);
  });

  it('keeps the user signed in when deletion fails', async () => {
    mockDelete.mockRejectedValue(new Error('network'));
    const { getByText, findByText } = await renderWithTheme(<AccountScreen />);
    fireEvent.press(getByText('Delete my account'));
    fireEvent.press(await findByText('Delete everything'));
    await waitFor(() => expect(mockDelete).toHaveBeenCalled());
    expect(mockSignOut).not.toHaveBeenCalled();
    expect(mockReplace).not.toHaveBeenCalled();
  });

  it('disables actions while offline', async () => {
    mockOffline.mockReturnValue(true);
    const { getByText } = await renderWithTheme(<AccountScreen />);
    expect(getByText('Connect to the internet to export or delete your data.')).toBeTruthy();
    fireEvent.press(getByText('Export my data'));
    expect(mockExport).not.toHaveBeenCalled();
  });
});
