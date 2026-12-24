import { fireEvent } from '@testing-library/react-native';
import { Rocket } from 'lucide-react-native';

import { renderWithTheme } from '@/test/render';

import { Badge } from '../Badge';
import { Button, type ButtonVariant } from '../Button';
import { PasswordInput } from '../PasswordInput';
import { ProgressRing } from '../ProgressRing';

describe('Button variants and sizes', () => {
  it.each(['primary', 'secondary', 'outline', 'ghost', 'danger'] as ButtonVariant[])(
    'renders the %s variant and handles press',
    async (variant) => {
      const onPress = jest.fn();
      const { getByRole } = await renderWithTheme(
        <Button label="Go" variant={variant} icon={Rocket} onPress={onPress} />,
      );
      await fireEvent.press(getByRole('button', { name: 'Go' }));
      expect(onPress).toHaveBeenCalledTimes(1);
    },
  );

  it.each(['sm', 'md', 'lg'] as const)('renders size %s', async (size) => {
    const { getByRole } = await renderWithTheme(<Button label="Go" size={size} onPress={jest.fn()} />);
    expect(getByRole('button', { name: 'Go' })).toBeTruthy();
  });

  it('marks loading buttons as busy', async () => {
    const { getByRole } = await renderWithTheme(<Button label="Go" loading onPress={jest.fn()} />);
    expect(getByRole('button', { name: 'Go' }).props.accessibilityState.busy).toBe(true);
  });
});

describe('Badge', () => {
  it('stays compact', async () => {
    const { getByLabelText } = await renderWithTheme(<Badge label="OK" tone="success" />);
    const style = getByLabelText('OK').props.style as { minHeight?: number }[];
    expect(JSON.stringify(style)).toContain('"minHeight":24');
  });
});

describe('PasswordInput', () => {
  it('toggles visibility with labelled button', async () => {
    const { getByLabelText } = await renderWithTheme(
      <PasswordInput label="Password" value="secret" onChangeText={jest.fn()} />,
    );
    expect(getByLabelText('Password').props.secureTextEntry).toBe(true);
    await fireEvent.press(getByLabelText('Show password'));
    expect(getByLabelText('Password').props.secureTextEntry).toBe(false);
    expect(getByLabelText('Hide password')).toBeTruthy();
  });

  it('shows a strength label for new passwords', async () => {
    const { getByText } = await renderWithTheme(
      <PasswordInput label="Password" isNew showStrength value="Abcdefgh1!" onChangeText={jest.fn()} />,
    );
    expect(getByText('Password strength: Strong')).toBeTruthy();
  });
});

describe('ProgressRing', () => {
  it('reports progress to screen readers', async () => {
    const { getByRole } = await renderWithTheme(
      <ProgressRing progress={0.4} accessibilityLabel="Adherence" />,
    );
    expect(getByRole('progressbar').props.accessibilityValue.now).toBe(40);
  });
});
