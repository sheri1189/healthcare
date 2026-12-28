import { applyFollowupReminders, getReminderPermission } from '@/features/medicines/reminders';
import { useReminderStatus } from '@/features/medicines/reminderStatus';
import { apiRequest } from '@/lib/api';

import { syncFollowupReminders } from '../api';

jest.mock('@/lib/api', () => ({
  apiRequest: jest.fn(),
  isApiConfigured: () => true,
}));
jest.mock('@/features/medicines/reminders', () => ({
  applyFollowupReminders: jest.fn(),
  getReminderPermission: jest.fn(),
}));

const mockedRequest = apiRequest as jest.MockedFunction<typeof apiRequest>;
const mockedApply = applyFollowupReminders as jest.MockedFunction<typeof applyFollowupReminders>;
const mockedPermission = getReminderPermission as jest.MockedFunction<typeof getReminderPermission>;

const followup = (id: string, profileId: string) => ({
  id,
  profile_id: profileId,
  prescription_id: 'r1',
  day_number: 3,
  due_on: '2099-01-10',
  due: false,
  answer: null,
  answered_at: null,
  medicine_names: ['Examplefen'],
  contact_doctor: false,
});

beforeEach(() => {
  jest.clearAllMocks();
  useReminderStatus.setState({ dose: null, followup: null });
  mockedPermission.mockResolvedValue('granted');
  mockedApply.mockResolvedValue(true);
});

describe('syncFollowupReminders', () => {
  it('plans reminders for every profile together so none are cancelled', async () => {
    mockedRequest
      .mockResolvedValueOnce([followup('f1', 'p1')])
      .mockResolvedValueOnce([followup('f2', 'p2')]);
    await expect(syncFollowupReminders(['p1', 'p2'])).resolves.toBe(true);
    expect(mockedRequest).toHaveBeenCalledTimes(2);
    const planned = mockedApply.mock.calls[0][0];
    expect(planned.map((item) => item.id)).toEqual(['followup:f1', 'followup:f2']);
  });

  it('surfaces denied permission instead of silently doing nothing', async () => {
    mockedPermission.mockResolvedValue('denied');
    await expect(syncFollowupReminders(['p1'])).resolves.toBe(false);
    expect(mockedApply).not.toHaveBeenCalled();
    expect(useReminderStatus.getState().followup).toBe('denied');
  });

  it('surfaces a fetch failure and does not touch existing reminders', async () => {
    mockedRequest.mockRejectedValue(new Error('offline'));
    await expect(syncFollowupReminders(['p1', 'p2'])).resolves.toBe(false);
    expect(mockedApply).not.toHaveBeenCalled();
    expect(useReminderStatus.getState().followup).toBe('failed');
  });
});
