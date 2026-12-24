import { zodResolver } from '@hookform/resolvers/zod';
import { Hash, Pill, Save } from 'lucide-react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import {
  Button,
  Card,
  Checkbox,
  ErrorState,
  Input,
  Reveal,
  Screen,
  ScreenHeader,
  Select,
  SkeletonCard,
  Text,
  useToast,
} from '@/components/ui';
import { FormError } from '@/features/auth/FormError';
import { FormField } from '@/features/auth/FormField';
import { useCreateMedicine, useMedicines, useUpdateMedicine } from '@/features/medicines/api';
import { FREQUENCIES, INTERVAL_HOURS, timesPerDay } from '@/features/medicines/dosePlan';
import {
  DEFAULT_TIMES,
  TIMINGS,
  WEEKDAYS,
  emptyMedicineForm,
  flattenMedicines,
  medicineFormSchema,
  toMedicineFormValues,
  toMedicinePayload,
  type MedicineEntry,
  type MedicineFormValues,
} from '@/features/medicines/schema';
import { useActiveProfile } from '@/features/profiles/activeProfile';
import { spacing } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

type FormProps = { profileId: string; entry: MedicineEntry | null };

function MedicineForm({ profileId, entry }: FormProps) {
  const { t } = useTranslation();
  const router = useRouter();
  const toast = useToast();
  const { colors } = useTheme();
  const [error, setError] = useState<string | null>(null);
  const create = useCreateMedicine(profileId);
  const update = useUpdateMedicine(profileId);

  const {
    control,
    handleSubmit,
    setValue,
    formState: { isSubmitting },
  } = useForm<MedicineFormValues>({
    resolver: zodResolver(medicineFormSchema),
    mode: 'onBlur',
    defaultValues: entry ? toMedicineFormValues(entry.item) : emptyMedicineForm,
  });

  const frequency = useWatch({ control, name: 'frequency' });
  const needed = timesPerDay(frequency);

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

  const onSubmit = handleSubmit(async (values) => {
    setError(null);
    const payload = toMedicinePayload(values);
    try {
      if (entry) {
        await update.mutateAsync({
          prescriptionId: entry.prescriptionId,
          itemId: entry.item.id,
          changes: payload,
        });
      } else {
        await create.mutateAsync(payload);
      }
      toast.show(t('medicines.saved'), 'success');
      router.back();
    } catch {
      setError(t('medicines.saveError'));
    }
  });

  return (
    <>
      <Text tone="secondary">{t('medicines.form.hint')}</Text>
      <Reveal index={0}>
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
      <Reveal index={1}>
        <Card>
          <Controller
            control={control}
            name="frequency"
            render={({ field }) => (
              <Select
                label={t('medicines.form.frequency')}
                value={field.value}
                options={frequencyOptions}
                onChange={(value) => {
                  field.onChange(value);
                  const count = timesPerDay(value);
                  if (count !== timesPerDay(field.value) && count > 0) {
                    setValue('times', DEFAULT_TIMES[count], { shouldValidate: false });
                  }
                }}
              />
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
          {needed === 0 ? (
            <Text tone="secondary">{t('medicines.form.asNeeded')}</Text>
          ) : (
            <Controller
              control={control}
              name="times"
              render={({ field, fieldState }) => (
                <View style={styles.times}>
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
            name="durationDays"
            label={t('medicines.form.duration')}
            placeholder={t('medicines.placeholders.duration')}
            keyboardType="number-pad"
            maxLength={3}
          />
        </Card>
      </Reveal>
      <Controller
        control={control}
        name="confirmed"
        render={({ field, fieldState }) => (
          <View style={styles.confirm}>
            <Checkbox
              label={t('medicines.form.confirm')}
              checked={field.value}
              onChange={field.onChange}
            />
            {fieldState.error?.message ? (
              <Text variant="small" style={{ color: colors.danger }}>
                {t(fieldState.error.message)}
              </Text>
            ) : null}
          </View>
        )}
      />
      {error ? <FormError message={error} /> : null}
      <Button
        label={t('medicines.form.save')}
        icon={Save}
        size="lg"
        loading={isSubmitting}
        onPress={() => void onSubmit()}
      />
    </>
  );
}

export default function MedicineFormScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { prescriptionId, itemId } = useLocalSearchParams<{
    prescriptionId?: string;
    itemId?: string;
  }>();
  const { profile } = useActiveProfile();
  const medicines = useMedicines(profile?.id);
  const editing = Boolean(prescriptionId && itemId);
  const entry = useMemo(
    () =>
      flattenMedicines(medicines.data ?? []).find(
        (candidate) => candidate.prescriptionId === prescriptionId && candidate.item.id === itemId,
      ) ?? null,
    [medicines.data, prescriptionId, itemId],
  );

  const renderBody = () => {
    if (!profile) {
      return <SkeletonCard />;
    }
    if (editing && !medicines.data) {
      return medicines.isPending ? (
        <SkeletonCard />
      ) : (
        <ErrorState
          title={t('medicines.loadErrorTitle')}
          message={t('medicines.loadErrorMessage')}
          onRetry={() => void medicines.refetch()}
        />
      );
    }
    if (editing && !entry) {
      return <ErrorState title={t('medicines.loadErrorTitle')} />;
    }
    return <MedicineForm key={entry?.item.id ?? 'new'} profileId={profile.id} entry={entry} />;
  };

  return (
    <Screen
      languageButton={false}
      header={
        <ScreenHeader
          title={editing ? t('medicines.form.editTitle') : t('medicines.form.newTitle')}
          backLabel={t('common.back')}
          onBack={() => router.back()}
        />
      }
    >
      {renderBody()}
    </Screen>
  );
}

const styles = StyleSheet.create({
  times: {
    gap: spacing.md,
  },
  confirm: {
    gap: spacing.xs,
  },
});
