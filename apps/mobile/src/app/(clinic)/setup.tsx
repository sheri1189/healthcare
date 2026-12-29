import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Button, Input, Screen, ScreenHeader, SectionHeader, useToast } from '@/components/ui';
import { useAddStaff, useSaveClinic } from '@/features/clinic/api';
import { useMyClinic } from '@/features/clinic/useMyClinic';
import { spacing } from '@/theme/tokens';

export default function ClinicSetupScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const toast = useToast();
  const { clinic } = useMyClinic();
  const save = useSaveClinic();
  const addStaff = useAddStaff();
  const [name, setName] = useState('');
  const [city, setCity] = useState('');
  const [address, setAddress] = useState('');
  const [phone, setPhone] = useState('');
  const [timings, setTimings] = useState('');
  const [staffId, setStaffId] = useState('');
  const [staffRole, setStaffRole] = useState('');

  const onSave = async () => {
    try {
      await save.mutateAsync({
        id: clinic?.id,
        body: {
          name: name.trim() || clinic?.name || '',
          city: city.trim() || clinic?.city || '',
          address: address.trim() || clinic?.address || undefined,
          phone: phone.trim() || clinic?.phone || undefined,
          timings: timings.trim() || clinic?.timings || undefined,
        },
      });
      toast.show(t('clinic.clinicSaved'), 'success');
      router.back();
    } catch {
      toast.show(t('clinic.genericError'), 'danger');
    }
  };

  const onAddStaff = async () => {
    if (!clinic || !staffId.trim()) return;
    try {
      await addStaff.mutateAsync({ clinicId: clinic.id, professional_id: staffId.trim(), role: staffRole.trim() || 'staff' });
      toast.show(t('clinic.staffAdded'), 'success');
      setStaffId('');
      setStaffRole('');
    } catch {
      toast.show(t('clinic.genericError'), 'danger');
    }
  };

  return (
    <Screen header={<ScreenHeader title={t('clinic.clinicSetup')} backLabel={t('common.back')} onBack={() => router.back()} />}>
      <View style={styles.section}>
        <Input label={t('clinic.clinicName')} value={name || clinic?.name || ''} onChangeText={setName} />
        <Input label={t('clinic.city')} value={city || clinic?.city || ''} onChangeText={setCity} />
        <Input label={t('clinic.address')} value={address || clinic?.address || ''} onChangeText={setAddress} />
        <Input label={t('clinic.phone')} value={phone || clinic?.phone || ''} onChangeText={setPhone} keyboardType="phone-pad" />
        <Input label={t('clinic.timings')} value={timings || clinic?.timings || ''} onChangeText={setTimings} />
        <Button label={t('clinic.saveClinic')} size="lg" loading={save.isPending} disabled={!(name.trim() || clinic?.name)} onPress={() => void onSave()} />
        {clinic ? (
          <>
            <SectionHeader title={t('clinic.staff')} />
            <Input label={t('clinic.professionalId')} value={staffId} onChangeText={setStaffId} />
            <Input label={t('clinic.staffRole')} value={staffRole} onChangeText={setStaffRole} />
            <Button label={t('clinic.addStaff')} variant="outline" loading={addStaff.isPending} disabled={!staffId.trim()} onPress={() => void onAddStaff()} />
          </>
        ) : null}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({ section: { gap: spacing.md } });
