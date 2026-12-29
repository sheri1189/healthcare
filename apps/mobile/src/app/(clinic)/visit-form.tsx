import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Button, Input, Screen, ScreenHeader, Text, useToast } from '@/components/ui';
import { useCreateVisit } from '@/features/clinic/api';
import { PatientPicker } from '@/features/clinic/PatientPicker';
import { useMyClinic } from '@/features/clinic/useMyClinic';
import { spacing } from '@/theme/tokens';

export default function VisitFormScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const toast = useToast();
  const params = useLocalSearchParams<{ profileId?: string; appointmentId?: string }>();
  const { clinic } = useMyClinic();
  const create = useCreateVisit();
  const [profileId, setProfileId] = useState(params.profileId ?? '');
  const [diagnosis, setDiagnosis] = useState('');
  const [notes, setNotes] = useState('');

  const onSave = async () => {
    if (!clinic || !profileId.trim()) return;
    try {
      await create.mutateAsync({
        clinic_id: clinic.id,
        profile_id: profileId.trim(),
        diagnosis: diagnosis.trim() || undefined,
        notes: notes.trim() || undefined,
        appointment_id: params.appointmentId || undefined,
      });
      toast.show(t('clinic.visitSaved'), 'success');
      router.back();
    } catch {
      toast.show(t('clinic.genericError'), 'danger');
    }
  };

  return (
    <Screen header={<ScreenHeader title={t('clinic.visitForm')} backLabel={t('common.back')} onBack={() => router.back()} />}>
      <View style={styles.section}>
        {!clinic ? <Text tone="secondary">{t('clinic.noClinicMessage')}</Text> : null}
        <PatientPicker value={profileId || null} onChange={setProfileId} />
        <Input label={t('clinic.diagnosis')} value={diagnosis} onChangeText={setDiagnosis} />
        <Input label={t('clinic.notes')} value={notes} onChangeText={setNotes} multiline />
        <Button label={t('clinic.saveVisit')} size="lg" loading={create.isPending} disabled={!clinic || !profileId.trim()} onPress={() => void onSave()} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({ section: { gap: spacing.md } });
