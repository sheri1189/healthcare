import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { changeLanguage } from '@/i18n';
import type { Language } from '@/i18n/languages';
import { useSettings } from '@/stores/settings';
import { spacing } from '@/theme/tokens';

import { LanguagePicker } from './LanguagePicker';
import { Text } from './Text';

export type LanguageSwitcherProps = {
  onChanged?: (language: Language) => void;
};

export function LanguageSwitcher({ onChanged }: LanguageSwitcherProps) {
  const { t } = useTranslation();
  const language = useSettings((state) => state.language);
  const detected = useSettings((state) => state.detectedLanguage);
  const [busy, setBusy] = useState(false);

  const select = async (next: Language) => {
    if (busy || next === language) {
      return;
    }
    setBusy(true);
    try {
      await changeLanguage(next);
      onChanged?.(next);
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.container}>
      <LanguagePicker value={language} detected={detected} onSelect={(next) => void select(next)} />
      <Text variant="caption" tone="secondary">
        {t('language.reloadNote')}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: spacing.md,
  },
});
