import type { LucideIcon } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { EmptyState, ErrorState, SkeletonCard, SkeletonRow } from '@/components/ui';
import { useNetwork } from '@/lib/useNetwork';

type Props = {
  isPending: boolean;
  isError: boolean;
  isEmpty: boolean;
  emptyTitle: string;
  emptyMessage?: string;
  emptyIcon?: LucideIcon;
  onRetry: () => void;
  children: ReactNode;
};

export function QueryState({ isPending, isError, isEmpty, emptyTitle, emptyMessage, emptyIcon, onRetry, children }: Props) {
  const { t } = useTranslation();
  const { isOffline } = useNetwork();
  if (isPending) {
    return (
      <View accessibilityLabel={t('common.loading')} accessibilityLiveRegion="polite">
        <SkeletonCard />
        <SkeletonRow />
        <SkeletonRow />
      </View>
    );
  }
  if (isError) {
    return (
      <ErrorState
        offline={isOffline}
        title={t(isOffline ? 'clinic.offlineTitle' : 'clinic.loadErrorTitle')}
        message={t(isOffline ? 'clinic.offlineMessage' : 'clinic.loadErrorMessage')}
        retryLabel={t('common.retry')}
        onRetry={onRetry}
      />
    );
  }
  if (isEmpty) {
    return <EmptyState icon={emptyIcon} title={emptyTitle} message={emptyMessage} />;
  }
  return <>{children}</>;
}
