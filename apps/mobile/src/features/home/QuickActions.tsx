import { FileText, HeartPulse, Pill, ScanLine, Siren, Ticket, type LucideIcon } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Icon, PressableScale, Text } from '@/components/ui';
import type { Tone } from '@/theme/tone';
import { radius, spacing, touchTarget } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

type Action = {
  key: string;
  icon: LucideIcon;
  tone: Tone;
  route: '/scan' | '/medicine-form' | '/vitals' | '/records' | '/emergency' | '/token';
};

const ACTIONS: Action[] = [
  { key: 'scan', icon: ScanLine, tone: 'brand', route: '/scan' },
  { key: 'addMedicine', icon: Pill, tone: 'brand', route: '/medicine-form' },
  { key: 'vitals', icon: HeartPulse, tone: 'brand', route: '/vitals' },
  { key: 'records', icon: FileText, tone: 'brand', route: '/records' },
  { key: 'token', icon: Ticket, tone: 'brand', route: '/token' },
  { key: 'emergency', icon: Siren, tone: 'danger', route: '/emergency' },
];

export function QuickActions() {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors } = useTheme();

  return (
    <View style={styles.grid}>
      {ACTIONS.map((action) => (
        <View key={action.key} style={styles.cell}>
          <PressableScale
            haptic
            accessibilityRole="button"
            accessibilityLabel={t(`home.quick.${action.key}`)}
            onPress={() => router.push(action.route)}
            style={[
              styles.tile,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <View style={[styles.iconWrap, { backgroundColor: colors.primarySoft }]}>
              <Icon icon={action.icon} tone={action.tone} />
            </View>
            <Text variant="small" weight="semibold" style={styles.label}>
              {t(`home.quick.${action.key}`)}
            </Text>
          </PressableScale>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  cell: { flexBasis: '47%', flexGrow: 1 },
  tile: {
    minHeight: touchTarget * 1.5,
    padding: spacing.md,
    borderRadius: radius.card,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  iconWrap: {
    width: 44,
    height: 44,
    borderRadius: radius.input,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: { textAlign: 'center' },
});
