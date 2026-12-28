import { zodResolver } from '@hookform/resolvers/zod';
import { CircleCheck, Pencil, Trash2 } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Badge, Button, Card, Checkbox, Text } from '@/components/ui';
import { MedicineFields } from '@/features/medicines/MedicineFields';
import { VerificationBadge } from '@/features/medicines/VerificationBadge';
import {
  medicineFormSchema,
  toMedicinePayload,
  type ConfirmableField,
  type MedicineFormValues,
  type MedicinePayload,
} from '@/features/medicines/schema';
import { radius, spacing } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

import {
  allFieldsConfirmed,
  relevantReviewFields,
  reviewFieldValue,
  toReviewFormValues,
  writtenOnPaper,
  type ExtractedItem,
} from './schema';

const FIELD_LABEL_KEYS: Record<ConfirmableField, string> = {
  name: 'medicines.form.name',
  strength: 'medicines.form.strength',
  frequency: 'medicines.form.frequency',
  timing: 'medicines.form.timing',
  duration_days: 'medicines.form.duration',
  times: 'medicines.form.timesTitle',
  interval_hours: 'medicines.form.interval',
  weekday: 'medicines.form.weekday',
};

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
  const values = useWatch({ control }) as MedicineFormValues;
  const [confirmedValues, setConfirmedValues] = useState<
    Partial<Record<ConfirmableField, string>>
  >({});
  const [fieldsError, setFieldsError] = useState(false);
  const fields = relevantReviewFields(values);
  const everyFieldConfirmed = allFieldsConfirmed(values, confirmedValues);

  useEffect(() => {
    setValue('confirmed', everyFieldConfirmed, { shouldValidate: false });
  }, [everyFieldConfirmed, setValue]);

  const paper = writtenOnPaper(item);
  const unclear = item.name === null || item.strength === null || item.frequency === null;
  const confidenceTone = item.confidence === 'high' ? 'success' : 'warning';

  const displayValue = (field: ConfirmableField): string => {
    const raw = reviewFieldValue(field, values);
    if (raw === '') {
      return t('scan.review.fieldEmpty');
    }
    if (field === 'frequency') {
      return t(`medicines.frequency.${raw}`);
    }
    if (field === 'timing') {
      return t(`medicines.timing.${raw}`);
    }
    if (field === 'weekday') {
      return t(`medicines.weekday.${raw}`);
    }
    if (field === 'interval_hours') {
      return t('medicines.hoursShort', { count: Number(raw) });
    }
    return raw;
  };

  const toggleField = (field: ConfirmableField, checked: boolean) => {
    setFieldsError(false);
    setConfirmedValues((current) => {
      const next = { ...current };
      if (checked) {
        next[field] = reviewFieldValue(field, values);
      } else {
        delete next[field];
      }
      return next;
    });
  };

  const submit = () => {
    if (!everyFieldConfirmed) {
      setFieldsError(true);
      return;
    }
    void handleSubmit((formValues) =>
      onConfirm({ ...toMedicinePayload(formValues), confirmed_fields: fields }),
    )();
  };

  return (
    <Card>
      <View style={styles.header}>
        <Text variant="heading" weight="semibold" accessibilityRole="header" style={styles.flex}>
          {t('scan.review.medicineNumber', { number })}
        </Text>
        <View style={styles.badges}>
          <VerificationBadge source="ai" verificationStatus="unverified" />
          {confirmed ? (
            <Badge tone="success" label={t('scan.review.confirmed')} />
          ) : (
            <Badge tone={confidenceTone} label={t(`scan.review.confidence.${item.confidence}`)} />
          )}
        </View>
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
          <View style={styles.confirm}>
            <Text weight="semibold">{t('scan.review.confirmEachField')}</Text>
            {fields.map((field) => (
              <Checkbox
                key={field}
                label={t('scan.review.confirmField', {
                  field: t(FIELD_LABEL_KEYS[field]),
                  value: displayValue(field),
                })}
                checked={confirmedValues[field] === reviewFieldValue(field, values)}
                onChange={(checked) => toggleField(field, checked)}
              />
            ))}
            {fieldsError ? (
              <Text variant="small" style={{ color: colors.danger }} accessibilityLiveRegion="polite">
                {t('scan.review.fieldsRequired')}
              </Text>
            ) : null}
          </View>
          <Button
            label={t('scan.review.confirmMedicine')}
            icon={CircleCheck}
            onPress={submit}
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
  badges: { alignItems: 'flex-end', gap: spacing.xs },
  paper: { padding: spacing.md, borderRadius: radius.input, gap: spacing.xs },
  fields: { gap: spacing.lg },
  locked: { opacity: 0.7 },
  confirm: { gap: spacing.xs },
});
