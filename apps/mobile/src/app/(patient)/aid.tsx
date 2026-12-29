import { HandHeart } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Linking, StyleSheet, View } from 'react-native';

import { Button, Card, Input, Screen, ScreenHeader, Text } from '@/components/ui';
import { QueryState } from '@/features/clinic/QueryState';
import { useAid } from '@/features/network/api';
import { filterAid } from '@/features/network/schema';
import { spacing } from '@/theme/tokens';

export default function AidScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [city, setCity] = useState('');
  const [openId, setOpenId] = useState<string | null>(null);
  const aid = useAid(query, city);
  const programs = filterAid(aid.data ?? [], query, city);

  return (
    <Screen header={<ScreenHeader title={t('network.aidTitle')} backLabel={t('common.back')} onBack={() => router.back()} />}>
      <Text tone="secondary">{t('network.aidSubtitle')}</Text>
      <Input label={t('network.searchAid')} value={query} onChangeText={setQuery} />
      <Input label={t('network.city')} value={city} onChangeText={setCity} />
      <QueryState
        isPending={aid.isPending}
        isError={aid.isError}
        isEmpty={programs.length === 0}
        emptyTitle={t('network.noAidTitle')}
        emptyMessage={t('network.noAidMessage')}
        emptyIcon={HandHeart}
        onRetry={() => void aid.refetch()}
      >
        <View style={styles.section}>
          {programs.map((program, index) => {
            const id = program.id ?? `${program.name}-${index}`;
            const open = openId === id;
            const documents = Array.isArray(program.documents)
              ? program.documents.join(', ')
              : program.documents;
            return (
              <Card key={id}>
                <Text variant="heading" weight="semibold">
                  {program.name}
                </Text>
                {program.city ? <Text tone="secondary">{program.city}</Text> : null}
                {program.description ? <Text tone="secondary">{program.description}</Text> : null}
                <Button
                  label={open ? t('common.back') : t('network.aidTitle')}
                  variant="ghost"
                  onPress={() => setOpenId(open ? null : id)}
                />
                {open ? (
                  <View style={styles.section}>
                    {program.eligibility ? (
                      <Text>{`${t('network.eligibility')}: ${program.eligibility}`}</Text>
                    ) : null}
                    {documents ? <Text>{`${t('network.documentsNeeded')}: ${documents}`}</Text> : null}
                    {program.contact ? <Text>{`${t('network.contact')}: ${program.contact}`}</Text> : null}
                    {program.verified_on ? (
                      <Text tone="secondary">
                        {t('network.verifiedOn', { date: program.verified_on.slice(0, 10) })}
                      </Text>
                    ) : null}
                    {program.source_url ? (
                      <Button
                        label={t('network.source')}
                        variant="secondary"
                        onPress={() => void Linking.openURL(program.source_url ?? '')}
                      />
                    ) : null}
                  </View>
                ) : null}
              </Card>
            );
          })}
        </View>
      </QueryState>
    </Screen>
  );
}

const styles = StyleSheet.create({ section: { gap: spacing.md } });
