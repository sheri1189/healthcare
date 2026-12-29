import { Text } from 'react-native';

import { renderWithTheme } from '@/test/render';

import { ErrorBoundary } from '../ErrorBoundary';

function Boom(): never {
  throw new Error('boom');
}

describe('ErrorBoundary', () => {
  it('renders children when nothing fails', async () => {
    const { getByText } = await renderWithTheme(
      <ErrorBoundary>
        <Text>ok</Text>
      </ErrorBoundary>,
    );
    expect(getByText('ok')).toBeTruthy();
  });

  it('shows a localized fallback instead of crashing', async () => {
    const spy = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    const { getByRole } = await renderWithTheme(
      <ErrorBoundary>
        <Boom />
      </ErrorBoundary>,
    );
    expect(getByRole('button')).toBeTruthy();
    spy.mockRestore();
  });
});
