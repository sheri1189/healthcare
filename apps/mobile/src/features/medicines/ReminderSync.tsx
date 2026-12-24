import { useEffect } from 'react';
import { AppState } from 'react-native';

import i18n from '@/i18n';
import { useNetwork } from '@/lib/useNetwork';

import { fetchPrescriptions } from './api';
import { replanReminders, trySync } from './engine';
import { useProfiles } from '../profiles/api';

export function ReminderSync() {
  const { isOffline } = useNetwork();
  const profiles = useProfiles();

  useEffect(() => {
    void replanReminders();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        void replanReminders();
        void trySync();
      }
    });
    return () => subscription.remove();
  }, []);

  useEffect(() => {
    const handler = () => void replanReminders();
    i18n.on('languageChanged', handler);
    return () => i18n.off('languageChanged', handler);
  }, []);

  useEffect(() => {
    if (isOffline) {
      return;
    }
    void trySync();
    const list = profiles.data;
    if (!list) {
      return;
    }
    void (async () => {
      for (const profile of list) {
        try {
          await fetchPrescriptions(profile.id);
        } catch {
          continue;
        }
      }
      await replanReminders();
    })();
  }, [isOffline, profiles.data]);

  return null;
}
