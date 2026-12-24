import { useEffect } from 'react';

import i18n from '@/i18n';
import { useNetwork } from '@/lib/useNetwork';
import { useProfiles } from '@/features/profiles/api';

import { syncFollowupReminders } from './api';

export function FollowupSync() {
  const { isOffline } = useNetwork();
  const profiles = useProfiles();
  const ids = profiles.data?.map((profile) => profile.id).join(',') ?? '';

  useEffect(() => {
    if (isOffline || ids === '') {
      return;
    }
    void syncFollowupReminders(ids.split(','));
    const handler = () => void syncFollowupReminders(ids.split(','));
    i18n.on('languageChanged', handler);
    return () => i18n.off('languageChanged', handler);
  }, [isOffline, ids]);

  return null;
}
