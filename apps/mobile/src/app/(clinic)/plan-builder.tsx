import { Plus } from 'lucide-react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Button, Card, Input, Screen, ScreenHeader, StatTile, Text, useToast } from '@/components/ui';
import { useDentalPlans, useSaveDentalPlan } from '@/features/clinic/api';
import { PatientPicker } from '@/features/clinic/PatientPicker';
import { planItems, planTotals, type PlanItem } from '@/features/clinic/schema';
import { useMyClinic } from '@/features/clinic/useMyClinic';
import { spacing } from '@/theme/tokens';

export default function PlanBuilderScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const toast = useToast();
  const params = useLocalSearchParams<{ id?: string; profileId?: string }>();
  const plans = useDentalPlans();
  const existing = (plans.data ?? []).find((plan) => plan.id === params.id);
  const { clinic } = useMyClinic();
  const save = useSaveDentalPlan();
  const [title, setTitle] = useState('');
  const [profileId, setProfileId] = useState(params.profileId ?? '');
  const [items, setItems] = useState<PlanItem[]>([]);
  const [tooth, setTooth] = useState('');
  const [procedure, setProcedure] = useState('');
  const [sittings, setSittings] = useState('1');
  const [cost, setCost] = useState('');
  const shownTitle = title || existing?.title || '';
  const shownItems = items.length > 0 ? items : existing ? planItems(existing) : [];
  const totals = planTotals(shownItems);

  const addItem = () => {
    if (!procedure.trim()) return;
    setItems([
      ...shownItems,
      {
        tooth: tooth.trim() ? Number(tooth) : null,
        procedure: procedure.trim(),
        sittings: Math.max(1, Number(sittings) || 1),
        estimated_cost: Math.max(0, Number(cost) || 0),
      },
    ]);
    setTooth('');
    setProcedure('');
    setSittings('1');
    setCost('');
  };

  const onSave = async () => {
    const patient = profileId.trim() || existing?.profile_id || '';
    if (!patient || shownItems.length === 0) return;
    try {
      await save.mutateAsync({
        id: existing?.id,
        profile_id: patient,
        clinic_id: clinic?.id,
        title: shownTitle,
        items: shownItems.map((item) => ({
          tooth: item.tooth ?? undefined,
          procedure: item.procedure,
          sittings: item.sittings,
          estimated_cost: item.estimated_cost,
        })),
      });
      toast.show(t('clinic.planSaved'), 'success');
      router.back();
    } catch {
      toast.show(t('clinic.genericError'), 'danger');
    }
  };

  return (
    <Screen header={<ScreenHeader title={t('clinic.planBuilder')} backLabel={t('common.back')} onBack={() => router.back()} />}>
      <View style={styles.section}>
        <Input label={t('clinic.planTitle')} value={shownTitle} onChangeText={setTitle} />
        <PatientPicker value={profileId || existing?.profile_id || null} onChange={setProfileId} />
        {shownItems.map((item, index) => (
          <Card key={`${item.procedure}-${index}`}>
            <Text weight="semibold">{item.tooth ? `${t('clinic.tooth', { number: item.tooth })} · ${item.procedure}` : item.procedure}</Text>
            <Text tone="secondary">{`${t('clinic.sittings')}: ${item.sittings} · ${t('clinic.estimatedCost')}: ${item.estimated_cost}`}</Text>
          </Card>
        ))}
        <Input label={t('clinic.toothChart')} value={tooth} onChangeText={setTooth} keyboardType="number-pad" />
        <Input label={t('clinic.procedure')} value={procedure} onChangeText={setProcedure} />
        <Input label={t('clinic.sittings')} value={sittings} onChangeText={setSittings} keyboardType="number-pad" />
        <Input label={t('clinic.estimatedCost')} value={cost} onChangeText={setCost} keyboardType="number-pad" />
        <Button label={t('clinic.addItem')} icon={Plus} variant="outline" disabled={!procedure.trim()} onPress={addItem} />
        <View style={styles.row}>
          <View style={styles.flex}><StatTile label={t('clinic.totalSittings')} value={String(totals.sittings)} /></View>
          <View style={styles.flex}><StatTile label={t('clinic.estimatedCost')} value={String(totals.cost)} /></View>
        </View>
        <Button label={t('clinic.savePlan')} size="lg" loading={save.isPending} disabled={shownItems.length === 0 || !(profileId || existing?.profile_id)} onPress={() => void onSave()} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing.md },
  row: { flexDirection: 'row', gap: spacing.md },
  flex: { flex: 1 },
});
