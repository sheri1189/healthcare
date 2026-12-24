import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { Card, ListRow } from '@/components/ui';
import { useFormat } from '@/i18n/format';

import { iconFor, routeFor, titleFor } from './describe';
import type { TimelineEvent } from './schema';

type Props = { events: TimelineEvent[] };

export function TimelineList({ events }: Props) {
  const { t } = useTranslation();
  const router = useRouter();
  const format = useFormat();

  return (
    <Card padded={false}>
      {events.map((event) => {
        const subtitle = [event.detail, format.dateTime(new Date(event.occurred_at))]
          .filter(Boolean)
          .join(' · ');
        const target = routeFor(event);
        return (
          <ListRow
            key={`${event.kind}-${event.id}`}
            icon={iconFor(event)}
            title={titleFor(event, t)}
            subtitle={subtitle}
            onPress={() => router.push(target as never)}
          />
        );
      })}
    </Card>
  );
}
