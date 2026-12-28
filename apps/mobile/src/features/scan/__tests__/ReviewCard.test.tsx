import { fireEvent, waitFor } from '@testing-library/react-native';

import { renderWithTheme } from '@/test/render';

import { ReviewCard } from '../ReviewCard';
import type { ExtractedItem } from '../schema';

const item: ExtractedItem = {
  raw_text: 'Examplefen 200 mg twice a day',
  name: 'Examplefen',
  strength: null,
  frequency: 'twice a day',
  timing: null,
  duration_days: null,
  confidence: 'low',
};

const setup = async (overrides: Partial<React.ComponentProps<typeof ReviewCard>> = {}) => {
  const onConfirm = jest.fn();
  const utils = await renderWithTheme(
    <ReviewCard
      item={item}
      number={1}
      confirmed={false}
      onConfirm={onConfirm}
      onEdit={jest.fn()}
      onRemove={jest.fn()}
      {...overrides}
    />,
  );
  return { onConfirm, ...utils };
};

describe('ReviewCard', () => {
  it('shows what is written on the paper and leaves unread fields empty', async () => {
    const { findByText, findByDisplayValue, queryByDisplayValue } = await setup();
    expect(await findByText('Examplefen 200 mg twice a day')).toBeTruthy();
    expect(await findByDisplayValue('Examplefen')).toBeTruthy();
    expect(queryByDisplayValue('200 mg')).toBeNull();
    expect(await findByText('Some details could not be read. Fill them in from the paper.')).toBeTruthy();
    expect(await findByText('Not pharmacist-checked')).toBeTruthy();
  });

  it('does not confirm until every field is confirmed against the paper', async () => {
    const { findByText, getByText, onConfirm } = await setup();
    fireEvent.press(await findByText('Confirm this medicine'));
    await waitFor(() =>
      expect(getByText('Confirm every field against the paper first')).toBeTruthy(),
    );
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('confirms only after each field is ticked, and sends the confirmed fields', async () => {
    const { findByText, findByLabelText, getByRole, onConfirm } = await setup();
    await fireEvent.press(await findByLabelText('How often: Choose'));
    await fireEvent.press(await findByText('Twice a day'));
    for (const label of [
      'Medicine name: Examplefen',
      'Strength: empty',
      'How often: Twice a day',
      'With food: empty',
      'Number of days: empty',
      'Reminder times: 08:00, 20:00',
    ]) {
      await fireEvent.press(getByRole('checkbox', { name: label }));
    }
    fireEvent.press(await findByText('Confirm this medicine'));
    await waitFor(() => expect(onConfirm).toHaveBeenCalledTimes(1));
    expect(onConfirm.mock.calls[0][0]).toMatchObject({
      name: 'Examplefen',
      frequency: 'twice_daily',
      confirmed_fields: ['name', 'strength', 'frequency', 'timing', 'duration_days', 'times'],
    });
  });

  it('unconfirms a field when its value is edited after ticking', async () => {
    const { findByDisplayValue, findByLabelText, getByLabelText } = await setup();
    await fireEvent.press(await findByLabelText('Medicine name: Examplefen'));
    await waitFor(() =>
      expect(getByLabelText('Medicine name: Examplefen').props.accessibilityState.checked).toBe(
        true,
      ),
    );
    fireEvent.changeText(await findByDisplayValue('Examplefen'), 'Examplefen forte');
    await waitFor(() =>
      expect(
        getByLabelText('Medicine name: Examplefen forte').props.accessibilityState.checked,
      ).toBe(false),
    );
  });

  it('shows the confirmed state with an edit action', async () => {
    const { findByText } = await setup({ confirmed: true });
    expect(await findByText('Confirmed')).toBeTruthy();
    expect(await findByText('Change details')).toBeTruthy();
  });
});
