import { Redirect, Tabs, useRouter } from 'expo-router';
import {
  CalendarClock,
  ClipboardList,
  House,
  Menu,
  Ticket,
  type LucideIcon,
} from 'lucide-react-native';
import { useTranslation } from 'react-i18next';

import { Button, EmptyState, Screen, SkeletonCard } from '@/components/ui';
import { useMyClinic } from '@/features/clinic/useMyClinic';
import { useSession } from '@/stores/session';
import { ICON_STROKE, fontSizes, iconSizes, touchTarget } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

type TabDefinition = { name: string; labelKey: string; icon: LucideIcon };

const TABS: TabDefinition[] = [
  { name: 'dashboard', labelKey: 'clinic.dashboard', icon: House },
  { name: 'queue', labelKey: 'clinic.queue', icon: Ticket },
  { name: 'patients', labelKey: 'clinic.patients', icon: CalendarClock },
  { name: 'plans', labelKey: 'clinic.plans', icon: ClipboardList },
  { name: 'more', labelKey: 'nav.more', icon: Menu },
];

const HIDDEN = ['setup', 'prices', 'analytics', 'tooth-chart', 'visit-form', 'plan-builder'];

export default function ClinicLayout() {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors } = useTheme();
  const status = useSession((state) => state.status);
  const { gate, isPending } = useMyClinic();

  if (status !== 'ready') {
    return <Redirect href="/" />;
  }
  if (isPending) {
    return (
      <Screen>
        <SkeletonCard />
      </Screen>
    );
  }
  if (gate !== 'verified') {
    return (
      <Screen>
        <EmptyState
          title={t(gate === 'pending' ? 'clinic.pendingTitle' : 'clinic.professionalTitle')}
          message={t(gate === 'pending' ? 'clinic.pendingMessage' : 'clinic.professionalSubtitle')}
        />
        <Button label={t('clinic.registerProfessional')} onPress={() => router.push('/professional')} />
        <Button label={t('clinic.clinics')} variant="ghost" onPress={() => router.push('/clinics')} />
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
      {HIDDEN.map((name) => (
        <Tabs.Screen key={name} name={name} options={{ href: null, tabBarStyle: { display: 'none' } }} />
      ))}
    </Tabs>
  );
}
