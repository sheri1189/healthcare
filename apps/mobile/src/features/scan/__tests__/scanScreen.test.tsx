import { fireEvent, waitFor } from '@testing-library/react-native';

import ScanScreen from '@/app/(patient)/scan';
import { useConsents, useGrantConsent } from '@/features/consents/api';
import { useUploadDocument } from '@/features/documents/api';
import { choosePhoto, takePhoto } from '@/features/documents/pick';
import { useActiveProfile } from '@/features/profiles/activeProfile';
import { ApiError } from '@/lib/api';
import { useNetwork } from '@/lib/useNetwork';
import { renderWithTheme } from '@/test/render';

import { useCreateSampleDocument, useExtraction, useRequestExtraction, useSamples } from '../api';

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn(), back: jest.fn(), replace: jest.fn() }),
}));
jest.mock('@/features/consents/api');
jest.mock('@/features/documents/api');
jest.mock('@/features/documents/pick');
jest.mock('@/features/profiles/activeProfile');
jest.mock('@/features/profiles/ProfileSwitcher', () => ({ ProfileSwitcher: () => null }));
jest.mock('@/lib/useNetwork');
jest.mock('../api');

const mockedConsents = useConsents as jest.MockedFunction<typeof useConsents>;
const mockedGrant = useGrantConsent as jest.MockedFunction<typeof useGrantConsent>;
const mockedUpload = useUploadDocument as jest.MockedFunction<typeof useUploadDocument>;
const mockedTake = takePhoto as jest.MockedFunction<typeof takePhoto>;
const mockedChoose = choosePhoto as jest.MockedFunction<typeof choosePhoto>;
const mockedProfile = useActiveProfile as jest.MockedFunction<typeof useActiveProfile>;
const mockedNetwork = useNetwork as jest.MockedFunction<typeof useNetwork>;
const mockedSamples = useSamples as jest.MockedFunction<typeof useSamples>;
const mockedFromSample = useCreateSampleDocument as jest.MockedFunction<
  typeof useCreateSampleDocument
>;
const mockedExtraction = useExtraction as jest.MockedFunction<typeof useExtraction>;
const mockedRequest = useRequestExtraction as jest.MockedFunction<typeof useRequestExtraction>;

const picked = {
  status: 'picked' as const,
  file: { uri: 'file:///a.jpg', name: 'scan.jpg', mimeType: 'image/jpeg', size: 1000 },
};

describe('ScanScreen blurry photo', () => {
  it('shows a clear message and a retake button when the photo is rejected as blurry', async () => {
    const upload = jest
      .fn()
      .mockRejectedValue(new ApiError(422, 'blurry_image', 'This photo is too blurry to read.'));
    mockedNetwork.mockReturnValue({ isOffline: false });
    mockedProfile.mockReturnValue({
      profile: { id: 'p1', name: 'Fictional Owner' },
    } as unknown as ReturnType<typeof useActiveProfile>);
    mockedConsents.mockReturnValue({
      data: [{ type: 'ai_extraction', profile_id: null }, { type: 'upload_documents', profile_id: null }],
    } as unknown as ReturnType<typeof useConsents>);
    mockedGrant.mockReturnValue({ mutateAsync: jest.fn() } as unknown as ReturnType<
      typeof useGrantConsent
    >);
    mockedUpload.mockReturnValue({ mutateAsync: upload, isPending: false } as unknown as ReturnType<
      typeof useUploadDocument
    >);
    mockedSamples.mockReturnValue({
      data: [],
      isPending: false,
      isError: false,
    } as unknown as ReturnType<typeof useSamples>);
    mockedFromSample.mockReturnValue({
      mutateAsync: jest.fn(),
      isPending: false,
    } as unknown as ReturnType<typeof useCreateSampleDocument>);
    mockedExtraction.mockReturnValue({
      data: undefined,
      isError: false,
    } as unknown as ReturnType<typeof useExtraction>);
    mockedRequest.mockReturnValue({
      mutateAsync: jest.fn(),
      isPending: false,
    } as unknown as ReturnType<typeof useRequestExtraction>);
    mockedTake.mockResolvedValue(picked);

    const { findByText, getByText } = await renderWithTheme(<ScanScreen />);
    await fireEvent.press(await findByText('Take photo'));
    expect(
      await findByText(
        'This photo is too blurry to read. It was not saved. Please take the photo again in good light.',
      ),
    ).toBeTruthy();
    const retake = await findByText('Take the photo again');
    expect(mockedTake).toHaveBeenCalledTimes(1);
    await fireEvent.press(retake);
    await waitFor(() => expect(mockedTake).toHaveBeenCalledTimes(2));
    expect(getByText('Add medicines by hand')).toBeTruthy();
  });
});

describe('ScanScreen consent and states', () => {
  const setup = (consentsData: unknown, extra: Record<string, unknown> = {}) => {
    jest.clearAllMocks();
    mockedNetwork.mockReturnValue({ isOffline: false });
    mockedProfile.mockReturnValue({
      profile: { id: 'p1', name: 'Fictional Owner' },
      isPending: false,
    } as unknown as ReturnType<typeof useActiveProfile>);
    mockedConsents.mockReturnValue({
      data: consentsData,
      isPending: false,
      isError: false,
      refetch: jest.fn(),
      ...extra,
    } as unknown as ReturnType<typeof useConsents>);
    mockedGrant.mockReturnValue({ mutateAsync: jest.fn().mockResolvedValue({}) } as unknown as ReturnType<typeof useGrantConsent>);
    mockedUpload.mockReturnValue({
      mutateAsync: jest.fn().mockResolvedValue({ id: 'd1' }),
      isPending: false,
    } as unknown as ReturnType<typeof useUploadDocument>);
    mockedSamples.mockReturnValue({
      data: [],
      isPending: false,
      isError: false,
      refetch: jest.fn(),
    } as unknown as ReturnType<typeof useSamples>);
    mockedFromSample.mockReturnValue({
      mutateAsync: jest.fn(),
      isPending: false,
    } as unknown as ReturnType<typeof useCreateSampleDocument>);
    mockedExtraction.mockReturnValue({
      data: undefined,
      isError: false,
      refetch: jest.fn(),
    } as unknown as ReturnType<typeof useExtraction>);
    mockedRequest.mockReturnValue({
      mutateAsync: jest.fn().mockResolvedValue({}),
      isPending: false,
    } as unknown as ReturnType<typeof useRequestExtraction>);
    mockedTake.mockResolvedValue(picked);
    mockedChoose.mockResolvedValue(picked);
  };

  it('asks for upload consent too and grants both before uploading', async () => {
    setup([{ type: 'ai_extraction', profile_id: null }]);
    const grant = jest.fn().mockResolvedValue({});
    mockedGrant.mockReturnValue({ mutateAsync: grant } as unknown as ReturnType<typeof useGrantConsent>);
    const upload = jest.fn().mockResolvedValue({ id: 'd1' });
    mockedUpload.mockReturnValue({ mutateAsync: upload, isPending: false } as unknown as ReturnType<typeof useUploadDocument>);
    const { findByText } = await renderWithTheme(<ScanScreen />);
    await fireEvent.press(await findByText('Take photo'));
    expect(await findByText('Upload and read this document')).toBeTruthy();
    expect(upload).not.toHaveBeenCalled();
    await fireEvent.press(await findByText('Allow and continue'));
    await waitFor(() => expect(grant).toHaveBeenCalledWith('upload_documents'));
    await waitFor(() => expect(upload).toHaveBeenCalled());
  });

  it('disables starting while consents are loading', async () => {
    setup(undefined, { isPending: true });
    const { findByText } = await renderWithTheme(<ScanScreen />);
    const button = await findByText('Take photo');
    await fireEvent.press(button);
    expect(mockedTake).not.toHaveBeenCalled();
  });

  it('shows samples error with retry and empty state', async () => {
    setup(
      [
        { type: 'ai_extraction', profile_id: null },
        { type: 'upload_documents', profile_id: null },
      ],
    );
    const refetch = jest.fn();
    mockedSamples.mockReturnValue({
      data: undefined,
      isPending: false,
      isError: true,
      refetch,
    } as unknown as ReturnType<typeof useSamples>);
    const first = await renderWithTheme(<ScanScreen />);
    expect(await first.findByText('Samples could not be loaded.')).toBeTruthy();
    await fireEvent.press(await first.findByText('Try again'));
    expect(refetch).toHaveBeenCalled();
    mockedSamples.mockReturnValue({
      data: [],
      isPending: false,
      isError: false,
      refetch,
    } as unknown as ReturnType<typeof useSamples>);
    const second = await renderWithTheme(<ScanScreen />);
    expect(await second.findByText('No samples right now')).toBeTruthy();
  });

  it('reopens the gallery after a blurry gallery photo', async () => {
    setup([
      { type: 'ai_extraction', profile_id: null },
      { type: 'upload_documents', profile_id: null },
    ]);
    const upload = jest
      .fn()
      .mockRejectedValue(new ApiError(422, 'blurry_image', 'blurry'));
    mockedUpload.mockReturnValue({ mutateAsync: upload, isPending: false } as unknown as ReturnType<typeof useUploadDocument>);
    const { findByText, getByText } = await renderWithTheme(<ScanScreen />);
    await findByText('Take photo');
    await fireEvent.press(getByText('Choose photo'));
    const again = await findByText('Choose another photo');
    await fireEvent.press(again);
    await waitFor(() => expect(mockedChoose).toHaveBeenCalledTimes(2));
    expect(mockedTake).not.toHaveBeenCalled();
  });
});
