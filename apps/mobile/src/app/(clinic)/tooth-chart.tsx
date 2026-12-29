import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import {
  BottomSheet,
  Button,
  Screen,
  ScreenHeader,
  SegmentedControl,
  Select,
  Text,
  useToast,
} from '@/components/ui';
import { useDentalChart, useSaveDentalChart } from '@/features/clinic/api';
import { PatientPicker } from '@/features/clinic/PatientPicker';
import { QueryState } from '@/features/clinic/QueryState';
import { ToothChart } from '@/features/clinic/ToothChart';
import type { ToothEntry } from '@/features/clinic/schema';
import { useActiveProfile } from '@/features/profiles/activeProfile';
import { spacing } from '@/theme/tokens';

const CONDITIONS = ['healthy', 'caries', 'filled', 'missing', 'crown'] as const;
const PROCEDURES = ['none', 'cleaning', 'filled', 'rootCanal', 'extraction', 'crown', 'implant'] as const;
const STATUSES = ['none', 'planned', 'inProgress', 'completed'] as const;

export default function ToothChartScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const toast = useToast();
  const params = useLocalSearchParams<{ profileId?: string }>();
  const { profile } = useActiveProfile();
  const [profileId, setProfileId] = useState(params.profileId ?? '');
  const effectiveProfile = profileId.trim() || profile?.id;
  const chart = useDentalChart(effectiveProfile);
  const save = useSaveDentalChart();
  const [child, setChild] = useState<'adult' | 'child'>('adult');
  const [selected, setSelected] = useState<number | null>(null);
  const [condition, setCondition] = useState<string>('healthy');
  const [procedure, setProcedure] = useState<string>('none');
  const [status, setStatus] = useState<string>('none');
  const entries: ToothEntry[] = chart.data?.entries ?? [];

  const openTooth = (tooth: number) => {
    const entry = entries.find((item) => item.tooth === tooth);
    setSelected(tooth);
    setCondition(entry?.condition ?? 'healthy');
    setProcedure(entry?.procedure ?? 'none');
    setStatus(entry?.status ?? 'none');
  };

  const onSaveTooth = async () => {
    if (!effectiveProfile || selected === null) return;
    const next: ToothEntry[] = [
      ...entries.filter((entry) => entry.tooth !== selected),
      {
        tooth: selected,
        condition,
        procedure: procedure === 'none' ? null : procedure,
        status,
      },
    ];
    try {
      await save.mutateAsync({ profileId: effectiveProfile, entries: next });
      toast.show(t('clinic.chartSaved'), 'success');
      setSelected(null);
    } catch {
      toast.show(t('clinic.genericError'), 'danger');
    }
  };

  return (
    <Screen header={<ScreenHeader title={t('clinic.toothChart')} backLabel={t('common.back')} onBack={() => router.back()} />}>
      <View style={styles.section}>
        <PatientPicker
          value={effectiveProfile ?? null}
          onChange={setProfileId}
          extraOptions={profile ? [{ value: profile.id, label: profile.name }] : []}
        />
        <SegmentedControl
          value={child}
          options={[
            { value: 'adult', label: t('clinic.adultTeeth') },
            { value: 'child', label: t('clinic.childTeeth') },
          ]}
          onChange={setChild}
        />
        <QueryState
          isPending={chart.isPending && Boolean(effectiveProfile)}
          isError={chart.isError}
          isEmpty={!effectiveProfile}
          emptyTitle={t('clinic.profileRequired')}
          onRetry={() => void chart.refetch()}
        >
          <ToothChart child={child === 'child'} entries={entries} selected={selected} onSelect={openTooth} />
        </QueryState>
        {selected !== null ? <Text weight="semibold">{t('clinic.tooth', { number: selected })}</Text> : null}
      </View>
      <BottomSheet
        visible={selected !== null}
        title={selected !== null ? t('clinic.tooth', { number: selected }) : ''}
        closeLabel={t('common.back')}
        onClose={() => setSelected(null)}
      >
        <View style={styles.section}>
          <Select
            label={t('clinic.condition')}
            value={condition}
            options={CONDITIONS.map((value) => ({ value, label: t(`clinic.${value}`) }))}
            onChange={setCondition}
          />
          <Select
            label={t('clinic.procedure')}
            value={procedure}
            options={PROCEDURES.map((value) => ({ value, label: t(`clinic.${value}`) }))}
            onChange={setProcedure}
          />
          <Select
            label={t('clinic.status')}
            value={status}
            options={STATUSES.map((value) => ({ value, label: t(`clinic.${value}`) }))}
            onChange={setStatus}
          />
          <Button label={t('clinic.saveTooth')} size="lg" loading={save.isPending} onPress={() => void onSaveTooth()} />
        </View>
      </BottomSheet>
    </Screen>
  );
}

const styles = StyleSheet.create({ section: { gap: spacing.md } });
