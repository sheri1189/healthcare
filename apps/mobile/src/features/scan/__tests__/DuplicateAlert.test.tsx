import { fireEvent } from '@testing-library/react-native';

import { renderWithTheme } from '@/test/render';

import { DuplicateAlert } from '../DuplicateAlert';

const data = {
  alerts: [{ salt: 'paracetamol', names: ['Samplecillin', 'Examplefen'] }],
  unknown_names: ['Mysterymed'],
  data_source: 'sample-list',
  message: 'Ask a pharmacist.',
};

describe('DuplicateAlert', () => {
  it('shows alerts, unknown names honestly and the acknowledgement', async () => {
    const onAcknowledge = jest.fn();
    const { getByText } = await renderWithTheme(
      <DuplicateAlert
        data={data}
        isError={false}
        onRetry={jest.fn()}
        acknowledged={false}
        onAcknowledge={onAcknowledge}
      />,
    );
    expect(getByText('Same ingredient twice: paracetamol')).toBeTruthy();
    expect(getByText(/Mysterymed could not be checked/)).toBeTruthy();
    expect(getByText(/does not mean it is safe/)).toBeTruthy();
    await fireEvent.press(getByText('I will ask a pharmacist about this before taking both'));
    expect(onAcknowledge).toHaveBeenCalledWith(true);
  });

  it('shows an error state with retry', async () => {
    const onRetry = jest.fn();
    const { getByText } = await renderWithTheme(
      <DuplicateAlert
        data={undefined}
        isError
        onRetry={onRetry}
        acknowledged={false}
        onAcknowledge={jest.fn()}
      />,
    );
    expect(getByText('Ingredient check did not run')).toBeTruthy();
    await fireEvent.press(getByText('Try again'));
    expect(onRetry).toHaveBeenCalled();
  });

  it('renders nothing when there is nothing to warn about', async () => {
    const { toJSON } = await renderWithTheme(
      <DuplicateAlert
        data={{ alerts: [], unknown_names: [], data_source: 'sample-list', message: null }}
        isError={false}
        onRetry={jest.fn()}
        acknowledged={false}
        onAcknowledge={jest.fn()}
      />,
    );
    expect(JSON.stringify(toJSON())).not.toContain('Same ingredient');
  });
});
