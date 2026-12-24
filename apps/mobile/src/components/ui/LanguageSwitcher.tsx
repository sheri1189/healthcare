import { Check } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { changeLanguage, LANGUAGE_NAMES } from '@/i18n';
import { useSettings, LANGUAGES, type Language } from '@/stores/settings';
import { radius, spacing, touchTarget } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

import { Text } from './Text';

export type LanguageSwitcherProps = {
  onChanged?: (language: Language) => void;
};

export function LanguageSwitcher({ onChanged }: LanguageSwitcherProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const current = useSettings((state) => state.language);
  const [busy, setBusy] = useState(false);

  const select = async (language: Language) => {
    if (busy || language === current) {
      return;
    }
    setBusy(true);
    try {
      await changeLanguage(language);
      onChanged?.(language);
    } finally {
      setBusy(false);
    }
  };

  return (
    <View accessibilityRole="radiogroup" style={styles.group}>
      {LANGUAGES.map((language) => {
        const active = language === current;
        return (
          <Pressable
            key={language}
            accessibilityRole="radio"
            accessibilityLabel={LANGUAGE_NAMES[language]}
            accessibilityState={{ checked: active, disabled: busy }}
            onPress={() => void select(language)}
            style={[
              styles.pill,
              {
                borderColor: active ? colors.primary : colors.border,
                backgroundColor: active ? colors.primarySoft : colors.surface,
              },
            ]}
          >
            {active ? <Check size={18} color={colors.primary} /> : null}
            <Text weight={active ? 'bold' : 'regular'}>{LANGUAGE_NAMES[language]}</Text>
          </Pressable>
        );
      })}
      <Text variant="caption" tone="secondary" style={styles.note}>
        {t('language.reloadNote')}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  group: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  pill: {
    minHeight: touchTarget,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    borderWidth: 1.5,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.lg,
  },
  note: {
    width: '100%',
  },
});
