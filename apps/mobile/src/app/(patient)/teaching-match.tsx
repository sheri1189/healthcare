import { HandHeart } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Badge, Button, Card, ConsentDialog, Input, ListRow, Screen, ScreenHeader, Text, useToast } from '@/components/ui';
import { QueryState } from '@/features/clinic/QueryState';
import { useActiveProfile } from '@/features/profiles/activeProfile';
import { useColleges, useCreateMatchRequest, useMatchAction, useMyMatchRequests } from '@/features/student/api';
import { matchActions } from '@/features/student/schema';
import { spacing } from '@/theme/tokens';

export default function TeachingMatchScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const toast = useToast();
  const { profile } = useActiveProfile();
  const colleges = useColleges();
  const mine = useMyMatchRequests();
  const create = useCreateMatchRequest();
  const action = useMatchAction();
  const [collegeId, setCollegeId] = useState<string | null>(null);
  const [need, setNeed] = useState('');
  const [city, setCity] = useState('');
  const [consentVisible, setConsentVisible] = useState(false);
  const verified = (colleges.data ?? []).filter((college) => college.verified);

  const send = async () => {
    setConsentVisible(false);
    if (!collegeId) return;
    try {
      await create.mutateAsync({ college_id: collegeId, profile_id: profile?.id, need: need.trim(), city: city.trim() || undefined, consent: true });
      toast.show(t('student.matchAccepted'), 'success');
    } catch {
      toast.show(t('student.genericError'), 'danger');
    }
  };

  const run = async (id: string, kind: 'confirm' | 'cancel') => {
    try {
      await action.mutateAsync({ id, action: kind });
      toast.show(t(kind === 'confirm' ? 'student.matchConfirmed' : 'student.matchCancelled'), 'success');
    } catch {
      toast.show(t('student.genericError'), 'danger');
    }
  };

  return (
    <Screen header={<ScreenHeader title={t('student.teachingTitle')} backLabel={t('common.back')} onBack={() => router.back()} />}>
      <Text tone="secondary">{t('student.teachingSubtitle')}</Text>
      <Text tone="secondary">{t('student.identityNote')}</Text>
      <QueryState isPending={colleges.isPending} isError={colleges.isError} isEmpty={verified.length === 0} emptyTitle={t('student.noMatches')} emptyMessage={t('student.registerSubtitle')} emptyIcon={HandHeart} onRetry={() => void colleges.refetch()}>
        <Card padded={false}>
          {verified.map((college) => (
            <ListRow key={college.id} title={college.name} subtitle={college.city ?? undefined} selected={collegeId === college.id} onPress={() => setCollegeId(college.id)} trailing={<Badge label={t('student.verifiedCollege')} tone="success" />} />
          ))}
        </Card>
      </QueryState>
      <View style={styles.section}>
        <Input label={t('student.need')} value={need} onChangeText={setNeed} />
        <Input label={t('student.city')} value={city} onChangeText={setCity} />
        <Button label={t('student.requestMatch')} size="lg" loading={create.isPending} disabled={!collegeId || !need.trim() || city.trim().length < 2} onPress={() => setConsentVisible(true)} />
      </View>
      <Text variant="heading" weight="semibold">{t('student.myMatches')}</Text>
      <QueryState isPending={mine.isPending} isError={mine.isError} isEmpty={(mine.data ?? []).length === 0} emptyTitle={t('student.noMyMatches')} onRetry={() => void mine.refetch()}>
        <View style={styles.section}>
          {(mine.data ?? []).map((item) => (
            <Card key={item.id}>
              <Text weight="semibold">{item.procedure ?? item.need ?? item.treatment_need ?? t('student.need')}</Text>
              <Text tone="secondary">{[item.college_name, item.city, item.status].filter(Boolean).join(' · ')}</Text>
              <View style={styles.row}>
                {matchActions(item.status, 'patient').filter((kind) => kind !== 'accept').map((kind) => (
                  <Button key={kind} label={t(kind === 'confirm' ? 'student.confirmMatch' : 'student.cancelMatch')} variant={kind === 'cancel' ? 'ghost' : 'primary'} loading={action.isPending} onPress={() => void run(item.id, kind)} />
                ))}
              </View>
            </Card>
          ))}
        </View>
      </QueryState>
      <ConsentDialog visible={consentVisible} title={t('student.consentTitle')} body={t('student.consentMessage')} acceptLabel={t('student.consentAgree')} declineLabel={t('common.cancel')} onAccept={() => void send()} onDecline={() => setConsentVisible(false)} />
    </Screen>
  );
}

const styles = StyleSheet.create({ section: { gap: spacing.md }, row: { flexDirection: 'row', gap: spacing.sm, flexWrap: 'wrap' } });
