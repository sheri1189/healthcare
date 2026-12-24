import { create } from 'zustand';

import { readString, writeString } from '@/lib/storage';

import { useProfiles } from './api';
import type { Profile } from './schema';

const ACTIVE_KEY = 'shifora.activeProfile';

type ActiveProfileState = {
  activeId: string | null;
  setActiveId: (id: string) => void;
};

export const useActiveProfileStore = create<ActiveProfileState>((set) => ({
  activeId: readString(ACTIVE_KEY),
  setActiveId: (id) => {
    writeString(ACTIVE_KEY, id);
    set({ activeId: id });
  },
}));

export const pickActive = (profiles: Profile[] | undefined, activeId: string | null): Profile | null => {
  if (!profiles || profiles.length === 0) {
    return null;
  }
  return (
    profiles.find((profile) => profile.id === activeId) ??
    profiles.find((profile) => profile.relation === 'self') ??
    profiles[0]
  );
};

export function useActiveProfile() {
  const query = useProfiles();
  const activeId = useActiveProfileStore((state) => state.activeId);
  const setActiveId = useActiveProfileStore((state) => state.setActiveId);
  return { ...query, profile: pickActive(query.data, activeId), setActiveId };
}
