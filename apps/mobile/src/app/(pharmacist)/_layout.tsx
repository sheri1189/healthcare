import { Redirect, Tabs, useRouter } from 'expo-router';
import { ClipboardList, History, Menu, type LucideIcon } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';

import { Button, EmptyState, Screen, SkeletonCard } from '@/components/ui';
import { useMyProfessional } from '@/features/clinic/api';
import { professionalGate } from '@/features/clinic/schema';
import { useSession } from '@/stores/session';
import { ICON_STROKE, fontSizes, iconSizes, touchTarget } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

type TabDefinition = { name: string; labelKey: string; icon: LucideIcon };

const TABS: TabDefinition[] = [
  { name: 'review-queue', labelKey: 'network.queue', icon: ClipboardList },
  { name: 'review-history', labelKey: 'network.history', icon: History },
  { name: 'pharmacist-more', labelKey: 'nav.more', icon: Menu },
];

export default function PharmacistLayout() {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors } = useTheme();
  const status = useSession((state) => state.status);
  const mine = useMyProfessional();
  const gate = professionalGate(mine.data);
  const verifiedPharmacist = gate === 'verified' && mine.data?.type === 'pharmacist';

  if (status !== 'ready') {
    return <Redirect href="/" />;
  }
  if (mine.isPending) {
    return (
      <Screen>
        <SkeletonCard />
      </Screen>
    );
  }
  if (!verifiedPharmacist) {
    return (
      <Screen>
        <EmptyState
          title={t(gate === 'pending' ? 'clinic.pendingTitle' : 'network.pharmacistArea')}
          message={t(gate === 'pending' ? 'clinic.pendingMessage' : 'clinic.professionalSubtitle')}
        />
        <Button label={t('network.registerPharmacist')} onPress={() => router.push('/professional')} />
        <Button label={t('nav.home')} variant="ghost" onPress={() => router.push('/home')} />
      </Screen>
    );
  }

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textSecondary,
        tabBarHideOnKeyboard: true,
        tabBarLabelStyle: { fontSize: fontSizes.xs, fontWeight: '600' },
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
          minHeight: touchTarget + 16,
        },
        sceneStyle: { backgroundColor: colors.background },
      }}
    >
      {TABS.map((tab) => (
        <Tabs.Screen
          key={tab.name}
          name={tab.name}
          options={{
            title: t(tab.labelKey),
            tabBarAccessibilityLabel: t(tab.labelKey),
            tabBarIcon: ({ color }) => (
              <tab.icon color={color} size={iconSizes.md} strokeWidth={ICON_STROKE} />
            ),
          }}
        />
      ))}
      <Tabs.Screen
        name="review-detail"
        options={{ href: null, tabBarStyle: { display: 'none' } }}
      />
    </Tabs>
  );
}
