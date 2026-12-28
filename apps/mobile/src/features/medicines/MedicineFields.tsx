import { Hash, Pill } from 'lucide-react-native';
import { Controller, useWatch, type Control, type UseFormSetValue } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Card, Input, Reveal, Select, Text } from '@/components/ui';
import { FormField } from '@/features/auth/FormField';
import { FREQUENCIES, INTERVAL_HOURS, timesPerDay } from '@/features/medicines/dosePlan';
import {
  DEFAULT_TIMES,
  TIMINGS,
  WEEKDAYS,
  type MedicineFormValues,
} from '@/features/medicines/schema';
import { spacing } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

type Props = {
  control: Control<MedicineFormValues>;
  setValue: UseFormSetValue<MedicineFormValues>;
  revealOffset?: number;
};

export function MedicineFields({ control, setValue, revealOffset = 0 }: Props) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const frequency = useWatch({ control, name: 'frequency' });
  const needed = frequency === '' ? 0 : timesPerDay(frequency);

  const frequencyOptions = FREQUENCIES.map((value) => ({
    value,
    label: t(`medicines.frequency.${value}`),
  }));
  const intervalOptions = INTERVAL_HOURS.map((value) => ({
    value: String(value),
    label: t('medicines.hoursShort', { count: value }),
  }));
  const weekdayOptions = WEEKDAYS.map((value) => ({
    value: String(value),
    label: t(`medicines.weekday.${value}`),
  }));
  const timingOptions = TIMINGS.map((value) => ({
    value,
    label: t(`medicines.timing.${value}`),
  }));

  return (
    <>
      <Reveal index={revealOffset}>
        <Card>
          <FormField
            control={control}
            name="name"
            label={t('medicines.form.name')}
            placeholder={t('medicines.placeholders.name')}
            leadingIcon={Pill}
            autoCapitalize="words"
          />
          <FormField
            control={control}
            name="strength"
            label={t('medicines.form.strength')}
            placeholder={t('medicines.placeholders.strength')}
            leadingIcon={Hash}
            autoCapitalize="none"
          />
          <Controller
            control={control}
            name="timing"
            render={({ field }) => (
              <Select
                label={t('medicines.form.timing')}
                placeholder={t('medicines.placeholders.select')}
                value={field.value === '' ? null : field.value}
                options={timingOptions}
                onChange={field.onChange}
              />
            )}
          />
        </Card>
      </Reveal>
      <Reveal index={revealOffset + 1}>
        <Card>
          <Controller
            control={control}
            name="frequency"
            render={({ field, fieldState }) => (
              <View style={styles.block}>
                <Select
                  label={t('medicines.form.frequency')}
                  placeholder={t('medicines.placeholders.select')}
                  value={field.value === '' ? null : field.value}
                  options={frequencyOptions}
                  onChange={(value) => {
                    const previous = field.value === '' ? 0 : timesPerDay(field.value);
                    field.onChange(value);
                    const count = timesPerDay(value);
                    if (count !== previous && count > 0) {
                      setValue('times', DEFAULT_TIMES[count], { shouldValidate: false });
                    }
                  }}
                />
                {fieldState.error?.message ? (
                  <Text variant="small" style={{ color: colors.danger }}>
                    {t(fieldState.error.message)}
                  </Text>
                ) : null}
              </View>
            )}
          />
          {frequency === 'every_n_hours' ? (
            <Controller
              control={control}
              name="intervalHours"
              render={({ field }) => (
                <Select
                  label={t('medicines.form.interval')}
                  value={field.value}
                  options={intervalOptions}
                  onChange={field.onChange}
                />
              )}
            />
          ) : null}
          {frequency === 'weekly' ? (
            <Controller
              control={control}
              name="weekday"
              render={({ field }) => (
                <Select
                  label={t('medicines.form.weekday')}
                  value={field.value}
                  options={weekdayOptions}
                  onChange={field.onChange}
                />
              )}
            />
          ) : null}
          {frequency === '' ? null : needed === 0 ? (
            <Text tone="secondary">{t('medicines.form.asNeeded')}</Text>
          ) : (
            <Controller
              control={control}
              name="times"
              render={({ field, fieldState }) => (
                <View style={styles.block}>
                  {Array.from({ length: needed }, (_, index) => (
                    <Input
                      key={index}
                      label={t('medicines.form.time', { number: index + 1 })}
                      placeholder={t('medicines.placeholders.time')}
                      value={field.value[index] ?? ''}
                      keyboardType="numbers-and-punctuation"
                      maxLength={5}
                      onBlur={field.onBlur}
                      error={
                        index === 0 && fieldState.error?.message
                          ? t(fieldState.error.message)
                          : undefined
                      }
                      onChangeText={(text) => {
                        const next = [...field.value];
                        next[index] = text;
                        field.onChange(next);
                      }}
                    />
                  ))}
                </View>
              )}
            />
          )}
          <FormField
            control={control}
            name="quantity"
            label={t('medicines.form.quantity')}
            placeholder={t('medicines.placeholders.quantity')}
            keyboardType="number-pad"
            maxLength={5}
          />
          <FormField
            control={control}
            name="durationDays"
            label={t('medicines.form.duration')}
            placeholder={t('medicines.placeholders.duration')}
            keyboardType="number-pad"
            maxLength={3}
          />
        </Card>
      </Reveal>
    </>
  );
}

const styles = StyleSheet.create({
  block: {
    gap: spacing.md,
  },
});
