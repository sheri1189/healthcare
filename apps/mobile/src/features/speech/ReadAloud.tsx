import * as Speech from 'expo-speech';
import { Square, Volume2, VolumeX } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Button, Card, Text } from '@/components/ui';
import type { MedicineItem } from '@/features/medicines/schema';
import { LANGUAGE_INFO, isLanguage, type Language } from '@/i18n/languages';
import { spacing } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

import { SPEECH_LOCALES, buildSpokenText, voiceMatches } from './spoken';

type Availability = 'checking' | 'available' | 'unavailable';

type Props = {
  item: MedicineItem;
};

export function ReadAloud({ item }: Props) {
  const { t, i18n } = useTranslation();
  const { colors } = useTheme();
  const language: Language = isLanguage(i18n.language) ? i18n.language : 'en';
  const [availability, setAvailability] = useState<Availability>('checking');
  const [speaking, setSpeaking] = useState(false);
  const text = buildSpokenText(item, t);

  useEffect(() => {
    let active = true;
    void Speech.getAvailableVoicesAsync()
      .then((voices) => {
        if (active) {
          setAvailability(
            voices.some((voice) => voiceMatches(voice.language, language))
              ? 'available'
              : 'unavailable',
          );
        }
      })
      .catch(() => {
        if (active) {
          setAvailability('unavailable');
        }
      });
    return () => {
      active = false;
      void Speech.stop();
    };
  }, [language]);

  const play = () => {
    setSpeaking(true);
    Speech.speak(text, {
      language: SPEECH_LOCALES[language],
      onDone: () => setSpeaking(false),
      onStopped: () => setSpeaking(false),
      onError: () => {
        setSpeaking(false);
        setAvailability('unavailable');
      },
    });
  };

  const stop = () => {
    void Speech.stop();
    setSpeaking(false);
  };

  return (
    <Card>
      <Text variant="heading" weight="semibold" accessibilityRole="header">
        {t('speech.title')}
      </Text>
      <Text variant="heading" style={styles.large} accessibilityLabel={text}>
        {text}
      </Text>
      {availability === 'unavailable' ? (
        <View style={styles.notice} accessibilityLiveRegion="polite">
          <VolumeX size={20} color={colors.warning} />
          <Text variant="small" style={[styles.flex, { color: colors.warning }]}>
            {t('speech.noVoice', { language: LANGUAGE_INFO[language].nativeName })}
          </Text>
        </View>
      ) : (
        <Button
          label={speaking ? t('speech.stop') : t('speech.play')}
          icon={speaking ? Square : Volume2}
          size="lg"
          loading={availability === 'checking'}
          onPress={speaking ? stop : play}
        />
      )}
      <Text variant="caption" tone="secondary">
        {t('speech.note')}
      </Text>
    </Card>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  large: { lineHeight: 34 },
  notice: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
});
