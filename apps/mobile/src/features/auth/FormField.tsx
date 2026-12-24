import type { LucideIcon } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Controller, type Control, type FieldPath, type FieldValues } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import type { TextInputProps } from 'react-native';

import { Input } from '@/components/ui';
import type { InputRef } from '@/components/ui/Input';
import type { InputPresetName } from '@/theme/inputPresets';

type FormFieldProps<T extends FieldValues> = Omit<
  TextInputProps,
  'value' | 'onChangeText' | 'onBlur'
> & {
  control: Control<T>;
  name: FieldPath<T>;
  label: string;
  leadingIcon?: LucideIcon;
  trailing?: ReactNode;
  preset?: InputPresetName;
  inputRef?: InputRef;
};

export function FormField<T extends FieldValues>({
  control,
  name,
  label,
  leadingIcon,
  trailing,
  ...rest
}: FormFieldProps<T>) {
  const { t } = useTranslation();

  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <Input
          {...rest}
          label={label}
          leadingIcon={leadingIcon}
          trailing={trailing}
          value={String(field.value ?? '')}
          onChangeText={field.onChange}
          onBlur={field.onBlur}
          error={fieldState.error?.message ? t(fieldState.error.message) : undefined}
        />
      )}
    />
  );
}
