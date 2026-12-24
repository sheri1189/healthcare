import { fireEvent } from '@testing-library/react-native';
import { Text as NativeText } from 'react-native';

import { renderWithTheme } from '@/test/render';

import { AuthScaffold } from '../AuthScaffold';

describe('AuthScaffold', () => {
  it('shows brand, title, subtitle, children and language button', async () => {
    const { getByText, getByLabelText } = await renderWithTheme(
      <AuthScaffold title="Welcome back" subtitle="Sign in">
        <NativeText>form</NativeText>
      </AuthScaffold>,
    );
    expect(getByText('Shifora')).toBeTruthy();
    expect(getByText('Welcome back')).toBeTruthy();
    expect(getByText('Sign in')).toBeTruthy();
    expect(getByText('form')).toBeTruthy();
    expect(getByLabelText('Change language')).toBeTruthy();
  });

  it('shows a back button only when a handler is given', async () => {
    const onBack = jest.fn();
    const withBack = await renderWithTheme(
      <AuthScaffold title="T" onBack={onBack}>
        <NativeText>x</NativeText>
      </AuthScaffold>,
    );
    await fireEvent.press(withBack.getByLabelText('Go back'));
    expect(onBack).toHaveBeenCalledTimes(1);
    const without = await renderWithTheme(
      <AuthScaffold title="T">
        <NativeText>x</NativeText>
      </AuthScaffold>,
    );
    expect(without.queryByLabelText('Go back')).toBeNull();
  });
});
