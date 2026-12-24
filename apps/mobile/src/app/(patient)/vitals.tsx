import { zodResolver } from '@hookform/resolvers/zod';
import { Activity, Droplet, HeartPulse, Save, Scale, Trash2 } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import {
  Button,
  Card,
  EmptyState,
  ErrorState,
  IconButton,
  ListRow,
  Reveal,
  Screen,
  ScreenHeader,
  SectionHeader,
  SegmentedControl,
  SkeletonRow,
  Text,
  useToast,
} from '@/components/ui';
import { FormError } from '@/features/auth/FormError';
import { FormField } from '@/features/auth/FormField';
import { useActiveProfile } from '@/features/profiles/activeProfile';
import { ProfileSwitcher } from '@/features/profiles/ProfileSwitcher';
import { useCreateVital, useDeleteVital, useVitals } from '@/features/vitals/api';
import {
  VITAL_TYPES,
  VITAL_UNITS,
  emptyVitalForm,
  toVitalPayload,
  vitalFormSchema,
  type Vital,
  type VitalFormValues,
  type VitalType,
} from '@/features/vitals/schema';
import { useFormat } from '@/i18n/format';
import { useNetwork } from '@/lib/useNetwork';
import { spacing } from '@/theme/tokens';

const ICONS = { blood_pressure: HeartPulse, sugar: Droplet, weight: Scale } as const;

const describe = (vital: Vital, number: (value: number) => string): string =>
  vital.value_2 === null
    ? `${number(vital.value_1)} ${vital.unit}`
    : `${number(vital.value_1)}/${number(vital.value_2)} ${vital.unit}`;

type FormProps = { profileId: string };

function VitalForm({ profileId }: FormProps) {
  const { t } = useTranslation();
  const toast = useToast();
  const { isOffline } = useNetwork();
  const create = useCreateVital(profileId);
  const [error, setError] = useState<string | null>(null);
  const {
    control,
    handleSubmit,
    setValue,
    reset,
    formState: { isSubmitting },
  } = useForm<VitalFormValues>({
    resolver: zodResolver(vitalFormSchema),
    mode: 'onBlur',
    defaultValues: emptyVitalForm,
  });
  const type = useWatch({ control, name: 'type' });

  const options = VITAL_TYPES.map((value) => ({
    value,
    label: t(`vitals.types.${value}`),
    icon: ICONS[value],
  }));

  const onSubmit = handleSubmit(async (values) => {
    setError(null);
    try {
      await create.mutateAsync(toVitalPayload(values));
      toast.show(t('vitals.saved'), 'success');
      reset({ ...emptyVitalForm, type: values.type });
    } catch {
      setError(t('vitals.saveError'));
    }
  });

  return (
    <Card>
      <SegmentedControl
        value={type}
        options={options}
        onChange={(value: VitalType) => {
          setValue('type', value);
          setValue('value1', '');
          setValue('value2', '');
        }}
      />
      <FormField
        control={control}
        name="value1"
        label={t(`vitals.fields.${type}.first`)}
        placeholder={t(`vitals.placeholders.${type}.first`)}
        leadingIcon={ICONS[type]}
        keyboardType="decimal-pad"
      />
      {type === 'blood_pressure' ? (
        <FormField
          control={control}
          name="value2"
          label={t('vitals.fields.blood_pressure.second')}
          placeholder={t('vitals.placeholders.blood_pressure.second')}
          leadingIcon={Activity}
          keyboardType="decimal-pad"
        />
      ) : null}
      <Text variant="small" tone="secondary">
        {t('vitals.unitHint', { unit: VITAL_UNITS[type] })}
      </Text>
      <FormError message={error} />
      <Button
        label={t('vitals.save')}
        icon={Save}
        size="lg"
        loading={isSubmitting}
        disabled={isOffline}
        onPress={() => void onSubmit()}
      />
    </Card>
  );
}

export default function VitalsScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const toast = useToast();
  const { isOffline } = useNetwork();
  const format = useFormat();
  const { profile } = useActiveProfile();
  const [now] = useState(() => Date.now());
  const vitals = useVitals(profile?.id, undefined, 90, now);
  const remove = useDeleteVital(profile?.id ?? '');

  const onDelete = async (id: string) => {
    try {
      await remove.mutateAsync(id);
      toast.show(t('vitals.deleted'), 'success');
    } catch {
      toast.show(t('vitals.deleteError'), 'danger');
    }
  };

  const renderList = () => {
    if (vitals.data) {
      if (vitals.data.length === 0) {
        return (
          <Card>
            <EmptyState
              icon={HeartPulse}
              title={t('vitals.emptyTitle')}
              message={t('vitals.emptyMessage')}
            />
          </Card>
        );
      }
      return (
        <Card padded={false}>
          {vitals.data.slice(0, 30).map((vital) => (
            <ListRow
              key={vital.id}
              icon={ICONS[vital.type]}
              title={describe(vital, (value) => format.number(value))}
              subtitle={`${t(`vitals.types.${vital.type}`)} · ${format.dateTime(new Date(vital.measured_at))}`}
              trailing={
                <IconButton
                  icon={Trash2}
                  label={t('vitals.delete')}
                  tone="danger"
                  variant="plain"
                  disabled={isOffline}
                  onPress={() => void onDelete(vital.id)}
                />
              }
            />
          ))}
        </Card>
      );
    }
    if (isOffline) {
      return (
        <ErrorState offline title={t('vitals.offlineTitle')} message={t('vitals.offlineMessage')} />
      );
    }
    if (vitals.isPending || !profile) {
      return (
        <View accessibilityLabel={t('common.loading')} accessibilityLiveRegion="polite" style={styles.list}>
          <SkeletonRow />
          <SkeletonRow />
        </View>
      );
    }
    return (
      <ErrorState
        title={t('vitals.loadErrorTitle')}
        message={t('vitals.loadErrorMessage')}
        onRetry={() => void vitals.refetch()}
      />
    );
  };

  return (
    <Screen
      languageButton={false}
      header={
        <ScreenHeader title={t('vitals.title')} backLabel={t('common.back')} onBack={() => router.back()} />
      }
    >
      <ProfileSwitcher />
      {profile ? <Text tone="secondary">{t('vitals.subtitle', { name: profile.name })}</Text> : null}
      {profile ? (
        <Reveal index={0}>
          <VitalForm key={profile.id} profileId={profile.id} />
        </Reveal>
      ) : null}
      <Reveal index={1}>
        <View style={styles.list}>
          <SectionHeader title={t('vitals.recentTitle')} />
          {renderList()}
        </View>
      </Reveal>
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { gap: spacing.md },
});
