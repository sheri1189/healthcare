import { BadgeCheck, Clock, Pill, Stethoscope } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import {
  Button,
  Card,
  EmptyState,
  Input,
  Screen,
  ScreenHeader,
  SegmentedControl,
  Text,
  useToast,
} from '@/components/ui';
import { useMyProfessional, useRegisterProfessional } from '@/features/clinic/api';
import { QueryState } from '@/features/clinic/QueryState';
import { professionalGate } from '@/features/clinic/schema';
import { spacing } from '@/theme/tokens';

export default function ProfessionalScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const toast = useToast();
  const mine = useMyProfessional();
  const register = useRegisterProfessional();
  const [type, setType] = useState<'doctor' | 'dentist' | 'pharmacist' | 'supervisor'>('doctor');
  const [registrationNumber, setRegistrationNumber] = useState('');
  const [council, setCouncil] = useState('');
  const gate = professionalGate(mine.data);

  const onSubmit = async () => {
    try {
      await register.mutateAsync({
        type,
        registration_number: registrationNumber.trim(),
        council: council.trim(),
      });
      toast.show(t('clinic.pendingTitle'), 'success');
    } catch {
      toast.show(t('clinic.genericError'), 'danger');
    }
  };

  return (
    <Screen header={<ScreenHeader title={t('clinic.professionalTitle')} backLabel={t('common.back')} onBack={() => router.back()} />}>
      <Text tone="secondary">{t('clinic.professionalSubtitle')}</Text>
      <QueryState
        isPending={mine.isPending}
        isError={mine.isError}
        isEmpty={false}
        emptyTitle=""
        onRetry={() => void mine.refetch()}
      >
        {gate === 'pending' ? (
          <EmptyState icon={Clock} title={t('clinic.pendingTitle')} message={t('clinic.pendingMessage')} />
        ) : gate === 'verified' ? (
          <View style={styles.section}>
            <EmptyState icon={BadgeCheck} title={t('clinic.verifiedMessage')} />
            {mine.data?.type === 'pharmacist' ? (
              <Button label={t('network.openPharmacistArea')} size="lg" onPress={() => router.push('/review-queue')} />
            ) : mine.data?.type === 'supervisor' ? (
              <Button label={t('student.openArea')} size="lg" onPress={() => router.push('/student-dashboard')} />
            ) : (
              <Button label={t('clinic.openClinicArea')} size="lg" onPress={() => router.push('/dashboard')} />
            )}
          </View>
        ) : (
          <View style={styles.section}>
            {gate === 'rejected' ? (
              <Card>
                <Text weight="semibold">{t('clinic.rejectedTitle')}</Text>
                <Text tone="secondary">{t('clinic.rejectedMessage')}</Text>
              </Card>
            ) : null}
            <SegmentedControl
              value={type}
              options={[
                { value: 'doctor', label: t('clinic.doctor'), icon: Stethoscope },
                { value: 'dentist', label: t('clinic.dentist') },
                { value: 'pharmacist', label: t('auth.rolePharmacist'), icon: Pill },
                { value: 'supervisor', label: t('student.roleSupervisor') },
              ]}
              onChange={setType}
            />
            <Input label={t('clinic.registrationNumber')} value={registrationNumber} onChangeText={setRegistrationNumber} />
            <Input label={t('clinic.council')} value={council} onChangeText={setCouncil} />
            <Button
              label={t('clinic.submitRegistration')}
              size="lg"
              loading={register.isPending}
              disabled={!registrationNumber.trim() || !council.trim()}
              onPress={() => void onSubmit()}
            />
          </View>
        )}
      </QueryState>
    </Screen>
  );
}

const styles = StyleSheet.create({ section: { gap: spacing.md } });
