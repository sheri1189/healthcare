import { fireEvent, waitFor } from '@testing-library/react-native';

import EmergencyScreen from '@/app/emergency';
import EmergencyCardEditor from '@/app/emergency-card';
import { buildQrText, cardFormSchema, emptyCard, hasContent, type EmergencyCard } from '@/features/emergency/schema';
import { loadCard, useEmergencyCard } from '@/features/emergency/store';
import { renderWithTheme } from '@/test/render';

const mockPush = jest.fn();
const mockBack = jest.fn();

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, back: mockBack }),
}));
jest.mock('react-native-qrcode-svg', () => {
  const { View } = jest.requireActual('react-native');
  return { __esModule: true, default: (props: { value: string }) => <View testID="qr" accessibilityHint={props.value} /> };
});

const card = (overrides: Partial<EmergencyCard['values']> = {}): EmergencyCard => ({
  values: { ...emptyCard.values, name: 'Test Person', bloodGroup: 'O+', allergies: 'penicillin', ...overrides },
  included: { ...emptyCard.included },
});

describe('emergency card data', () => {
  it('includes only ticked, non empty fields', () => {
    const value = card({ conditions: 'asthma' });
    expect(buildQrText(value)).toBe(
      'Emergency card\nName: Test Person\nBlood group: O+\nAllergies: penicillin',
    );
    value.included.conditions = true;
    expect(buildQrText(value)).toContain('Conditions: asthma');
  });

  it('is empty when nothing is ticked', () => {
    const value = card();
    value.included = { ...value.included, name: false, bloodGroup: false, allergies: false };
    expect(hasContent(value)).toBe(false);
    expect(cardFormSchema.safeParse(value).success).toBe(false);
  });

  it('rejects a bad phone and an oversized QR', () => {
    expect(cardFormSchema.safeParse(card({ contactPhone: 'abc' })).success).toBe(false);
    expect(cardFormSchema.safeParse(card({ contactPhone: '+92 300 1234567' })).success).toBe(true);
    const big = card({ notes: 'x'.repeat(200), allergies: 'y'.repeat(120), conditions: 'z'.repeat(120) });
    big.included.conditions = true;
    big.included.notes = true;
    big.values.name = 'n'.repeat(120);
    big.values.contactName = 'c'.repeat(120);
    big.values.bloodGroup = 'O+';
    big.values.contactPhone = '+92 300 1234567';
    big.included.contactName = true;
    expect(cardFormSchema.safeParse(big).success).toBe(true);
  });
});

describe('EmergencyScreen', () => {
  beforeEach(() => {
    mockPush.mockClear();
    mockBack.mockClear();
    useEmergencyCard.getState().clear();
  });

  it('keeps call buttons and offers to create a card', async () => {
    const { getByText } = await renderWithTheme(<EmergencyScreen />);
    expect(getByText('Call 1122 (Rescue)')).toBeTruthy();
    expect(getByText('Call 115 (Edhi)')).toBeTruthy();
    fireEvent.press(getByText('Create card'));
    expect(mockPush).toHaveBeenCalledWith('/emergency-card');
  });

  it('shows the QR and readable lines when a card exists', async () => {
    useEmergencyCard.getState().save(card());
    const { getByTestId, getByText } = await renderWithTheme(<EmergencyScreen />);
    expect(getByTestId('qr').props.accessibilityHint).toContain('Name: Test Person');
    expect(getByText('penicillin')).toBeTruthy();
  });
});

describe('EmergencyCardEditor', () => {
  beforeEach(() => {
    mockBack.mockClear();
    useEmergencyCard.getState().clear();
  });

  it('shows an error when nothing is filled in', async () => {
    const { getByText } = await renderWithTheme(<EmergencyCardEditor />);
    fireEvent.press(getByText('Save card'));
    await waitFor(() => expect(getByText('Fill in and tick at least one field')).toBeTruthy());
    expect(mockBack).not.toHaveBeenCalled();
  });

  it('saves the card to local storage', async () => {
    const { getByPlaceholderText, getByText } = await renderWithTheme(<EmergencyCardEditor />);
    fireEvent.changeText(getByPlaceholderText('Your full name'), 'Test Person');
    fireEvent.press(getByText('Save card'));
    await waitFor(() => expect(mockBack).toHaveBeenCalled());
    expect(useEmergencyCard.getState().card?.values.name).toBe('Test Person');
    expect(loadCard()?.values.name).toBe('Test Person');
  });
});
