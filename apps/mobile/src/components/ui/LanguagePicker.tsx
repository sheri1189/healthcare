import { Check, Search, SearchX, X } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { searchLanguages, type Language } from '@/i18n/languages';
import { spacing } from '@/theme/tokens';

import { EmptyState } from './EmptyState';
import { Icon } from './Icon';
import { IconButton } from './IconButton';
import { Input } from './Input';
import { ListRow } from './ListRow';
import { Reveal } from './Reveal';

export type LanguagePickerProps = {
  value: Language;
  onSelect: (language: Language) => void;
  detected?: Language;
};

export function LanguagePicker({ value, onSelect, detected }: LanguagePickerProps) {
  const { t } = useTranslation();
  const [query, setQuery] = useState('');
  const results = useMemo(() => searchLanguages(query), [query]);

  return (
    <View style={styles.container}>
      <Input
        label={t('language.searchLabel')}
        placeholder={t('language.searchPlaceholder')}
        value={query}
        onChangeText={setQuery}
        leadingIcon={Search}
        autoCapitalize="none"
        autoCorrect={false}
        returnKeyType="search"
        trailing={
          query.length > 0 ? (
            <IconButton icon={X} label={t('common.clear')} variant="plain" tone="secondary" onPress={() => setQuery('')} />
          ) : null
        }
      />
      {results.length === 0 ? (
        <EmptyState
          icon={SearchX}
          title={t('language.noResultsTitle')}
          message={t('language.noResultsMessage')}
        />
      ) : (
        <View style={styles.list}>
          {results.map((info, index) => {
            const selected = info.code === value;
            const isDetected = info.code === detected;
            return (
              <Reveal key={info.code} index={index}>
                <ListRow
                  title={info.nativeName}
                  subtitle={
                    isDetected
                      ? `${info.englishName} · ${t('language.detected')}`
                      : info.englishName
                  }
                  selected={selected}
                  trailing={
                    selected ? <Icon icon={Check} size="sm" tone="brand" /> : <View style={styles.spacer} />
                  }
                  onPress={() => onSelect(info.code)}
                />
              </Reveal>
            );
          })}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: spacing.lg,
  },
  list: {
    gap: spacing.xs,
  },
  spacer: {
    width: spacing.xl,
  },
});
