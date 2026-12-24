import { Controller, type Control, type FieldPath, type FieldValues } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { PasswordInput } from '@/components/ui';
import type { InputRef } from '@/components/ui/Input';

type PasswordFieldProps<T extends FieldValues> = {
  control: Control<T>;
  name: FieldPath<T>;
  label: string;
  placeholder?: string;
  isNew?: boolean;
  showStrength?: boolean;
  inputRef?: InputRef;
  onSubmitEditing?: () => void;
  returnKeyType?: 'next' | 'done';
};

export function PasswordField<T extends FieldValues>({
  control,
  name,
  label,
  placeholder,
  isNew = false,
  showStrength = false,
  inputRef,
  onSubmitEditing,
  returnKeyType,
}: PasswordFieldProps<T>) {
  const { t } = useTranslation();

  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <PasswordInput
          label={label}
          placeholder={placeholder}
          isNew={isNew}
          showStrength={showStrength}
          inputRef={inputRef}
          returnKeyType={returnKeyType}
          onSubmitEditing={onSubmitEditing}
          value={String(field.value ?? '')}
          onChangeText={field.onChange}
          onBlur={field.onBlur}
          error={fieldState.error?.message ? t(fieldState.error.message) : undefined}
        />
      )}
    />
  );
}
