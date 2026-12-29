import { fireEvent, waitFor } from '@testing-library/react-native';

import RecordsScreen from '@/app/(patient)/records';
import { useConsents, useGrantConsent } from '@/features/consents/api';
import { useActiveProfile } from '@/features/profiles/activeProfile';
import { useNetwork } from '@/lib/useNetwork';
import { renderWithTheme } from '@/test/render';

import { useDocuments, useUploadDocument } from '../api';
import { takePhoto } from '../pick';
import type { AppDocument } from '../schema';

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn(), back: jest.fn() }),
}));
jest.mock('../api');
jest.mock('../pick');
jest.mock('@/features/consents/api');
jest.mock('@/features/profiles/activeProfile');
jest.mock('@/features/profiles/ProfileSwitcher', () => ({ ProfileSwitcher: () => null }));
jest.mock('@/lib/useNetwork');

const mockedDocuments = useDocuments as jest.MockedFunction<typeof useDocuments>;
const mockedUpload = useUploadDocument as jest.MockedFunction<typeof useUploadDocument>;
const mockedConsents = useConsents as jest.MockedFunction<typeof useConsents>;
const mockedGrant = useGrantConsent as jest.MockedFunction<typeof useGrantConsent>;
const mockedProfile = useActiveProfile as jest.MockedFunction<typeof useActiveProfile>;
const mockedNetwork = useNetwork as jest.MockedFunction<typeof useNetwork>;
const mockedTake = takePhoto as jest.MockedFunction<typeof takePhoto>;

const documentsResult = (overrides: object) =>
  ({ data: undefined, isPending: false, refetch: jest.fn(), ...overrides }) as unknown as ReturnType<
    typeof useDocuments
  >;

const stored: AppDocument = {
  id: 'd1',
  profile_id: 'p1',
  type: 'prescription',
  mime: 'image/png',
  size: 10,
  taken_on: null,
  is_sample: false,
  created_at: '2026-03-01T10:00:00Z',
};

const picked = {
  status: 'picked' as const,
  file: { uri: 'file:///a.jpg', name: 'scan.jpg', mimeType: 'image/jpeg', size: 1000 },
};

describe('RecordsScreen', () => {
  const upload = jest.fn().mockResolvedValue(stored);
  const grant = jest.fn().mockResolvedValue(undefined);

  beforeEach(() => {
    upload.mockClear();
    grant.mockClear();
    mockedNetwork.mockReturnValue({ isOffline: false });
    mockedProfile.mockReturnValue({ profile: { id: 'p1', name: 'Fictional Owner' } } as unknown as ReturnType<
      typeof useActiveProfile
    >);
    mockedUpload.mockReturnValue({ mutateAsync: upload, isPending: false } as unknown as ReturnType<
      typeof useUploadDocument
    >);
    mockedGrant.mockReturnValue({ mutateAsync: grant } as unknown as ReturnType<typeof useGrantConsent>);
    mockedTake.mockResolvedValue(picked);
  });

  it('shows the loading state', async () => {
    mockedDocuments.mockReturnValue(documentsResult({ isPending: true }));
    mockedConsents.mockReturnValue({ data: [] } as unknown as ReturnType<typeof useConsents>);
    const { getByLabelText } = await renderWithTheme(<RecordsScreen />);
    expect(getByLabelText('Loading')).toBeTruthy();
  });

  it('shows the empty state', async () => {
    mockedDocuments.mockReturnValue(documentsResult({ data: [] }));
    mockedConsents.mockReturnValue({ data: [] } as unknown as ReturnType<typeof useConsents>);
    const { getByText } = await renderWithTheme(<RecordsScreen />);
    expect(getByText('No documents yet')).toBeTruthy();
  });

  it('lists documents', async () => {
    mockedDocuments.mockReturnValue(documentsResult({ data: [stored] }));
    mockedConsents.mockReturnValue({ data: [] } as unknown as ReturnType<typeof useConsents>);
    const { getAllByText } = await renderWithTheme(<RecordsScreen />);
    expect(getAllByText('Prescription').length).toBeGreaterThan(0);
  });

  it('asks for consent before the first upload', async () => {
    mockedDocuments.mockReturnValue(documentsResult({ data: [] }));
    mockedConsents.mockReturnValue({ data: [] } as unknown as ReturnType<typeof useConsents>);
    const { getByText } = await renderWithTheme(<RecordsScreen />);
    fireEvent.press(getByText('Take photo'));
    await waitFor(() => expect(getByText('Allow document uploads?')).toBeTruthy());
    expect(upload).not.toHaveBeenCalled();
    fireEvent.press(getByText('Allow and upload'));
    await waitFor(() => expect(grant).toHaveBeenCalledWith('upload_documents'));
    await waitFor(() => expect(upload).toHaveBeenCalled());
  });

  it('uploads directly when consent exists', async () => {
    mockedDocuments.mockReturnValue(documentsResult({ data: [] }));
    mockedConsents.mockReturnValue({
      data: [{ type: 'upload_documents', profile_id: null }],
    } as unknown as ReturnType<typeof useConsents>);
    const { getByText } = await renderWithTheme(<RecordsScreen />);
    fireEvent.press(getByText('Take photo'));
    await waitFor(() => expect(upload).toHaveBeenCalled());
    expect(grant).not.toHaveBeenCalled();
  });

  it('shows the offline state', async () => {
    mockedNetwork.mockReturnValue({ isOffline: true });
    mockedDocuments.mockReturnValue(documentsResult({}));
    mockedConsents.mockReturnValue({ data: undefined } as unknown as ReturnType<typeof useConsents>);
    const { getAllByText } = await renderWithTheme(<RecordsScreen />);
    expect(getAllByText('You are offline').length).toBeGreaterThan(0);
  });

  it('searches documents and shows a search empty state', async () => {
    mockedDocuments.mockReturnValue(documentsResult({ data: [] }));
    mockedConsents.mockReturnValue({ data: [] } as unknown as ReturnType<typeof useConsents>);
    const { getByLabelText, getByText } = await renderWithTheme(<RecordsScreen />);
    fireEvent.changeText(getByLabelText('Search documents'), 'lab');
    await waitFor(() => expect(mockedDocuments).toHaveBeenCalledWith('p1', 'lab'));
    expect(getByText('No matching documents')).toBeTruthy();
  });
});
