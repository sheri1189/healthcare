import { Plus, Tag } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Button, Card, Input, ListRow, Screen, ScreenHeader, Text, useToast } from '@/components/ui';
import { useClinic, useDeletePrice, useSavePrice } from '@/features/clinic/api';
import { QueryState } from '@/features/clinic/QueryState';
import { useMyClinic } from '@/features/clinic/useMyClinic';
import { spacing } from '@/theme/tokens';

export default function PricesScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const toast = useToast();
  const { clinic } = useMyClinic();
  const detail = useClinic(clinic?.id);
  const save = useSavePrice();
  const remove = useDeletePrice();
  const [name, setName] = useState('');
  const [amount, setAmount] = useState('');
  const prices = detail.data?.prices ?? clinic?.prices ?? [];

  const onAdd = async () => {
    if (!clinic || !name.trim()) return;
    try {
      await save.mutateAsync({ clinicId: clinic.id, name: name.trim(), amount: Number(amount) || 0 });
      toast.show(t('clinic.priceSaved'), 'success');
      setName('');
      setAmount('');
    } catch {
      toast.show(t('clinic.genericError'), 'danger');
    }
  };

  return (
    <Screen header={<ScreenHeader title={t('clinic.priceList')} backLabel={t('common.back')} onBack={() => router.back()} />}>
      <View style={styles.section}>
        {!clinic ? <Text tone="secondary">{t('clinic.noClinicMessage')}</Text> : null}
        <QueryState
          isPending={detail.isPending && Boolean(clinic)}
          isError={detail.isError}
          isEmpty={prices.length === 0}
          emptyIcon={Tag}
          emptyTitle={t('clinic.priceList')}
          onRetry={() => void detail.refetch()}
        >
          <Card padded={false}>
            {prices.map((price) => (
              <ListRow key={price.id} icon={Tag} title={price.name} subtitle={price.min_price != null ? `${price.min_price} - ${price.max_price ?? price.min_price}` : `${price.currency} ${price.amount}`} />
            ))}
          </Card>
          {clinic
            ? prices.map((price) => (
                <Button
                  key={`delete-${price.id}`}
                  label={`${t('clinic.delete')}: ${price.name}`}
                  variant="ghost"
                  loading={remove.isPending}
                  onPress={() => remove.mutate({ clinicId: clinic.id, id: price.id })}
                />
              ))
            : null}
        </QueryState>
        <Input label={t('clinic.priceName')} value={name} onChangeText={setName} />
        <Input label={t('clinic.amount')} value={amount} onChangeText={setAmount} keyboardType="number-pad" />
        <Button label={t('clinic.addPrice')} icon={Plus} loading={save.isPending} disabled={!clinic || !name.trim()} onPress={() => void onAdd()} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({ section: { gap: spacing.md } });
