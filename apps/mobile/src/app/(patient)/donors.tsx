import { Droplet } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Linking, StyleSheet, View } from 'react-native';

import {
  Badge,
  Button,
  Card,
  Checkbox,
  Input,
  Screen,
  ScreenHeader,
  SectionHeader,
  SegmentedControl,
  Text,
  useToast,
} from '@/components/ui';
import { QueryState } from '@/features/clinic/QueryState';
import {
  useCreateBloodRequest,
  useDeleteDonor,
  useDonorAction,
  useDonorSearch,
  useIncomingBloodRequests,
  useMyBloodRequests,
  useMyDonor,
  useSaveDonor,
  useUpdateBloodRequest,
} from '@/features/network/api';
import { BLOOD_GROUPS, donorReportReason, visiblePhone, type BloodRequest } from '@/features/network/schema';
import { spacing } from '@/theme/tokens';

export default function DonorsScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const toast = useToast();
  const mine = useMyDonor();
  const saveDonor = useSaveDonor();
  const deleteDonor = useDeleteDonor();
  const [group, setGroup] = useState<string>('O+');
  const [city, setCity] = useState('');
  const [available, setAvailable] = useState(true);
  const [lastDonated, setLastDonated] = useState('');
  const [hospital, setHospital] = useState('');
  const [search, setSearch] = useState<{ group: string; city: string } | null>(null);
  const donors = useDonorSearch(search?.group ?? '', search?.city ?? '', search !== null);
  const createRequest = useCreateBloodRequest();
  const myRequests = useMyBloodRequests();
  const incoming = useIncomingBloodRequests();
  const updateRequest = useUpdateBloodRequest();
  const donorAction = useDonorAction();
  const [reportDonorId, setReportDonorId] = useState<string | null>(null);
  const [reportReason, setReportReason] = useState('');

  const statusLabel = (status: string) =>
    t(
      status === 'accepted'
        ? 'network.statusAccepted'
        : status === 'declined'
          ? 'network.statusDeclined'
          : status === 'cancelled'
            ? 'network.statusCancelled'
            : 'network.statusPending',
    );

  const requestCard = (request: BloodRequest, incomingRequest: boolean) => {
    const phone = visiblePhone(request);
    return (
      <Card key={request.id}>
        <View style={styles.row}>
          <Text weight="semibold">{`${request.blood_group} - ${request.city}`}</Text>
          <Badge label={statusLabel(request.status)} tone={request.status === 'accepted' ? 'success' : 'neutral'} />
        </View>
        {!incomingRequest && request.status === 'accepted' && phone ? (
          <Button label={t('network.callDonor', { phone })} onPress={() => void Linking.openURL(`tel:${phone}`)} />
        ) : !incomingRequest ? (
          <Text tone="secondary">{t('network.phoneAfterAccept')}</Text>
        ) : null}
        {incomingRequest && request.status === 'pending' ? (
          <View style={styles.row}>
            <Button
              label={t('network.accept')}
              loading={updateRequest.isPending}
              onPress={() => void updateRequest.mutateAsync({ id: request.id, status: 'accepted' })}
            />
            <Button
              label={t('network.decline')}
              variant="secondary"
              loading={updateRequest.isPending}
              onPress={() => void updateRequest.mutateAsync({ id: request.id, status: 'declined' })}
            />
          </View>
        ) : null}
        {!incomingRequest && request.status === 'pending' ? (
          <Button
            label={t('network.cancel')}
            variant="ghost"
            loading={updateRequest.isPending}
            onPress={() => void updateRequest.mutateAsync({ id: request.id, status: 'cancelled' })}
          />
        ) : null}
      </Card>
    );
  };

  return (
    <Screen
      header={<ScreenHeader title={t('network.donorsTitle')} backLabel={t('common.back')} onBack={() => router.back()} />}
    >
      <Text tone="secondary">{t('network.donorsSubtitle')}</Text>
      <Card>
        <SectionHeader title={t('network.optInTitle')} />
        <Text variant="small" tone="secondary">
          {t('network.bloodGroup')}
        </Text>
        <SegmentedControl
          value={group}
          options={BLOOD_GROUPS.map((value) => ({ value, label: value }))}
          onChange={setGroup}
        />
        <Input label={t('network.city')} value={city} onChangeText={setCity} />
        <Input
          label={t('network.lastDonated')}
          placeholder={t('network.dateHint')}
          value={lastDonated}
          onChangeText={setLastDonated}
        />
        <Checkbox label={t('network.available')} checked={available} onChange={setAvailable} />
        <Button
          label={t('network.saveDonor')}
          loading={saveDonor.isPending}
          disabled={!city.trim()}
          onPress={() =>
            void saveDonor
              .mutateAsync({
                blood_group: group,
                city: city.trim(),
                available,
                last_donated_on: lastDonated.trim() || undefined,
              })
              .then(() => toast.show(t('network.donorSaved'), 'success'))
              .catch(() => toast.show(t('network.genericError'), 'danger'))
          }
        />
        {mine.data ? (
          <Button
            label={t('network.removeDonor')}
            variant="ghost"
            loading={deleteDonor.isPending}
            onPress={() =>
              void deleteDonor
                .mutateAsync()
                .then(() => toast.show(t('network.donorRemoved'), 'success'))
                .catch(() => toast.show(t('network.genericError'), 'danger'))
            }
          />
        ) : null}
      </Card>

      <SectionHeader title={t('network.searchDonors')} />
      <Input label={t('network.hospital')} value={hospital} onChangeText={setHospital} />
      <Button label={t('network.searchDonors')} size="lg" onPress={() => setSearch({ group, city })} />
      {search ? (
        <QueryState
          isPending={donors.isPending}
          isError={donors.isError}
          isEmpty={(donors.data ?? []).length === 0}
          emptyTitle={t('network.noDonorsTitle')}
          emptyMessage={t('network.noDonorsMessage')}
          emptyIcon={Droplet}
          onRetry={() => void donors.refetch()}
        >
          <View style={styles.section}>
            {(donors.data ?? []).map((donor) => (
              <Card key={donor.id}>
                <View style={styles.row}>
                  <Text weight="semibold">{`${donor.blood_group} - ${donor.city}`}</Text>
                  <Badge label={t('network.available')} tone="success" />
                </View>
                {donor.last_donated_on ? (
                  <Text tone="secondary">
                    {t('network.lastDonatedOn', { date: donor.last_donated_on.slice(0, 10) })}
                  </Text>
                ) : null}
                <Text tone="secondary">{t('network.phoneAfterAccept')}</Text>
                <View style={styles.row}>
                  <Button
                    label={t('network.requestDonor')}
                    disabled={!hospital.trim()}
                    loading={createRequest.isPending}
                    onPress={() =>
                      void createRequest
                        .mutateAsync({ donor_id: donor.id, blood_group: donor.blood_group, city: donor.city, hospital: hospital.trim() })
                        .then(() => toast.show(t('network.requestSent'), 'success'))
                        .catch(() => toast.show(t('network.genericError'), 'danger'))
                    }
                  />
                  <Button
                    label={t('network.block')}
                    variant="ghost"
                    onPress={() =>
                      void donorAction
                        .mutateAsync({ donorId: donor.id, action: 'block' })
                        .then(() => toast.show(t('network.blocked'), 'success'))
                        .catch(() => toast.show(t('network.genericError'), 'danger'))
                    }
                  />
                  <Button
                    label={t('network.report')}
                    variant="ghost"
                    onPress={() => {
                      setReportDonorId(reportDonorId === donor.id ? null : donor.id);
                      setReportReason('');
                    }}
                  />
                </View>
                {reportDonorId === donor.id ? (
                  <View style={styles.section}>
                    <Input
                      label={t('network.reportReason')}
                      helper={t("network.reportReasonHint")}
                      value={reportReason}
                      onChangeText={setReportReason}
                      multiline
                    />
                    <Button
                      label={t('network.reportSubmit')}
                      variant="secondary"
                      loading={donorAction.isPending}
                      disabled={donorReportReason(reportReason) === null}
                      onPress={() => {
                        const reason = donorReportReason(reportReason);
                        if (!reason) return;
                        void donorAction
                          .mutateAsync({ donorId: donor.id, action: 'report', note: reason })
                          .then(() => {
                            toast.show(t('network.reported'), 'success');
                            setReportDonorId(null);
                            setReportReason('');
                          })
                          .catch(() => toast.show(t('network.genericError'), 'danger'));
                      }}
                    />
                  </View>
                ) : null}
              </Card>
            ))}
          </View>
        </QueryState>
      ) : null}

      <SectionHeader title={t('network.myRequests')} />
      <QueryState
        isPending={myRequests.isPending}
        isError={myRequests.isError}
        isEmpty={(myRequests.data ?? []).length === 0}
        emptyTitle={t('network.noRequests')}
        onRetry={() => void myRequests.refetch()}
      >
        <View style={styles.section}>{(myRequests.data ?? []).map((request) => requestCard(request, false))}</View>
      </QueryState>

      <SectionHeader title={t('network.incomingRequests')} />
      <QueryState
        isPending={incoming.isPending}
        isError={incoming.isError}
        isEmpty={(incoming.data ?? []).length === 0}
        emptyTitle={t('network.noRequests')}
        onRetry={() => void incoming.refetch()}
      >
        <View style={styles.section}>{(incoming.data ?? []).map((request) => requestCard(request, true))}</View>
      </QueryState>
    </Screen>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing.md },
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.sm },
});
