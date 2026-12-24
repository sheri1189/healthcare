import { Eye, EyeOff, Lock } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { IconButton } from './IconButton';
import { Input, type InputProps } from './Input';
import { PasswordStrengthMeter } from './PasswordStrengthMeter';

export type PasswordInputProps = Omit<InputProps, 'preset' | 'trailing' | 'leadingIcon'> & {
  isNew?: boolean;
  showStrength?: boolean;
};

export function PasswordInput({
  isNew = false,
  showStrength = false,
  value,
  ...rest
}: PasswordInputProps) {
  const { t } = useTranslation();
  const [visible, setVisible] = useState(false);

  return (
    <>
      <Input
        {...rest}
        value={value}
        preset={isNew ? 'newPassword' : 'password'}
        leadingIcon={Lock}
        secureTextEntry={!visible}
        trailing={
          <IconButton
            icon={visible ? EyeOff : Eye}
            variant="plain"
            label={visible ? t('auth.hidePassword') : t('auth.showPassword')}
            onPress={() => setVisible((current) => !current)}
          />
        }
      />
      {showStrength ? <PasswordStrengthMeter password={String(value ?? '')} /> : null}
    </>
  );
}
