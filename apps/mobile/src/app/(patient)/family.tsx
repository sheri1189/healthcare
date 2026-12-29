import { Plus, UserRound, Users } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import {
  Avatar,
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  Reveal,
  Screen,
  ScreenHeader,
  SkeletonRow,
  Text,
} from '@/components/ui';
import { PressableScale } from '@/components/ui/PressableScale';
import { useActiveProfile } from '@/features/profiles/activeProfile';
import { useProfiles } from '@/features/profiles/api';
import { ShareCard } from '@/features/share/ShareCard';
import { ageInYears, type Profile } from '@/features/profiles/schema';
import { useNetwork } from '@/lib/useNetwork';
import { radius, spacing } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

function ProfileRow({ profile, onPress }: { profile: Profile; onPress: () => void }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const age = profile.birth_date ? ageInYears(profile.birth_date) : null;
  const relation = t(`profiles.relation.${profile.relation}`);
  const subtitle = age !== null && age >= 0 ? `${relation} · ${t('profiles.years', { count: age })}` : relation;

  return (
    <PressableScale
      haptic
      accessibilityRole="button"
      accessibilityLabel={`${profile.name}. ${subtitle}`}
      accessibilityHint={t('profiles.edit')}
      onPress={onPress}
      style={[styles.row, { borderColor: colors.border, backgroundColor: colors.surface }]}
    >
      <Avatar name={profile.name} size={48} />
      <View style={styles.rowText}>
        <Text weight="semibold" numberOfLines={1}>
          {profile.name}
        </Text>
        <Text variant="small" tone="secondary" numberOfLines={1}>
          {subtitle}
        </Text>
      </View>
      {profile.relation === 'self' ? <Badge tone="neutral" icon={UserRound} label={t('profiles.you')} /> : null}
    </PressableScale>
  );
}

export default function FamilyScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { isOffline } = useNetwork();
  const { data, isPending, isError, refetch } = useProfiles();
  const { profile: activeProfile } = useActiveProfile();

  const renderBody = () => {
    if (data) {
      return (
        <>
          {data.map((profile, index) => (
            <Reveal key={profile.id} index={index}>
              <ProfileRow
                profile={profile}
                onPress={() => router.push({ pathname: '/profile-form', params: { id: profile.id } })}
              />
            </Reveal>
          ))}
          {data.length <= 1 ? (
            <Card>
              <EmptyState
                icon={Users}
                title={t('profiles.emptyTitle')}
                message={t('profiles.emptyMessage')}
              />
            </Card>
          ) : null}
        </>
      );
    }
    if (isOffline) {
      return (
        <ErrorState offline title={t('profiles.offlineTitle')} message={t('profiles.offlineMessage')} />
      );
    }
    if (isPending) {
      return (
        <View accessibilityLabel={t('common.loading')} accessibilityLiveRegion="polite" style={styles.list}>
          <SkeletonRow />
          <SkeletonRow />
        </View>
      );
    }
    if (isError) {
      return (
        <ErrorState
          title={t('profiles.loadErrorTitle')}
          message={t('profiles.loadErrorMessage')}
          onRetry={() => void refetch()}
        />
      );
    }
    return null;
  };

  return (
    <Screen
      languageButton={false}
      header={
        <ScreenHeader
          title={t('profiles.title')}
          backLabel={t('common.back')}
          onBack={() => router.back()}
        />
      }
    >
      <Text tone="secondary">{t('profiles.subtitle')}</Text>
      <View style={styles.list}>{renderBody()}</View>
      {activeProfile ? <ShareCard profileId={activeProfile.id} profileName={activeProfile.name} /> : null}
      <Button
        label={t('profiles.add')}
        icon={Plus}
        size="lg"
        disabled={!data}
        onPress={() => router.push('/profile-form')}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: {
    gap: spacing.md,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.card,
    borderWidth: 1,
  },
  rowText: {
    flex: 1,
  },
});
