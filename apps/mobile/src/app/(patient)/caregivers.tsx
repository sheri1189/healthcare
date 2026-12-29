import { BellRing, KeyRound, Share2, Trash2, UserPlus, Users } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Share, StyleSheet, View } from 'react-native';

import {
  Badge,
  BottomSheet,
  Button,
  Card,
  ConsentDialog,
  EmptyState,
  ErrorState,
  Input,
  ListRow,
  Reveal,
  Screen,
  ScreenHeader,
  SectionHeader,
  SegmentedControl,
  SkeletonCard,
  Text,
  useToast,
} from '@/components/ui';
import {
  useAcceptInvite,
  useAccessList,
  useCaregiverAlerts,
  useCreateInvite,
  useMarkAlertsSeen,
  useRevokeAccess,
  useSharedProfiles,
} from '@/features/caregivers/api';
import { ACCESS_SCOPES, formatCode, type AccessScope, type Invite } from '@/features/caregivers/schema';
import { useUpdateCaregiverDelay } from '@/features/account/api';
import { useSession } from '@/stores/session';
import { useConsents, useGrantConsent } from '@/features/consents/api';
import { registerCaregiverPush, usePushStatus } from '@/features/push/pushRegistration';
import { karachiTimeOf } from '@/features/medicines/dosePlan';
import { useActiveProfile } from '@/features/profiles/activeProfile';
import { ProfileSwitcher } from '@/features/profiles/ProfileSwitcher';
import { useFormat } from '@/i18n/format';
import { ApiError } from '@/lib/api';
import { useNetwork } from '@/lib/useNetwork';
import { spacing } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

export default function CaregiversScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const toast = useToast();
  const format = useFormat();
  const { colors } = useTheme();
  const { isOffline } = useNetwork();
  const { profile, isPending: profilesPending } = useActiveProfile();
  const alerts = useCaregiverAlerts();
  const shared = useSharedProfiles();
  const access = useAccessList(profile?.id);
  const consents = useConsents();
  const grant = useGrantConsent();
  const createInvite = useCreateInvite(profile?.id ?? '');
  const revoke = useRevokeAccess(profile?.id ?? '');
  const accept = useAcceptInvite();
  const markSeen = useMarkAlertsSeen();
  const [code, setCode] = useState('');
  const [invite, setInvite] = useState<Invite | null>(null);
  const [askConsent, setAskConsent] = useState(false);
  const [scope, setScope] = useState<AccessScope>('view');
  const delayMinutes = useSession((state) => state.me?.caregiver_alert_delay_minutes ?? 60);
  const updateDelay = useUpdateCaregiverDelay();
  const [delayInput, setDelayInput] = useState<string | null>(null);
  const [delayError, setDelayError] = useState(false);
  const pushStatus = usePushStatus((state) => state.status);
  const [pushBusy, setPushBusy] = useState(false);

  const hasShareConsent = Boolean(
    consents.data?.some((item) => item.type === 'share_record' && item.profile_id === null),
  );
  const hasAlertConsent = Boolean(
    consents.data?.some((item) => item.type === 'caregiver_alerts' && item.profile_id === null),
  );
  const hasUnseen = alerts.data?.some((alert) => !alert.seen) ?? false;
  const markSeenMutate = markSeen.mutate;

  useEffect(() => {
    if (hasUnseen) {
      markSeenMutate();
    }
  }, [hasUnseen, markSeenMutate]);

  const makeInvite = async () => {
    try {
      setInvite(await createInvite.mutateAsync({ days: null, scope }));
    } catch {
      toast.show(t('caregivers.inviteError'), 'danger');
    }
  };

  const onInvite = async () => {
    if (!hasShareConsent) {
      setAskConsent(true);
      return;
    }
    await makeInvite();
  };

  const onConsent = async () => {
    setAskConsent(false);
    try {
      await grant.mutateAsync('share_record');
    } catch {
      toast.show(t('consents.updateError'), 'danger');
      return;
    }
    await makeInvite();
  };

  const onAccept = async () => {
    try {
      await accept.mutateAsync(code);
      setCode('');
      toast.show(t('caregivers.joined'), 'success');
    } catch (caught) {
      const invalid = caught instanceof ApiError && caught.code === 'invite_invalid';
      toast.show(t(invalid ? 'caregivers.codeInvalid' : 'caregivers.acceptError'), 'danger');
    }
  };

  const onRevoke = async (id: string) => {
    try {
      await revoke.mutateAsync(id);
      toast.show(t('caregivers.removed'), 'success');
    } catch {
      toast.show(t('caregivers.removeError'), 'danger');
    }
  };

  const onShare = async () => {
    if (!invite) {
      return;
    }
    await Share.share({ message: t('caregivers.shareMessage', { code: formatCode(invite.code) }) });
  };

  const onSaveDelay = async () => {
    const minutes = Number(delayInput ?? delayMinutes);
    if (!Number.isInteger(minutes) || minutes < 5 || minutes > 1440) {
      setDelayError(true);
      return;
    }
    setDelayError(false);
    try {
      await updateDelay.mutateAsync(minutes);
      setDelayInput(null);
      toast.show(t('caregivers.delaySaved'), 'success');
    } catch {
      toast.show(t('caregivers.delayError'), 'danger');
    }
  };

  const pushStatusText = t(
    pushStatus === 'enabled'
      ? 'caregivers.pushEnabled'
      : pushStatus === 'permission_denied'
        ? 'caregivers.pushDenied'
        : pushStatus === 'needs_development_build'
          ? 'caregivers.pushNeedsBuild'
          : pushStatus === 'consent_missing' || !hasAlertConsent
            ? 'caregivers.pushConsentMissing'
            : pushStatus === 'unavailable'
              ? 'caregivers.pushUnavailable'
              : pushStatus === 'error'
                ? 'caregivers.pushError'
                : 'caregivers.pushUnknown',
  );

  const onEnablePush = async () => {
    if (!hasAlertConsent) {
      router.push('/consents');
      return;
    }
    setPushBusy(true);
    try {
      await registerCaregiverPush(true);
    } finally {
      setPushBusy(false);
    }
  };

  const renderAlerts = () => {
    if (alerts.isPending) {
      return (
        <View style={styles.section}>
          <SectionHeader title={t('caregivers.alertsTitle')} />
          <SkeletonCard />
        </View>
      );
    }
    if (alerts.isError || !alerts.data) {
      return (
        <View style={styles.section}>
          <SectionHeader title={t('caregivers.alertsTitle')} />
          <ErrorState
            offline={isOffline}
            title={t('caregivers.alertsErrorTitle')}
            message={t('caregivers.alertsErrorMessage')}
            onRetry={() => void alerts.refetch()}
          />
        </View>
      );
    }
    if (alerts.data.length === 0) {
      return (
        <View style={styles.section}>
          <SectionHeader title={t('caregivers.alertsTitle')} />
          <Text tone="secondary">{t('caregivers.alertsEmpty')}</Text>
        </View>
      );
    }
    return (
      <Reveal index={0}>
        <View style={styles.section}>
          <SectionHeader title={t('caregivers.alertsTitle')} />
          {alerts.data.map((alert) => {
            const time = karachiTimeOf(new Date(alert.due_at).getTime());
            const message = t(`caregivers.alert.${alert.kind}`, {
              name: alert.profile_name,
              medicine: alert.medicine_name,
              time,
            });
            return (
              <Card key={alert.id}>
                <View style={styles.row}>
                  <BellRing size={20} color={colors.warning} />
                  <Text weight="semibold" style={styles.flex}>
                    {alert.profile_name}
                  </Text>
                  <Badge
                    tone={alert.resolved ? 'success' : alert.kind === 'missed' ? 'danger' : 'warning'}
                    label={t(alert.resolved ? 'caregivers.resolved' : `caregivers.kind.${alert.kind}`)}
                  />
                </View>
                <Text>{message}</Text>
                <Text variant="caption" tone="secondary">
                  {format.date(new Date(alert.due_at))}
                </Text>
              </Card>
            );
          })}
        </View>
      </Reveal>
    );
  };

  const renderShared = () => {
    if (shared.data) {
      return shared.data.length === 0 ? (
        <Text tone="secondary">{t('caregivers.sharedEmpty')}</Text>
      ) : (
        <Card padded={false}>
          {shared.data.map((item) => (
            <ListRow
              key={item.access_id}
              icon={Users}
              title={item.name}
              subtitle={`${t(`profiles.relation.${item.relation}`)} · ${t(`caregivers.scope.${item.scope}`)}`}
              onPress={() =>
                router.push({
                  pathname: '/shared',
                  params: { profileId: item.profile_id, accessId: item.access_id, name: item.name, scope: item.scope },
                })
              }
            />
          ))}
        </Card>
      );
    }
    if (shared.isPending) {
      return <SkeletonCard />;
    }
    return (
      <ErrorState
        offline={isOffline}
        title={t('caregivers.loadErrorTitle')}
        message={t('caregivers.loadErrorMessage')}
        onRetry={() => void shared.refetch()}
      />
    );
  };

  const renderAccess = () => {
    if (access.data) {
      return access.data.length === 0 ? (
        <Card>
          <EmptyState title={t('caregivers.accessEmptyTitle')} message={t('caregivers.accessEmptyMessage')} />
        </Card>
      ) : (
        access.data.map((item) => (
          <Card key={item.id}>
            <View style={styles.row}>
              <Text weight="semibold" style={styles.flex}>
                {t(item.accepted ? 'caregivers.accepted' : 'caregivers.pending')}
              </Text>
              <Badge tone={item.accepted ? 'success' : 'warning'} label={t(item.accepted ? 'caregivers.active' : 'caregivers.waitingForCode')} />
            </View>
            <Badge tone="neutral" label={t(`caregivers.scope.${item.scope}`)} />
            <Text variant="small" tone="secondary">
              {format.date(new Date(item.created_at))}
            </Text>
            <Button
              label={t('caregivers.remove')}
              icon={Trash2}
              variant="outline"
              disabled={isOffline}
              onPress={() => void onRevoke(item.id)}
            />
          </Card>
        ))
      );
    }
    if (!profile && !profilesPending) {
      return (
        <Card>
          <EmptyState
            title={t('scan.noProfileTitle')}
            message={t('caregivers.noProfileMessage')}
            actionLabel={t('scan.openFamily')}
            onAction={() => router.push('/family')}
          />
        </Card>
      );
    }
    if (access.isPending || !profile) {
      return <SkeletonCard />;
    }
    return (
      <ErrorState
        offline={isOffline}
        title={t('caregivers.loadErrorTitle')}
        message={t('caregivers.loadErrorMessage')}
        onRetry={() => void access.refetch()}
      />
    );
  };

  return (
    <Screen
      languageButton={false}
      header={
        <ScreenHeader title={t('caregivers.title')} backLabel={t('common.back')} onBack={() => router.back()} />
      }
    >
      <ProfileSwitcher />
      <Card>
        <Text weight="semibold">{t('caregivers.pushTitle')}</Text>
        <Text variant="small" tone="secondary">
          {pushStatusText}
        </Text>
        <Text variant="small" tone="secondary">
          {t('caregivers.pushNote')}
        </Text>
        {pushStatus !== 'enabled' ? (
          <Button
            label={t('caregivers.pushEnable')}
            icon={BellRing}
            variant="secondary"
            loading={pushBusy}
            disabled={isOffline}
            onPress={() => void onEnablePush()}
          />
        ) : null}
      </Card>
      {renderAlerts()}
      <Reveal index={1}>
        <View style={styles.section}>
          <SectionHeader title={t('caregivers.mineTitle', { name: profile?.name ?? '' })} />
          <Text tone="secondary">{t('caregivers.mineBody')}</Text>
          {renderAccess()}
          <Text weight="semibold">{t('caregivers.scopeTitle')}</Text>
          <SegmentedControl
            value={scope}
            options={ACCESS_SCOPES.map((value) => ({
              value,
              label: t(`caregivers.scope.${value}`),
            }))}
            onChange={setScope}
          />
          <Text variant="small" tone="secondary">
            {t(scope === 'manage' ? 'caregivers.scopeManageBody' : 'caregivers.scopeViewBody')}
          </Text>
          <Button
            label={t('caregivers.invite')}
            icon={UserPlus}
            size="lg"
            loading={createInvite.isPending}
            disabled={!profile || isOffline}
            onPress={() => void onInvite()}
          />
          {!hasAlertConsent ? (
            <Card>
              <Text variant="small" tone="secondary">
                {t('caregivers.alertsConsentHint')}
              </Text>
              <Button
                label={t('caregivers.openConsents')}
                variant="outline"
                onPress={() => router.push('/consents')}
              />
            </Card>
          ) : null}
          <Card>
            <Text weight="semibold">{t('caregivers.delayTitle')}</Text>
            <Text variant="small" tone="secondary">
              {t('caregivers.delayBody')}
            </Text>
            <Input
              label={t('caregivers.delayLabel')}
              value={delayInput ?? String(delayMinutes)}
              keyboardType="number-pad"
              maxLength={4}
              error={delayError ? t('caregivers.delayInvalid') : undefined}
              onChangeText={setDelayInput}
            />
            <Button
              label={t('caregivers.delaySave')}
              variant="secondary"
              loading={updateDelay.isPending}
              disabled={isOffline}
              onPress={() => void onSaveDelay()}
            />
          </Card>
        </View>
      </Reveal>
      <Reveal index={2}>
        <View style={styles.section}>
          <SectionHeader title={t('caregivers.sharedTitle')} />
          {renderShared()}
          <Card>
            <Input
              label={t('caregivers.codeLabel')}
              placeholder={t('caregivers.codePlaceholder')}
              leadingIcon={KeyRound}
              value={code}
              autoCapitalize="characters"
              autoCorrect={false}
              maxLength={16}
              onChangeText={setCode}
            />
            <Button
              label={t('caregivers.join')}
              icon={Users}
              loading={accept.isPending}
              disabled={code.trim().length < 6 || isOffline}
              onPress={() => void onAccept()}
            />
          </Card>
        </View>
      </Reveal>
      <Text variant="caption" tone="secondary">
        {t('caregivers.scopeNote')}
      </Text>
      <BottomSheet
        visible={invite !== null}
        title={t('caregivers.inviteTitle')}
        closeLabel={t('common.close')}
        onClose={() => setInvite(null)}
      >
        <Text tone="secondary">{t('caregivers.inviteBody')}</Text>
        <Text
          accessibilityRole="header"
          selectable
          variant="display"
          style={[styles.code, { color: colors.primary }]}
        >
          {invite ? formatCode(invite.code) : ''}
        </Text>
        <Text variant="small" tone="secondary">
          {invite ? t('caregivers.inviteExpires', { date: format.date(new Date(invite.invite_expires_at)) }) : ''}
        </Text>
        <Button label={t('caregivers.shareCode')} icon={Share2} onPress={() => void onShare()} />
      </BottomSheet>
      <ConsentDialog
        visible={askConsent}
        title={t('caregivers.consentTitle')}
        body={t('caregivers.consentBody')}
        acceptLabel={t('caregivers.consentAllow')}
        declineLabel={t('common.cancel')}
        onAccept={() => void onConsent()}
        onDecline={() => setAskConsent(false)}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  section: { gap: spacing.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  code: { textAlign: 'center', letterSpacing: 4 },
});
