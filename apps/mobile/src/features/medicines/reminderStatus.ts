import { create } from 'zustand';

export type ReminderProblem = 'denied' | 'failed' | null;
export type ReminderKind = 'dose' | 'followup';

type ReminderStatusState = {
  dose: ReminderProblem;
  followup: ReminderProblem;
  setProblem: (kind: ReminderKind, problem: ReminderProblem) => void;
};

export const useReminderStatus = create<ReminderStatusState>((set) => ({
  dose: null,
  followup: null,
  setProblem: (kind, problem) => set({ [kind]: problem } as Partial<ReminderStatusState>),
}));
