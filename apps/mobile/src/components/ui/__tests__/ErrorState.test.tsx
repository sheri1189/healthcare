import { fireEvent } from '@testing-library/react-native';

import { renderWithTheme } from '@/test/render';

import { ErrorState } from '../ErrorState';

describe('ErrorState', () => {
  it('renders title and message', async () => {
    const { getByText } = await renderWithTheme(
      <ErrorState title="Failed" message="Something broke" />,
    );
    expect(getByText('Failed')).toBeTruthy();
    expect(getByText('Something broke')).toBeTruthy();
  });

  it('calls onRetry from the retry button', async () => {
    const onRetry = jest.fn();
    const { getByRole } = await renderWithTheme(<ErrorState title="Failed" onRetry={onRetry} />);
    await fireEvent.press(getByRole('button', { name: 'Try again' }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('hides the retry button without a handler', async () => {
    const { queryByRole } = await renderWithTheme(<ErrorState title="Failed" />);
    expect(queryByRole('button')).toBeNull();
  });
});
