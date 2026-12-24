import { create } from 'zustand';

import { readString, writeString } from '@/lib/storage';

import { cardSchema, type EmergencyCard } from './schema';

const CARD_KEY = 'shifora.emergencyCard';

export const loadCard = (): EmergencyCard | null => {
  const raw = readString(CARD_KEY);
  if (!raw) {
    return null;
  }
  try {
    const parsed = cardSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
};

type CardState = {
  card: EmergencyCard | null;
  save: (card: EmergencyCard) => void;
  clear: () => void;
};

export const useEmergencyCard = create<CardState>((set) => ({
  card: loadCard(),
  save: (card) => {
    writeString(CARD_KEY, JSON.stringify(card));
    set({ card });
  },
  clear: () => {
    writeString(CARD_KEY, '');
    set({ card: null });
  },
}));
