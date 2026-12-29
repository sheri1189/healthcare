import { fireEvent, waitFor } from '@testing-library/react-native';
import { Share } from 'react-native';

import { ApiError } from '@/lib/api';
import { renderWithTheme } from '@/test/render';

import { useCreateShareLink, useRevokeShareLink } from '../api';
import { ShareCard } from '../ShareCard';

jest.mock('../api', () => ({
  useCreateShareLink: jest.fn(),
  useRevokeShareLink: jest.fn(),
  downloadProfilePdf: jest.fn(),
}));

const mockedCreate = useCreateShareLink as jest.MockedFunction<typeof useCreateShareLink>;
const mockedRevoke = useRevokeShareLink as jest.MockedFunction<typeof useRevokeShareLink>;

describe('ShareCard', () => {
  it('creates, shares and revokes a link', async () => {
    const create = jest.fn().mockResolvedValue({
      id: 's1',
      token: 'tok123',
      expires_at: '2026-03-02T10:00:00Z',
      scope: 'view',
    });
    const revoke = jest.fn().mockResolvedValue(undefined);
    mockedCreate.mockReturnValue({ mutateAsync: create, isPending: false } as unknown as ReturnType<
      typeof useCreateShareLink
    >);
    mockedRevoke.mockReturnValue({ mutateAsync: revoke, isPending: false } as unknown as ReturnType<
      typeof useRevokeShareLink
    >);
    const shareSpy = jest.spyOn(Share, 'share').mockResolvedValue({ action: 'sharedAction', activityType: undefined });
    const { getByText, findByText, queryByText } = await renderWithTheme(
      <ShareCard profileId="p1" profileName="Fictional Owner" />,
    );
    fireEvent.press(getByText('Create share link'));
    expect(await findByText('tok123')).toBeTruthy();
    expect(getByText(/Expires/)).toBeTruthy();
    fireEvent.press(getByText('Share link'));
    await waitFor(() => expect(shareSpy).toHaveBeenCalled());
    expect(shareSpy.mock.calls[0][0].message).toContain('tok123');
    fireEvent.press(getByText('Revoke link'));
    await waitFor(() => expect(revoke).toHaveBeenCalledWith('s1'));
    await waitFor(() => expect(queryByText('tok123')).toBeNull());
  });

  it('surfaces a consent error', async () => {
    const create = jest.fn().mockRejectedValue(new ApiError(403, 'consent_required', 'no'));
    mockedCreate.mockReturnValue({ mutateAsync: create, isPending: false } as unknown as ReturnType<
      typeof useCreateShareLink
    >);
    mockedRevoke.mockReturnValue({ mutateAsync: jest.fn(), isPending: false } as unknown as ReturnType<
      typeof useRevokeShareLink
    >);
    const { getByText, findByText } = await renderWithTheme(
      <ShareCard profileId="p1" profileName="Fictional Owner" />,
    );
    fireEvent.press(getByText('Create share link'));
    expect(await findByText(/Allow sharing in Privacy/)).toBeTruthy();
  });
});
