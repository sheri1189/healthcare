import { fireEvent } from '@testing-library/react-native';

import { useNetwork } from '@/lib/useNetwork';
import { renderWithTheme } from '@/test/render';

import { HealthCard } from '../HealthCard';
import { useHealth } from '../useHealth';

jest.mock('../useHealth');
jest.mock('@/lib/useNetwork');
jest.mock('@/lib/api', () => ({
  isApiConfigured: jest.fn(() => true),
}));

const mockedUseHealth = useHealth as jest.MockedFunction<typeof useHealth>;
const mockedUseNetwork = useNetwork as jest.MockedFunction<typeof useNetwork>;
const { isApiConfigured } = jest.requireMock('@/lib/api') as { isApiConfigured: jest.Mock };

type HealthResult = ReturnType<typeof useHealth>;

const result = (overrides: Partial<HealthResult>): HealthResult =>
  ({
    data: undefined,
    isPending: false,
    isError: false,
    isFetching: false,
    refetch: jest.fn(),
    ...overrides,
  }) as unknown as HealthResult;

describe('HealthCard', () => {
  beforeEach(() => {
    isApiConfigured.mockReturnValue(true);
    mockedUseNetwork.mockReturnValue({ isOffline: false });
  });

  it('shows the empty state when the API address is missing', async () => {
    isApiConfigured.mockReturnValue(false);
    mockedUseHealth.mockReturnValue(result({}));
    const { getByText } = await renderWithTheme(<HealthCard />);
    expect(getByText('Server address missing')).toBeTruthy();
  });

  it('shows the loading state', async () => {
    mockedUseHealth.mockReturnValue(result({ isPending: true }));
    const { getByLabelText } = await renderWithTheme(<HealthCard />);
    expect(getByLabelText('Loading')).toBeTruthy();
  });

  it('shows the error state and retries', async () => {
    const refetch = jest.fn();
    mockedUseHealth.mockReturnValue(result({ isError: true, refetch }));
    const { getByText, getByRole } = await renderWithTheme(<HealthCard />);
    expect(getByText('Cannot reach the server')).toBeTruthy();
    await fireEvent.press(getByRole('button', { name: 'Try again' }));
    expect(refetch).toHaveBeenCalledTimes(1);
  });

  it('shows the offline state when there is no data', async () => {
    mockedUseNetwork.mockReturnValue({ isOffline: true });
    mockedUseHealth.mockReturnValue(result({ isPending: true }));
    const { getByText } = await renderWithTheme(<HealthCard />);
    expect(getByText('No internet connection')).toBeTruthy();
  });

  it('shows server status when data is available', async () => {
    mockedUseHealth.mockReturnValue(
      result({
        data: {
          status: 'ok',
          app: 'Shifora',
          version: '0.1.0',
          database: 'ok',
          supabase: 'not_configured',
        },
      }),
    );
    const { getByText } = await renderWithTheme(<HealthCard />);
    expect(getByText('Connected')).toBeTruthy();
    expect(getByText('Working')).toBeTruthy();
    expect(getByText('Not set up')).toBeTruthy();
  });
});
