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
  });

  it('does not confirm until the frequency is chosen and the paper check is ticked', async () => {
    const { findByText, getByText, onConfirm } = await setup();
    fireEvent.press(await findByText('Confirm this medicine'));
    await waitFor(() => expect(getByText('Choose how often, as written on the paper')).toBeTruthy());
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('shows the confirmed state with an edit action', async () => {
    const { findByText } = await setup({ confirmed: true });
    expect(await findByText('Confirmed')).toBeTruthy();
    expect(await findByText('Change details')).toBeTruthy();
  });
});
