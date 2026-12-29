import { Redirect, Tabs } from 'expo-router';
import { Building2, FolderOpen, House, Menu, Pill, type LucideIcon } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';

import { FollowupSync } from '@/features/followups/FollowupSync';
import { ReminderSync } from '@/features/medicines/ReminderSync';
import { useSession } from '@/stores/session';
import { ICON_STROKE, fontSizes, iconSizes, touchTarget } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

type TabDefinition = { name: string; labelKey: string; icon: LucideIcon };

const TABS: TabDefinition[] = [
  { name: 'home', labelKey: 'nav.home', icon: House },
  { name: 'records', labelKey: 'nav.records', icon: FolderOpen },
  { name: 'medicines', labelKey: 'nav.medicines', icon: Pill },
  { name: 'clinics', labelKey: 'nav.clinics', icon: Building2 },
  { name: 'settings', labelKey: 'nav.more', icon: Menu },
];

const HIDDEN = [
  'token',
  'professional',
  'clinic',
  'appointments',
  'account',
  'caregivers',
  'consents',
  'document',
  'family',
  'followup',
  'medicine-form',
  'medicine',
  'profile-form',
  'review',
  'scan',
  'shared',
  'timeline',
  'trends',
  'vitals',
  'medicine-safety',
  'donors',
  'aid',
];

export default function PatientLayout() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const status = useSession((state) => state.status);

  if (status !== 'ready') {
    return <Redirect href="/" />;
  }

  return (
    <>
      <ReminderSync />
      <FollowupSync />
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
          <Tabs.Screen
            key={name}
            name={name}
            options={{ href: null, tabBarStyle: { display: 'none' } }}
          />
        ))}
      </Tabs>
    </>
  );
}
