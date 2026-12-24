import { Text as NativeText } from 'react-native';

import { renderWithTheme } from '@/test/render';

import { Screen } from '../Screen';

describe('Screen', () => {
  it('shows a language button on every screen by default', async () => {
    const { getByLabelText } = await renderWithTheme(
      <Screen>
        <NativeText>content</NativeText>
      </Screen>,
    );
    expect(getByLabelText('Change language')).toBeTruthy();
  });

  it('can hide the language button', async () => {
    const { queryByLabelText } = await renderWithTheme(
      <Screen languageButton={false}>
        <NativeText>content</NativeText>
      </Screen>,
    );
    expect(queryByLabelText('Change language')).toBeNull();
  });
});
