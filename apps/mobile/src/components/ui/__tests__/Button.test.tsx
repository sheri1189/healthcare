import { fireEvent } from '@testing-library/react-native';

import { renderWithTheme } from '@/test/render';

import { Button } from '../Button';

describe('Button', () => {
  it('calls onPress when pressed', async () => {
    const onPress = jest.fn();
    const { getByRole } = await renderWithTheme(<Button label="Save" onPress={onPress} />);
    await fireEvent.press(getByRole('button', { name: 'Save' }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('does not call onPress when disabled', async () => {
    const onPress = jest.fn();
    const { getByRole } = await renderWithTheme(<Button label="Save" onPress={onPress} disabled />);
    await fireEvent.press(getByRole('button', { name: 'Save' }));
    expect(onPress).not.toHaveBeenCalled();
  });

  it('does not call onPress while loading', async () => {
    const onPress = jest.fn();
    const { getByRole } = await renderWithTheme(<Button label="Save" onPress={onPress} loading />);
    await fireEvent.press(getByRole('button', { name: 'Save' }));
    expect(onPress).not.toHaveBeenCalled();
  });
});
