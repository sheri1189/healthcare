import { Ban, Pencil, Trash2 } from 'lucide-react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import {
  Badge,
  BottomSheet,
  Button,
  Card,
  ErrorState,
  Reveal,
  Screen,
  ScreenHeader,
  SectionHeader,
  SkeletonCard,
  Text,
  useToast,
} from '@/components/ui';
import type { BadgeTone } from '@/components/ui/Badge';
import { useDeleteMedicine, useMedicines, useUpdateMedicine } from '@/features/medicines/api';
import { describeSchedule } from '@/features/medicines/describe';
import { addDays, dayRange, karachiDateOf, karachiTimeOf } from '@/features/medicines/dosePlan';
import { flattenMedicines } from '@/features/medicines/schema';
import { getLocalStore } from '@/features/medicines/store';
import type { LocalDoseLog } from '@/features/medicines/localStore';
import { buildDoses } from '@/features/medicines/useTodayDoses';
import { ReadAloud } from '@/features/speech/ReadAloud';
import { SubmitReviewButton } from '@/features/medicines/SubmitReviewButton';
import { VerificationBadge } from '@/features/medicines/VerificationBadge';
import { useActiveProfile } from '@/features/profiles/activeProfile';
import { useFormat } from '@/i18n/format';
import { spacing } from '@/theme/tokens';

const tones: Record<string, BadgeTone> = {
  due: 'warning',
  taken: 'success',
  skipped: 'neutral',
  missed: 'danger',
};

const HISTORY_DAYS = 7;

export default function MedicineScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const toast = useToast();
  const format = useFormat();
  const { prescriptionId, itemId } = useLocalSearchParams<{
    prescriptionId?: string;
    itemId?: string;
  }>();
  const { profile } = useActiveProfile();
  const medicines = useMedicines(profile?.id);
  const update = useUpdateMedicine(profile?.id ?? '');
  const remove = useDeleteMedicine(profile?.id ?? '');
  const [confirm, setConfirm] = useState(false);
  const [logs, setLogs] = useState<LocalDoseLog[]>([]);

  const entry = useMemo(
    () =>
      flattenMedicines(medicines.data ?? []).find(
        (candidate) => candidate.prescriptionId === prescriptionId && candidate.item.id === itemId,
      ) ?? null,
    [medicines.data, prescriptionId, itemId],
  );

  const [nowMs] = useState(() => Date.now());
  const today = karachiDateOf(nowMs);
  const rangeFrom = dayRange(addDays(today, -HISTORY_DAYS)).fromMs;
  const rangeTo = dayRange(today).toMs;

  useEffect(() => {
    let active = true;
    void getLocalStore()
      .loadDoseLogs(rangeFrom, rangeTo)
      .then((loaded) => {
        if (active) {
          setLogs(loaded);
        }
      });
    return () => {
      active = false;
    };
  }, [rangeFrom, rangeTo]);

  const history = useMemo(
    () =>
      entry
        ? buildDoses([entry], logs, rangeFrom, Math.min(rangeTo, nowMs + 1), nowMs).reverse()
        : [],
    [entry, logs, rangeFrom, rangeTo, nowMs],
  );

  const onStop = async () => {
    if (!entry) {
      return;
    }
    try {
      await update.mutateAsync({
        prescriptionId: entry.prescriptionId,
        itemId: entry.item.id,
        changes: { active: false },
      });
      toast.show(t('medicines.stopped'), 'success');
    } catch {
      toast.show(t('medicines.saveError'), 'danger');
    }
  };

  const onDelete = async () => {
    if (!entry) {
      return;
    }
    try {
      await remove.mutateAsync(entry.prescriptionId);
      setConfirm(false);
      toast.show(t('medicines.removed'), 'success');
      router.back();
    } catch {
      setConfirm(false);
      toast.show(t('medicines.saveError'), 'danger');
    }
  };

  const renderBody = () => {
    if (entry) {
      const { item } = entry;
      const stopped = item.schedule ? !item.schedule.active : false;
      return (
        <>
          <Reveal index={0}>
            <Card>
              <View style={styles.titleRow}>
                <View style={styles.titleText}>
                  <Text variant="title" weight="bold" accessibilityRole="header">
                    {item.name}
                  </Text>
                  {item.strength ? <Text tone="secondary">{item.strength}</Text> : null}
                </View>
                <View style={styles.badges}>
                  <VerificationBadge
                    source={entry.source}
                    verificationStatus={entry.verificationStatus}
                  />
                  {entry.isSample ? <Badge tone="warning" label={t('documents.sample')} /> : null}
                  {stopped ? (
                    <Badge tone="neutral" label={t('medicines.detail.stoppedBadge')} />
                  ) : null}
                </View>
              </View>
              {entry.source === 'ai' ? (
                <Text variant="small" tone="secondary">
                  {t(
                    entry.verificationStatus === 'verified'
                      ? 'medicines.verification.verifiedBody'
                      : 'medicines.verification.unverifiedBody',
                  )}
                </Text>
              ) : null}
              <Text weight="semibold">{t('medicines.detail.scheduleTitle')}</Text>
              <Text>{describeSchedule(item, t)}</Text>
              {item.timing ? <Text tone="secondary">{t(`medicines.timing.${item.timing}`)}</Text> : null}
              <Text tone="secondary">
                {item.duration_days
                  ? t('medicines.detail.durationLabel', { count: item.duration_days })
                  : t('medicines.detail.ongoing')}
              </Text>
              {item.quantity ? (
                <Text tone="secondary">
                  {t('medicines.detail.quantity', { count: item.quantity })}
                </Text>
              ) : null}
              {item.refill_estimate_days ? (
                <Text tone="secondary">
                  {t('medicines.detail.refillEstimate', { count: item.refill_estimate_days })}
                </Text>
              ) : null}
              <Text variant="caption" tone="secondary">
                {t('medicines.detail.source')}
              </Text>
              {entry.source === 'ai' && entry.verificationStatus === 'unverified' && profile ? (
                <SubmitReviewButton
                  profileId={profile.id}
                  prescriptionId={entry.prescriptionId}
                  reviewRequestedAt={entry.reviewRequestedAt}
                />
              ) : null}
            </Card>
          </Reveal>
          <Reveal index={1}>
            <ReadAloud item={item} />
          </Reveal>
          <Reveal index={2}>
            <View style={styles.list}>
              <SectionHeader title={t('medicines.detail.history')} />
              {history.length === 0 ? (
                <Text tone="secondary">{t('medicines.detail.noHistory')}</Text>
              ) : (
                history.map((dose) => (
                  <Card key={dose.key}>
                    <View style={styles.titleRow}>
                      <View style={styles.titleText}>
                        <Text weight="semibold">{format.date(dose.dueMs)}</Text>
                        <Text variant="small" tone="secondary">
                          {karachiTimeOf(dose.dueMs)}
                        </Text>
                      </View>
                      <Badge tone={tones[dose.status]} label={t(`medicines.status.${dose.status}`)} />
                    </View>
                  </Card>
                ))
              )}
            </View>
          </Reveal>
          <Button
            label={t('medicines.detail.edit')}
            icon={Pencil}
            variant="secondary"
            onPress={() =>
              router.push({
                pathname: '/medicine-form',
                params: { prescriptionId: entry.prescriptionId, itemId: item.id },
              })
            }
          />
          {stopped ? null : (
            <Button
              label={t('medicines.detail.stop')}
              icon={Ban}
              variant="outline"
              loading={update.isPending}
              onPress={() => void onStop()}
            />
          )}
          <Button
            label={t('medicines.detail.delete')}
            icon={Trash2}
            variant="ghost"
            onPress={() => setConfirm(true)}
          />
        </>
      );
    }
    if (medicines.isPending) {
      return <SkeletonCard />;
    }
    return (
      <ErrorState
        title={t('medicines.loadErrorTitle')}
        message={t('medicines.loadErrorMessage')}
        onRetry={() => void medicines.refetch()}
      />
    );
  };

  return (
    <Screen
      languageButton={false}
      header={
        <ScreenHeader title={t('medicines.title')} backLabel={t('common.back')} onBack={() => router.back()} />
      }
    >
      {renderBody()}
      <BottomSheet
        visible={confirm}
        title={t('medicines.detail.deleteTitle')}
        closeLabel={t('common.close')}
        onClose={() => setConfirm(false)}
      >
        <Text tone="secondary">{t('medicines.detail.deleteMessage')}</Text>
        <Button
          label={t('medicines.detail.deleteConfirm')}
          icon={Trash2}
          variant="danger"
          loading={remove.isPending}
          onPress={() => void onDelete()}
        />
        <Button label={t('common.cancel')} variant="ghost" onPress={() => setConfirm(false)} />
      </BottomSheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  badges: { alignItems: 'flex-end', gap: spacing.xs },
  list: {
    gap: spacing.md,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  titleText: {
    flex: 1,
  },
});
