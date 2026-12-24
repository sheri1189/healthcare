import type { TextInputProps } from 'react-native';

export type InputPresetName = 'email' | 'password' | 'newPassword' | 'code' | 'name' | 'number';

export const inputPresets: Record<InputPresetName, TextInputProps> = {
  email: {
    keyboardType: 'email-address',
    autoCapitalize: 'none',
    autoCorrect: false,
    autoComplete: 'email',
    textContentType: 'emailAddress',
    returnKeyType: 'next',
  },
  password: {
    secureTextEntry: true,
    autoCapitalize: 'none',
    autoCorrect: false,
    autoComplete: 'current-password',
    textContentType: 'password',
    returnKeyType: 'done',
  },
  newPassword: {
    secureTextEntry: true,
    autoCapitalize: 'none',
    autoCorrect: false,
    autoComplete: 'new-password',
    textContentType: 'newPassword',
    returnKeyType: 'next',
  },
  code: {
    keyboardType: 'number-pad',
    autoCapitalize: 'none',
    autoCorrect: false,
    autoComplete: 'one-time-code',
    textContentType: 'oneTimeCode',
    returnKeyType: 'done',
  },
  name: {
    autoCapitalize: 'words',
    autoCorrect: false,
    autoComplete: 'name',
    textContentType: 'name',
    returnKeyType: 'next',
  },
  number: {
    keyboardType: 'decimal-pad',
    autoCorrect: false,
    returnKeyType: 'done',
  },
};
