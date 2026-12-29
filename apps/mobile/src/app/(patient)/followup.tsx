import { Frown, Meh, Phone, Smile, type LucideIcon } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  Reveal,
  Screen,
  ScreenHeader,
  SkeletonCard,
  Text,
  useToast,
} from '@/components/ui';
import { useAnswerFollowup, useFollowups } from '@/features/followups/api';
import { FollowupReminderBanner } from '@/features/followups/FollowupReminderBanner';
import { FOLLOWUP_ANSWERS, dueFollowups, type FollowupAnswer } from '@/features/followups/schema';
import { useActiveProfile } from '@/features/profiles/activeProfile';
import { ProfileSwitcher } from '@/features/profiles/ProfileSwitcher';
import { ApiError } from '@/lib/api';
import { useNetwork } from '@/lib/useNetwork';
import { spacing } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

const icons: Record<FollowupAnswer, LucideIcon> = { better: Smile, same: Meh, worse: Frown };

export default function FollowupScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const toast = useToast();
  const { colors } = useTheme();
  const { isOffline } = useNetwork();
  const { profile, isPending: profilesPending } = useActiveProfile();
  const followups = useFollowups(profile?.id);
  const answer = useAnswerFollowup(profile?.id ?? '');
  const [worse, setWorse] = useState(false);

  const onAnswer = async (id: string, value: FollowupAnswer) => {
    try {
      await answer.mutateAsync({ id, answer: value });
      setWorse(value === 'worse');
      toast.show(t('followups.saved'), 'success');
    } catch (caught) {
      toast.show(
        t(caught instanceof ApiError && caught.status === 0 ? 'followups.offlineSave' : 'followups.saveError'),
        'danger',
      );
    }
  };

  const renderList = () => {
    if (followups.data) {
      const due = dueFollowups(followups.data);
      const upcoming = followups.data.filter((item) => !item.due);
      return (
        <>
          {worse ? (
            <Card>
              <View style={styles.row}>
                <Phone size={24} color={colors.danger} />
                <Text variant="heading" weight="semibold" style={styles.flex}>
                  {t('followups.worseTitle')}
                </Text>
              </View>
              <Text>{t('followups.worseBody')}</Text>
              <Button
                label={t('followups.emergency')}
                variant="danger"
                icon={Phone}
                onPress={() => router.push('/emergency')}
              />
            </Card>
          ) : null}
          {due.length === 0 ? (
            <Card>
              <EmptyState title={t('followups.emptyTitle')} message={t('followups.emptyMessage')} />
            </Card>
          ) : (
            due.map((item, index) => (
              <Reveal key={item.id} index={index}>
                <Card>
                  <View style={styles.row}>
                    <Text variant="heading" weight="semibold" style={styles.flex}>
                      {t('followups.dayTitle', { day: item.day_number })}
                    </Text>
                    <Badge tone="warning" label={t('followups.waiting')} />
                  </View>
                  {item.medicine_names.length > 0 ? (
                    <Text tone="secondary">{item.medicine_names.join(', ')}</Text>
                  ) : null}
                  <Text weight="semibold">{t('followups.question')}</Text>
                  {FOLLOWUP_ANSWERS.map((value) => (
                    <Button
                      key={value}
                      label={t(`followups.answer.${value}`)}
                      icon={icons[value]}
                      variant={value === 'worse' ? 'outline' : 'secondary'}
                      size="lg"
                      disabled={isOffline || answer.isPending}
                      onPress={() => void onAnswer(item.id, value)}
                    />
                  ))}
                  {isOffline ? (
                    <Text variant="small" tone="secondary">
                      {t('followups.offlineSave')}
                    </Text>
                  ) : null}
                </Card>
              </Reveal>
            ))
          )}
          {upcoming.length > 0 ? (
            <Text variant="small" tone="secondary">
              {t('followups.upcoming', { count: upcoming.length })}
            </Text>
          ) : null}
        </>
      );
    }
    if (!profile && !profilesPending) {
      return (
        <Card>
          <EmptyState
            title={t('scan.noProfileTitle')}
            message={t('followups.noProfileMessage')}
            actionLabel={t('scan.openFamily')}
            onAction={() => router.push('/family')}
          />
        </Card>
      );
    }
    if (followups.isPending || !profile) {
      return <SkeletonCard />;
    }
    return (
      <ErrorState
        offline={isOffline}
        title={t('followups.loadErrorTitle')}
        message={t('followups.loadErrorMessage')}
        onRetry={() => void followups.refetch()}
      />
    );
  };

  return (
    <Screen
      languageButton={false}
      header={
        <ScreenHeader title={t('followups.title')} backLabel={t('common.back')} onBack={() => router.back()} />
      }
    >
      <ProfileSwitcher />
      <FollowupReminderBanner />
      {renderList()}
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
});
