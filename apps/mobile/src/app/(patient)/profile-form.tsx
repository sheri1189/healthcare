import { zodResolver } from '@hookform/resolvers/zod';
import {
  CalendarDays,
  Droplets,
  HeartPulse,
  Phone,
  Save,
  Trash2,
  User,
  UserRound,
} from 'lucide-react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import {
  BottomSheet,
  Button,
  Card,
  ErrorState,
  Reveal,
  Screen,
  ScreenHeader,
  Select,
  SkeletonCard,
  Text,
  useToast,
} from '@/components/ui';
import { FormError } from '@/features/auth/FormError';
import { FormField } from '@/features/auth/FormField';
import { useDeleteProfile, useProfiles, useSaveProfile } from '@/features/profiles/api';
import {
  BLOOD_GROUPS,
  CREATABLE_RELATIONS,
  SEXES,
  emptyFormValues,
  profileFormSchema,
  toFormValues,
  toPayload,
  type Profile,
  type ProfileFormValues,
} from '@/features/profiles/schema';
import { ApiError } from '@/lib/api';

type FormProps = { profile: Profile | null };

function ProfileForm({ profile }: FormProps) {
  const { t } = useTranslation();
  const router = useRouter();
  const toast = useToast();
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const save = useSaveProfile(profile?.id);
  const remove = useDeleteProfile();
  const isSelf = profile?.relation === 'self';

  const {
    control,
    handleSubmit,
    formState: { isSubmitting },
  } = useForm<ProfileFormValues>({
    resolver: zodResolver(profileFormSchema),
    mode: 'onBlur',
    defaultValues: profile ? toFormValues(profile) : emptyFormValues,
  });

  const relationOptions = CREATABLE_RELATIONS.map((value) => ({
    value,
    label: t(`profiles.relation.${value}`),
  }));
  const bloodOptions = BLOOD_GROUPS.map((value) => ({ value, label: value }));
  const sexOptions = SEXES.map((value) => ({ value, label: t(`profiles.sex.${value}`) }));

  const failureMessage = (caught: unknown): string => {
    if (caught instanceof ApiError && caught.code === 'underage') {
      return t('profiles.errors.underage');
    }
    return t('profiles.saveError');
  };

  const onSubmit = handleSubmit(async (values) => {
    setError(null);
    try {
      await save.mutateAsync(toPayload(values, profile?.emergency_contacts));
      toast.show(t('profiles.saved'), 'success');
      router.back();
    } catch (caught) {
      setError(failureMessage(caught));
    }
  });

  const onRemove = async () => {
    if (!profile) {
      return;
    }
    try {
      await remove.mutateAsync(profile.id);
      setConfirmDelete(false);
      toast.show(t('profiles.removed'), 'success');
      router.back();
    } catch (caught) {
      setConfirmDelete(false);
      setError(failureMessage(caught));
    }
  };

  return (
    <>
      <Reveal index={0}>
        <Card>
          <FormField
            control={control}
            name="name"
            label={t('profiles.fields.name')}
            placeholder={t('profiles.placeholders.name')}
            leadingIcon={User}
            preset="name"
          />
          {isSelf ? null : (
            <Controller
              control={control}
              name="relation"
              render={({ field, fieldState }) => (
                <Select
                  label={t('profiles.fields.relation')}
                  placeholder={t('profiles.placeholders.select')}
                  value={field.value === 'self' ? null : field.value}
                  options={relationOptions}
                  onChange={field.onChange}
                  error={fieldState.error?.message ? t(fieldState.error.message) : undefined}
                />
              )}
            />
          )}
          <FormField
            control={control}
            name="birthDate"
            label={t('profiles.fields.birthDate')}
            placeholder={t('profiles.placeholders.birthDate')}
            leadingIcon={CalendarDays}
            keyboardType="numbers-and-punctuation"
            maxLength={10}
          />
          <Controller
            control={control}
            name="sex"
            render={({ field }) => (
              <Select
                label={t('profiles.fields.sex')}
                placeholder={t('profiles.placeholders.select')}
                value={field.value === '' ? null : field.value}
                options={sexOptions}
                onChange={field.onChange}
              />
            )}
          />
          <Controller
            control={control}
            name="bloodGroup"
            render={({ field }) => (
              <Select
                label={t('profiles.fields.bloodGroup')}
                placeholder={t('profiles.placeholders.select')}
                value={field.value === '' ? null : field.value}
                options={bloodOptions}
                onChange={field.onChange}
              />
            )}
          />
        </Card>
      </Reveal>

      <Reveal index={1}>
        <Card>
          <FormField
            control={control}
            name="allergies"
            label={t('profiles.fields.allergies')}
            placeholder={t('profiles.placeholders.allergies')}
            leadingIcon={Droplets}
            autoCapitalize="sentences"
          />
          <FormField
            control={control}
            name="conditions"
            label={t('profiles.fields.conditions')}
            placeholder={t('profiles.placeholders.conditions')}
            leadingIcon={HeartPulse}
            autoCapitalize="sentences"
          />
          <Text variant="caption" tone="secondary">
            {t('profiles.hints.list')}
          </Text>
          <Text variant="caption" tone="secondary">
            {t('profiles.hints.conditions')}
          </Text>
        </Card>
      </Reveal>

      <Reveal index={2}>
        <Card>
          <FormField
            control={control}
            name="contactName"
            label={t('profiles.fields.contactName')}
            placeholder={t('profiles.placeholders.contactName')}
            leadingIcon={UserRound}
            preset="name"
          />
          <FormField
            control={control}
            name="contactPhone"
            label={t('profiles.fields.contactPhone')}
            placeholder={t('profiles.placeholders.contactPhone')}
            leadingIcon={Phone}
            keyboardType="phone-pad"
            autoComplete="tel"
            textContentType="telephoneNumber"
          />
        </Card>
      </Reveal>

      {error ? <FormError message={error} /> : null}
      <Button
        label={isSubmitting ? t('profiles.saving') : t('profiles.save')}
        icon={Save}
        size="lg"
        loading={isSubmitting}
        onPress={() => void onSubmit()}
      />
      {profile && !isSelf ? (
        <Button
          label={t('profiles.delete')}
          icon={Trash2}
          variant="ghost"
          onPress={() => setConfirmDelete(true)}
        />
      ) : null}

      <BottomSheet
        visible={confirmDelete}
        title={t('profiles.deleteTitle')}
        closeLabel={t('common.close')}
        onClose={() => setConfirmDelete(false)}
      >
        <Text tone="secondary">{t('profiles.deleteMessage')}</Text>
        <Button
          label={t('profiles.deleteConfirm')}
          icon={Trash2}
          variant="danger"
          loading={remove.isPending}
          onPress={() => void onRemove()}
        />
        <Button label={t('common.cancel')} variant="ghost" onPress={() => setConfirmDelete(false)} />
      </BottomSheet>
    </>
  );
}

export default function ProfileFormScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { data, isPending, isError, refetch } = useProfiles();
  const profile = useMemo(() => data?.find((item) => item.id === id) ?? null, [data, id]);
  const editing = typeof id === 'string' && id.length > 0;

  const renderBody = () => {
    if (editing && !data) {
      if (isPending) {
        return <SkeletonCard />;
      }
      if (isError) {
        return (
          <ErrorState
            title={t('profiles.loadErrorTitle')}
            message={t('profiles.loadErrorMessage')}
            onRetry={() => void refetch()}
          />
        );
      }
    }
    if (editing && data && !profile) {
      return (
        <ErrorState title={t('profiles.loadErrorTitle')} message={t('profiles.loadErrorMessage')} />
      );
    }
    return <ProfileForm key={profile?.id ?? 'new'} profile={profile} />;
  };

  return (
    <Screen
      languageButton={false}
      header={
        <ScreenHeader
          title={editing ? t('profiles.editTitle') : t('profiles.newTitle')}
          backLabel={t('common.back')}
          onBack={() => router.back()}
        />
      }
    >
      {renderBody()}
    </Screen>
  );
}
