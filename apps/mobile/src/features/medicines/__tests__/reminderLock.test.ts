import { withReminderLock } from '../reminders';

describe('withReminderLock', () => {
  it('runs reminder applies one after another, never at the same time', async () => {
    const order: string[] = [];
    let releaseFirst: () => void = () => undefined;
    const first = withReminderLock(async () => {
      order.push('first-start');
      await new Promise<void>((resolve) => {
        releaseFirst = resolve;
      });
      order.push('first-end');
    });
    const second = withReminderLock(async () => {
      order.push('second-start');
    });
    await Promise.resolve();
    await Promise.resolve();
    expect(order).toEqual(['first-start']);
    releaseFirst();
    await Promise.all([first, second]);
    expect(order).toEqual(['first-start', 'first-end', 'second-start']);
  });

  it('keeps working after a failed apply', async () => {
    await expect(
      withReminderLock(async () => {
        throw new Error('boom');
      }),
    ).rejects.toThrow('boom');
    await expect(withReminderLock(async () => 'ok')).resolves.toBe('ok');
  });
});
