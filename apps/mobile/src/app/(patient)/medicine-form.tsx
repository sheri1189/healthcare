import { zodResolver } from '@hookform/resolvers/zod';
import { Save } from 'lucide-react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import {
  Button,
  Checkbox,
  ErrorState,
  Screen,
  ScreenHeader,
  SkeletonCard,
  Text,
  useToast,
} from '@/components/ui';
import { FormError } from '@/features/auth/FormError';
import { useCreateMedicine, useMedicines, useUpdateMedicine } from '@/features/medicines/api';
import { MedicineFields } from '@/features/medicines/MedicineFields';
import {
  emptyMedicineForm,
  flattenMedicines,
  medicineFormSchema,
  toMedicineFormValues,
  toMedicinePayload,
  type MedicineEntry,
  type MedicineFormValues,
} from '@/features/medicines/schema';
import { useActiveProfile } from '@/features/profiles/activeProfile';
import { useDuplicateCheck } from '@/features/scan/api';
import { DuplicateAlert } from '@/features/scan/DuplicateAlert';
import { spacing } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

type FormProps = { profileId: string; entry: MedicineEntry | null };

function MedicineForm({ profileId, entry }: FormProps) {
  const { t } = useTranslation();
  const router = useRouter();
  const toast = useToast();
  const { colors } = useTheme();
  const [error, setError] = useState<string | null>(null);
  const [acknowledged, setAcknowledged] = useState(false);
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

  const watchedName = useWatch({ control, name: 'name' }) ?? '';
  const trimmedName = watchedName.trim();
  const unchanged =
    entry !== null && trimmedName.toLowerCase() === entry.item.name.trim().toLowerCase();
  const duplicates = useDuplicateCheck(
    profileId,
    trimmedName.length >= 2 && !unchanged ? [trimmedName] : [],
  );
  const hasAlerts = (duplicates.data?.alerts.length ?? 0) > 0;

  const onSubmit = handleSubmit(async (values) => {
    setError(null);
    if (duplicates.isError) {
      setError(t('scan.review.duplicateCheckErrorMessage'));
      return;
    }
    if (hasAlerts && !acknowledged) {
      setError(t('scan.review.duplicateAckRequired'));
      return;
    }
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
      <MedicineFields control={control} setValue={setValue} />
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
      <DuplicateAlert
        data={duplicates.data}
        isError={duplicates.isError}
        onRetry={() => void duplicates.refetch()}
        acknowledged={acknowledged}
        onAcknowledge={setAcknowledged}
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
  confirm: {
    gap: spacing.xs,
  },
});
