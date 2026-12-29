import { Redirect, Tabs, useRouter } from 'expo-router';
import { ClipboardList, GraduationCap, LayoutDashboard, Menu, Target, type LucideIcon } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';

import { Button, EmptyState, Screen, SkeletonCard } from '@/components/ui';
import { useMyProfessional } from '@/features/clinic/api';
import { professionalGate } from '@/features/clinic/schema';
import { useStudentMe } from '@/features/student/api';
import { useSession } from '@/stores/session';
import { ICON_STROKE, fontSizes, iconSizes, touchTarget } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

const TABS: { name: string; labelKey: string; icon: LucideIcon }[] = [
  { name: 'student-dashboard', labelKey: 'student.dashboard', icon: LayoutDashboard },
  { name: 'student-cases', labelKey: 'student.cases', icon: ClipboardList },
  { name: 'student-quota', labelKey: 'student.quota', icon: Target },
  { name: 'student-more', labelKey: 'nav.more', icon: Menu },
];

export default function StudentLayout() {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors } = useTheme();
  const status = useSession((state) => state.status);
  const me = useStudentMe();
  const professional = useMyProfessional();
  const isSupervisor =
    professionalGate(professional.data) === 'verified' && professional.data?.type === 'supervisor';

  if (status !== 'ready') return <Redirect href="/" />;
  if (me.isPending || professional.isPending) {
    return (
      <Screen>
        <SkeletonCard />
      </Screen>
    );
  }
  if (!me.data && !isSupervisor) {
    return (
      <Screen>
        <EmptyState icon={GraduationCap} title={t('student.registerTitle')} message={t('student.registerSubtitle')} />
        <Button label={t('student.registerTitle')} size="lg" onPress={() => router.push('/student-register')} />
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
        tabBarStyle: { backgroundColor: colors.surface, borderTopColor: colors.border, minHeight: touchTarget + 16 },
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
            tabBarIcon: ({ color }) => <tab.icon color={color} size={iconSizes.md} strokeWidth={ICON_STROKE} />,
          }}
        />
      ))}
      {['student-approvals', 'student-matches', 'student-case-form', 'student-register'].map((name) => (
        <Tabs.Screen key={name} name={name} options={{ href: null, tabBarStyle: { display: 'none' } }} />
      ))}
    </Tabs>
  );
}
