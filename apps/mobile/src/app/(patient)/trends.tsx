import { Flame, Plus, Target } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import {
  AdherenceBars,
  ChartCard,
  DoseDonut,
  TrendChart,
  type LegendItem,
  type TrendSeries,
} from '@/components/charts';
import {
  hasResolvedDoses,
  toSeries,
  toStackBars,
  type SeriesPoint,
  type StackBar,
} from '@/components/charts/chartData';
import {
  Button,
  ErrorState,
  Reveal,
  Screen,
  ScreenHeader,
  SegmentedControl,
  SkeletonCard,
  StatTile,
  Text,
} from '@/components/ui';
import { useActiveProfile } from '@/features/profiles/activeProfile';
import { ProfileSwitcher } from '@/features/profiles/ProfileSwitcher';
import { usePatientAnalytics, useVitals, type TrendRange } from '@/features/vitals/api';
import { VITAL_UNITS, type Vital, type VitalType } from '@/features/vitals/schema';
import { useFormat } from '@/i18n/format';
import { useNetwork } from '@/lib/useNetwork';
import { chartSeries, spacing } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

const KARACHI = 'Asia/Karachi';
const MAX_BARS = 15;

type Selection = { chart: string; text: string } | null;

export default function TrendsScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { scheme } = useTheme();
  const format = useFormat();
  const { isOffline } = useNetwork();
  const { profile } = useActiveProfile();
  const [range, setRange] = useState<TrendRange>(7);
  const [now] = useState(() => Date.now());
  const [selection, setSelection] = useState<Selection>(null);
  const analytics = usePatientAnalytics(profile?.id, range);
  const vitals = useVitals(profile?.id, undefined, range, now);
  const palette = chartSeries[scheme];

  const dayLabel = useCallback(
    (day: string) =>
      format.date(new Date(`${day}T12:00:00+05:00`), {
        day: 'numeric',
        month: 'short',
        timeZone: KARACHI,
      }),
    [format],
  );
  const timeLabel = useCallback(
    (time: number) => format.date(new Date(time), { day: 'numeric', month: 'short', timeZone: KARACHI }),
    [format],
  );
  const dateTimeLabel = useCallback(
    (time: number) =>
      format.date(new Date(time), {
        day: 'numeric',
        month: 'short',
        hour: 'numeric',
        minute: '2-digit',
        timeZone: KARACHI,
      }),
    [format],
  );

  const rangeOptions = (['7', '30', '90'] as const).map((value) => ({
    value,
    label: t('trends.range', { days: Number(value) }),
  }));

  const adherenceLegend: LegendItem[] = [
    { key: 'taken', label: t('trends.status.taken'), color: palette[0] },
    { key: 'skipped', label: t('trends.status.skipped'), color: palette[2] },
    { key: 'missed', label: t('trends.status.missed'), color: palette[1] },
  ];

  const bars = useMemo(
    () => (analytics.data ? toStackBars(analytics.data, dayLabel, MAX_BARS) : []),
    [analytics.data, dayLabel],
  );

  const onBarSelect = useCallback(
    (bar: StackBar) =>
      setSelection({
        chart: 'adherence',
        text: t('trends.barReadout', {
          date: bar.label,
          taken: format.number(bar.slices[0].value),
          skipped: format.number(bar.slices[1].value),
          missed: format.number(bar.slices[2].value),
        }),
      }),
    [format, t],
  );

  const vitalSeries = (type: VitalType, items: Vital[]) => {
    const unit = VITAL_UNITS[type];
    const first = toSeries(items.filter((vital) => vital.type === type), (vital) => vital.value_1, timeLabel);
    const second =
      type === 'blood_pressure'
        ? toSeries(items.filter((vital) => vital.type === type), (vital) => vital.value_2, timeLabel)
        : [];
    return { unit, first, second };
  };

  const trendCard = (type: VitalType, index: number) => {
    const items = vitals.data ?? [];
    const { unit, first, second } = vitalSeries(type, items);
    const isPressure = type === 'blood_pressure';
    const series: TrendSeries[] = [
      { key: 'first', color: palette[0], points: first },
      ...(isPressure ? [{ key: 'second', color: palette[1], points: second }] : []),
    ];
    const legend: LegendItem[] = isPressure
      ? [
          { key: 'first', label: t('vitals.fields.blood_pressure.first'), color: palette[0] },
          { key: 'second', label: t('vitals.fields.blood_pressure.second'), color: palette[1] },
        ]
      : [];
    const onSelect = (_key: string, point: SeriesPoint) => {
      const partner = isPressure ? second.find((entry) => entry.id === point.id) : undefined;
      const reading = partner
        ? `${format.number(first.find((entry) => entry.id === point.id)?.value ?? point.value)}/${format.number(partner.value)}`
        : format.number(point.value);
      setSelection({
        chart: type,
        text: t('trends.pointReadout', {
          date: dateTimeLabel(point.time),
          value: reading,
          unit,
        }),
      });
    };
    const rows = [...first].reverse().map((point) => ({
      key: point.id,
      cells: [
        dateTimeLabel(point.time),
        isPressure
          ? `${format.number(point.value)}/${format.number(second.find((entry) => entry.id === point.id)?.value ?? 0)}`
          : format.number(point.value),
      ],
    }));
    return (
      <Reveal index={index} key={type}>
        <ChartCard
          title={t(`trends.${type}.title`)}
          subtitle={unit}
          legend={legend}
          empty={first.length === 0}
          emptyTitle={t('trends.vitalEmptyTitle')}
          emptyMessage={t('trends.vitalEmptyMessage')}
          readout={selection?.chart === type ? selection.text : null}
          tableHeaders={[t('trends.table.date'), `${t('trends.table.value')} (${unit})`]}
          tableRows={rows}
        >
          {first.length > 0 ? <TrendChart series={series} unit={unit} onSelect={onSelect} /> : null}
        </ChartCard>
      </Reveal>
    );
  };

  const renderBody = () => {
    if (analytics.data && vitals.data) {
      const data = analytics.data;
      const resolved = hasResolvedDoses(data);
      const percent = data.adherence_percent;
      const adherenceRows = data.daily
        .filter((entry) => entry.taken + entry.skipped + entry.missed > 0)
        .reverse()
        .map((entry) => ({
          key: entry.day,
          cells: [
            dayLabel(entry.day),
            format.number(entry.taken),
            format.number(entry.skipped),
            format.number(entry.missed),
          ],
        }));
      return (
        <>
          <Reveal index={0}>
            <View style={styles.tiles}>
              <View style={styles.tile}>
                <StatTile
                  label={t('trends.adherence')}
                  value={percent === null ? t('trends.none') : format.number(percent)}
                  unit={percent === null ? undefined : '%'}
                  icon={Target}
                />
              </View>
              <View style={styles.tile}>
                <StatTile
                  label={t('trends.streak')}
                  value={format.number(data.streak_days)}
                  unit={t('trends.days')}
                  icon={Flame}
                />
              </View>
            </View>
          </Reveal>
          <Reveal index={1}>
            <ChartCard
              title={t('trends.adherenceTitle')}
              subtitle={t('trends.adherenceSubtitle')}
              legend={adherenceLegend}
              empty={!resolved}
              emptyTitle={t('trends.adherenceEmptyTitle')}
              emptyMessage={t('trends.adherenceEmptyMessage')}
              readout={selection?.chart === 'adherence' ? selection.text : null}
              tableHeaders={[
                t('trends.table.date'),
                t('trends.status.taken'),
                t('trends.status.skipped'),
                t('trends.status.missed'),
              ]}
              tableRows={adherenceRows}
            >
              <AdherenceBars bars={bars} onSelect={onBarSelect} />
            </ChartCard>
          </Reveal>
          {resolved ? (
            <Reveal index={2}>
              <ChartCard
                title={t('trends.donutTitle')}
                legend={adherenceLegend}
                empty={false}
                emptyTitle=""
                emptyMessage=""
                tableHeaders={[t('trends.table.status'), t('trends.table.value')]}
                tableRows={(['taken', 'skipped', 'missed'] as const).map((kind) => ({
                  key: kind,
                  cells: [t(`trends.status.${kind}`), format.number(data.totals[kind])],
                }))}
              >
                <View style={styles.donut}>
                  <DoseDonut
                    values={data.totals}
                    centerLabel={percent === null ? t('trends.none') : `${format.number(percent)}%`}
                    centerCaption={t('trends.taken')}
                  />
                </View>
              </ChartCard>
            </Reveal>
          ) : null}
          {trendCard('blood_pressure', 3)}
          {trendCard('sugar', 4)}
          {trendCard('weight', 5)}
        </>
      );
    }
    if (isOffline) {
      return (
        <ErrorState offline title={t('trends.offlineTitle')} message={t('trends.offlineMessage')} />
      );
    }
    if (analytics.isPending || vitals.isPending || !profile) {
      return (
        <View accessibilityLabel={t('common.loading')} accessibilityLiveRegion="polite" style={styles.stack}>
          <SkeletonCard />
          <SkeletonCard />
        </View>
      );
    }
    return (
      <ErrorState
        title={t('trends.loadErrorTitle')}
        message={t('trends.loadErrorMessage')}
        onRetry={() => {
          void analytics.refetch();
          void vitals.refetch();
        }}
      />
    );
  };

  return (
    <Screen
      languageButton={false}
      header={
        <ScreenHeader title={t('trends.title')} backLabel={t('common.back')} onBack={() => router.back()} />
      }
    >
      <ProfileSwitcher />
      {profile ? <Text tone="secondary">{t('trends.subtitle', { name: profile.name })}</Text> : null}
      <SegmentedControl
        value={String(range) as '7' | '30' | '90'}
        options={rangeOptions}
        onChange={(value) => {
          setSelection(null);
          setRange(Number(value) as TrendRange);
        }}
      />
      {renderBody()}
      <Button
        label={t('trends.addVital')}
        icon={Plus}
        variant="secondary"
        size="lg"
        onPress={() => router.push('/vitals')}
      />
      <Text variant="caption" tone="secondary">
        {t('trends.disclaimer')}
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  stack: { gap: spacing.lg },
  tiles: { flexDirection: 'row', gap: spacing.md },
  tile: { flex: 1 },
  donut: { alignItems: 'center' },
});
