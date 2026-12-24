import { zodResolver } from '@hookform/resolvers/zod';
import { CircleCheck, Pencil, Trash2 } from 'lucide-react-native';
import { Controller, useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Badge, Button, Card, Checkbox, Text } from '@/components/ui';
import { MedicineFields } from '@/features/medicines/MedicineFields';
import {
  medicineFormSchema,
  toMedicinePayload,
  type MedicineFormValues,
  type MedicinePayload,
} from '@/features/medicines/schema';
import { radius, spacing } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

import { toReviewFormValues, writtenOnPaper, type ExtractedItem } from './schema';

type Props = {
  item: ExtractedItem;
  number: number;
  confirmed: boolean;
  onConfirm: (payload: MedicinePayload) => void;
  onEdit: () => void;
  onRemove: () => void;
};

export function ReviewCard({ item, number, confirmed, onConfirm, onEdit, onRemove }: Props) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { control, handleSubmit, setValue } = useForm<MedicineFormValues>({
    resolver: zodResolver(medicineFormSchema),
    mode: 'onBlur',
    defaultValues: toReviewFormValues(item),
  });

  const paper = writtenOnPaper(item);
  const unclear = item.name === null || item.strength === null || item.frequency === null;
  const confidenceTone = item.confidence === 'high' ? 'success' : 'warning';

  const submit = handleSubmit((values) => onConfirm(toMedicinePayload(values)));

  return (
    <Card>
      <View style={styles.header}>
        <Text variant="heading" weight="semibold" accessibilityRole="header" style={styles.flex}>
          {t('scan.review.medicineNumber', { number })}
        </Text>
        {confirmed ? (
          <Badge tone="success" label={t('scan.review.confirmed')} />
        ) : (
          <Badge tone={confidenceTone} label={t(`scan.review.confidence.${item.confidence}`)} />
        )}
      </View>
      <View style={[styles.paper, { backgroundColor: colors.primarySoft }]}>
        <Text variant="caption" tone="secondary">
          {t('scan.review.writtenOnPaper')}
        </Text>
        <Text>{item.raw_text}</Text>
        {paper ? (
          <Text variant="small" tone="secondary">
            {t('scan.review.howOften', { text: paper })}
          </Text>
        ) : null}
      </View>
      {unclear ? (
        <Text variant="small" style={{ color: colors.warning }}>
          {t('scan.review.unclear')}
        </Text>
      ) : null}
      <View pointerEvents={confirmed ? 'none' : 'auto'} style={[styles.fields, confirmed && styles.locked]}>
        <MedicineFields control={control} setValue={setValue} />
      </View>
      {confirmed ? (
        <Button label={t('scan.review.edit')} icon={Pencil} variant="outline" onPress={onEdit} />
      ) : (
        <>
          <Controller
            control={control}
            name="confirmed"
            render={({ field, fieldState }) => (
              <View style={styles.confirm}>
                <Checkbox
                  label={t('scan.review.checked')}
                  checked={field.value}
                  onChange={field.onChange}
                />
                {fieldState.error?.message ? (
                  <Text variant="small" style={{ color: colors.danger }}>
                    {t(fieldState.error.message)}
                  </Text>
                ) : null}
              </View>
            )}
          />
          <Button
            label={t('scan.review.confirmMedicine')}
            icon={CircleCheck}
            onPress={() => void submit()}
          />
          <Button
            label={t('scan.review.remove')}
            icon={Trash2}
            variant="ghost"
            onPress={onRemove}
          />
        </>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  paper: { padding: spacing.md, borderRadius: radius.input, gap: spacing.xs },
  fields: { gap: spacing.lg },
  locked: { opacity: 0.7 },
  confirm: { gap: spacing.xs },
});
