import { ChevronDown, UserPlus } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet } from 'react-native';

import {
  Avatar,
  BottomSheet,
  Icon,
  ListRow,
  PressableScale,
  Skeleton,
  Text,
} from '@/components/ui';
import { radius, spacing, touchTarget } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

import { useActiveProfile } from './activeProfile';

export function ProfileSwitcher() {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  const { data, profile, isPending, setActiveId } = useActiveProfile();

  if (isPending && !data) {
    return <Skeleton width={180} height={touchTarget} />;
  }
  if (!profile || !data) {
    return null;
  }

  const choose = (id: string) => {
    setActiveId(id);
    setOpen(false);
  };

  return (
    <>
      <PressableScale
        haptic
        accessibilityRole="button"
        accessibilityLabel={t('profiles.switcherLabel', { name: profile.name })}
        onPress={() => setOpen(true)}
        style={[styles.chip, { backgroundColor: colors.surface, borderColor: colors.border }]}
      >
        <Avatar name={profile.name} size={32} />
        <Text weight="semibold" numberOfLines={1} style={styles.name}>
          {profile.name}
        </Text>
        <Icon icon={ChevronDown} size="sm" tone="secondary" />
      </PressableScale>
      <BottomSheet
        visible={open}
        title={t('profiles.switcherTitle')}
        closeLabel={t('common.close')}
        onClose={() => setOpen(false)}
      >
        <ScrollView contentContainerStyle={styles.list}>
          {data.map((item) => (
            <ListRow
              key={item.id}
              title={item.name}
              subtitle={t(`profiles.relation.${item.relation}`)}
              selected={item.id === profile.id}
              onPress={() => choose(item.id)}
            />
          ))}
          <ListRow
            icon={UserPlus}
            title={t('profiles.add')}
            onPress={() => {
              setOpen(false);
              router.push('/profile-form');
            }}
          />
        </ScrollView>
      </BottomSheet>
    </>
  );
}

const styles = StyleSheet.create({
  chip: {
    minHeight: touchTarget,
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    borderWidth: 1,
    maxWidth: '100%',
  },
  name: {
    flexShrink: 1,
  },
  list: {
    gap: spacing.xs,
  },
});
