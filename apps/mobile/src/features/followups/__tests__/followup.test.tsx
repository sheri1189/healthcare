import { fireEvent, waitFor } from '@testing-library/react-native';

import FollowupScreen from '@/app/(patient)/followup';
import { useActiveProfile } from '@/features/profiles/activeProfile';
import { useNetwork } from '@/lib/useNetwork';
import { renderWithTheme } from '@/test/render';

import { useAnswerFollowup, useFollowups } from '../api';
import type { Followup } from '../schema';

jest.mock('expo-router', () => ({ useRouter: () => ({ push: jest.fn(), back: jest.fn() }) }));
jest.mock('../api');
jest.mock('@/lib/useNetwork');
jest.mock('@/features/profiles/activeProfile');
jest.mock('@/features/profiles/ProfileSwitcher', () => ({ ProfileSwitcher: () => null }));
jest.mock('@/components/ui/Toast', () => ({
  ...jest.requireActual('@/components/ui/Toast'),
  useToast: () => ({ show: jest.fn() }),
}));

const mockedFollowups = useFollowups as jest.MockedFunction<typeof useFollowups>;
const mockedAnswer = useAnswerFollowup as jest.MockedFunction<typeof useAnswerFollowup>;
const mockedNetwork = useNetwork as jest.MockedFunction<typeof useNetwork>;
const mockedProfile = useActiveProfile as jest.MockedFunction<typeof useActiveProfile>;

type Result = ReturnType<typeof useFollowups>;
const result = (overrides: Partial<Result>): Result =>
  ({ data: undefined, isPending: false, isError: false, refetch: jest.fn(), ...overrides }) as Result;

const due: Followup = {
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
};

const mutate = jest.fn();

beforeEach(() => {
  mutate.mockReset().mockResolvedValue({ ...due, answer: 'worse', contact_doctor: true });
  mockedAnswer.mockReturnValue({ mutateAsync: mutate, isPending: false } as unknown as ReturnType<typeof useAnswerFollowup>);
  mockedNetwork.mockReturnValue({ isOffline: false } as ReturnType<typeof useNetwork>);
  mockedProfile.mockReturnValue({ profile: { id: 'p1', name: 'Me' } } as unknown as ReturnType<typeof useActiveProfile>);
});

describe('FollowupScreen', () => {
  it('shows the loading state', async () => {
    mockedFollowups.mockReturnValue(result({ isPending: true }));
    const { toJSON } = await renderWithTheme(<FollowupScreen />);
    expect(toJSON()).toBeTruthy();
  });

  it('shows the empty state', async () => {
    mockedFollowups.mockReturnValue(result({ data: [] }));
    const { getByText } = await renderWithTheme(<FollowupScreen />);
    expect(getByText('No check-ins waiting')).toBeTruthy();
  });

  it('shows the error state', async () => {
    mockedFollowups.mockReturnValue(result({ isError: true }));
    const { getByText } = await renderWithTheme(<FollowupScreen />);
    expect(getByText('Could not load check-ins')).toBeTruthy();
  });

  it('sends the answer and prompts to contact the doctor when worse', async () => {
    mockedFollowups.mockReturnValue(result({ data: [due] }));
    const { getByText, findByText } = await renderWithTheme(<FollowupScreen />);
    fireEvent.press(getByText('Worse'));
    await waitFor(() => expect(mutate).toHaveBeenCalledWith({ id: 'f1', answer: 'worse' }));
    expect(await findByText('Please contact your doctor')).toBeTruthy();
  });
});
