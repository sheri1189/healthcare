import { zodResolver } from '@hookform/resolvers/zod';
import { Droplet, Phone, Save, Trash2, User, UserRound } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { Controller, useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import {
  Button,
  Card,
  Checkbox,
  Input,
  Reveal,
  Screen,
  ScreenHeader,
  Select,
  Text,
  useToast,
} from '@/components/ui';
import {
  CARD_FIELDS,
  cardFormSchema,
  emptyCard,
  type CardField,
  type EmergencyCard,
} from '@/features/emergency/schema';
import { FillFromProfile } from '@/features/emergency/FillFromProfile';
import { useEmergencyCard } from '@/features/emergency/store';
import { BLOOD_GROUPS } from '@/features/profiles/schema';
import { useSession } from '@/stores/session';
import { spacing } from '@/theme/tokens';

export default function EmergencyCardEditor() {
  const { t } = useTranslation();
  const router = useRouter();
  const toast = useToast();
  const saved = useEmergencyCard((state) => state.card);
  const save = useEmergencyCard((state) => state.save);
  const clear = useEmergencyCard((state) => state.clear);
  const signedIn = useSession((state) => state.status === 'ready');

  const {
    control,
    handleSubmit,
    getValues,
    setValue,
    formState: { errors },
  } = useForm<EmergencyCard>({
    resolver: zodResolver(cardFormSchema),
    mode: 'onBlur',
    defaultValues: saved ?? emptyCard,
  });

  const onSubmit = handleSubmit((card) => {
    save({
      values: Object.fromEntries(
        CARD_FIELDS.map((field) => [field, card.values[field].trim()]),
      ) as EmergencyCard['values'],
      included: card.included,
    });
    toast.show(t('emergencyCard.saved'), 'success');
    router.back();
  });

  const onDelete = () => {
    clear();
    toast.show(t('emergencyCard.deleted'), 'success');
    router.back();
  };

  const errorOf = (field: CardField): string | undefined => {
    const message = errors.values?.[field]?.message;
    return message ? t(message) : undefined;
  };

  const include = (field: CardField) => (
    <Controller
      control={control}
      name={`included.${field}`}
      render={({ field: control }) => (
        <Checkbox
          label={t('emergencyCard.include')}
          checked={control.value}
          onChange={control.onChange}
        />
      )}
    />
  );

  const textField = (
    field: CardField,
    props: { icon?: typeof User; keyboardType?: 'phone-pad' | 'default'; multiline?: boolean },
  ) => (
    <View style={styles.field}>
      <Controller
        control={control}
        name={`values.${field}`}
        render={({ field: control }) => (
          <Input
            label={t(`emergencyCard.fields.${field}`)}
            placeholder={t(`emergencyCard.placeholders.${field}`)}
            leadingIcon={props.icon}
            value={control.value}
            onChangeText={control.onChange}
            onBlur={control.onBlur}
            keyboardType={props.keyboardType}
            multiline={props.multiline}
            error={errorOf(field)}
          />
        )}
      />
      {include(field)}
    </View>
  );

  return (
    <Screen
      languageButton={false}
      header={
        <ScreenHeader
          title={t('emergencyCard.editTitle')}
          backLabel={t('common.back')}
          onBack={() => router.back()}
        />
      }
    >
      <Text tone="secondary">{t('emergencyCard.editHint')}</Text>
      {signedIn ? (
        <FillFromProfile
          current={getValues('values')}
          onFill={(values) => setValue('values', values, { shouldValidate: false })}
        />
      ) : null}
      <Reveal index={0}>
        <Card>
          {textField('name', { icon: UserRound })}
          <View style={styles.field}>
            <Controller
              control={control}
              name="values.bloodGroup"
              render={({ field }) => (
                <Select
                  label={t('emergencyCard.fields.bloodGroup')}
                  placeholder={t('emergencyCard.placeholders.bloodGroup')}
                  value={field.value === '' ? null : field.value}
                  options={BLOOD_GROUPS.map((group) => ({ value: group, label: group }))}
                  onChange={field.onChange}
                />
              )}
            />
            {include('bloodGroup')}
          </View>
          {textField('allergies', { icon: Droplet })}
          {textField('conditions', {})}
        </Card>
      </Reveal>
      <Reveal index={1}>
        <Card>
          {textField('contactName', { icon: User })}
          {textField('contactPhone', { icon: Phone, keyboardType: 'phone-pad' })}
          {textField('notes', { multiline: true })}
        </Card>
      </Reveal>
      <Text variant="small" tone="secondary">
        {t('emergencyCard.privacyNote')}
      </Text>
      <Button label={t('emergencyCard.save')} icon={Save} size="lg" onPress={() => void onSubmit()} />
      {saved ? (
        <Button label={t('emergencyCard.delete')} icon={Trash2} variant="outline" onPress={onDelete} />
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  field: { gap: spacing.sm },
});
