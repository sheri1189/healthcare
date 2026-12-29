import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { apiDownload, apiRequest } from '@/lib/api';

import {
  collegeSchema,
  listOf,
  matchSchema,
  quotaItemSchema,
  studentAnalyticsSchema,
  studentCaseSchema,
  studentMeSchema,
  supervisorSchema,
  type College,
  type MatchAction,
  type QuotaItem,
  type StudentAnalytics,
  type StudentCase,
  type StudentMatch,
  type StudentMe,
  type Supervisor,
} from './schema';

const get = async <T>(path: string, parse: (value: unknown) => T): Promise<T> =>
  parse(await apiRequest<unknown>(path));

export function useColleges() {
  return useQuery<College[]>({
    queryKey: ['colleges'],
    queryFn: () => get('/colleges', (v) => listOf(collegeSchema).parse(v)),
  });
}

export function useStudentMe() {
  return useQuery<StudentMe | null>({
    queryKey: ['student', 'me'],
    queryFn: async () => {
      try {
        return studentMeSchema.parse(await apiRequest<unknown>('/student/me'));
      } catch {
        return null;
      }
    },
  });
}

export function useSaveStudentMe() {
  const client = useQueryClient();
  return useMutation<StudentMe, Error, { college_id: string; year: number }>({
    mutationFn: async (body) =>
      studentMeSchema.parse(await apiRequest<unknown>('/student/me', { method: 'PUT', body })),
    onSuccess: () => void client.invalidateQueries({ queryKey: ['student'] }),
  });
}

export function useStudentQuota() {
  return useQuery<QuotaItem[]>({
    queryKey: ['student', 'quota'],
    queryFn: async () => {
      const raw = await apiRequest<unknown>('/student/quota');
      const items = Array.isArray(raw) ? raw : ((raw as { rings?: unknown; items?: unknown })?.rings ?? (raw as { items?: unknown })?.items ?? []);
      return listOf(quotaItemSchema).parse(items);
    },
  });
}

export function useStudentCases() {
  return useQuery<StudentCase[]>({
    queryKey: ['student', 'cases'],
    queryFn: () => get('/student/cases', (v) => listOf(studentCaseSchema).parse(v)),
  });
}

export type CaseInput = {
  requirement_id: string;
  anonymized_ref: string;
  date: string;
  remarks?: string;
  supervisor_id?: string;
};

export function useSaveCase() {
  const client = useQueryClient();
  return useMutation<StudentCase, Error, { id?: string; body: CaseInput }>({
    mutationFn: async ({ id, body }) =>
      studentCaseSchema.parse(
        await apiRequest<unknown>(id ? `/student/cases/${id}` : '/student/cases', {
          method: id ? 'PATCH' : 'POST',
          body,
        }),
      ),
    onSuccess: () => void client.invalidateQueries({ queryKey: ['student'] }),
  });
}

export function useDeleteCase() {
  const client = useQueryClient();
  return useMutation<void, Error, string>({
    mutationFn: async (id) => {
      await apiRequest<void>(`/student/cases/${id}`, { method: 'DELETE' });
    },
    onSuccess: () => void client.invalidateQueries({ queryKey: ['student'] }),
  });
}

export function useCaseAction() {
  const client = useQueryClient();
  return useMutation<unknown, Error, { id: string; action: 'submit' | 'approve' | 'reject'; remarks?: string }>({
    mutationFn: async ({ id, action, remarks }) =>
      apiRequest<unknown>(`/student/cases/${id}/${action}`, {
        method: 'POST',
        body: remarks ? { remarks } : {},
      }),
    onSuccess: () => void client.invalidateQueries({ queryKey: ['student'] }),
  });
}

export function useStudentAnalytics() {
  return useQuery<StudentAnalytics>({
    queryKey: ['student', 'analytics'],
    queryFn: () => get('/analytics/student', (v) => studentAnalyticsSchema.parse(v)),
  });
}

export function useStudentMatches() {
  return useQuery<StudentMatch[]>({
    queryKey: ['student', 'matches'],
    queryFn: () => get('/student/matches', (v) => listOf(matchSchema).parse(v)),
  });
}

export function useMatchAction() {
  const client = useQueryClient();
  return useMutation<unknown, Error, { id: string; action: MatchAction; supervisor_id?: string }>({
    mutationFn: async ({ id, action, supervisor_id }) =>
      apiRequest<unknown>(`/student/matches/${id}/${action}`, {
        method: 'POST',
        body: supervisor_id ? { supervisor_id } : {},
      }),
    onSuccess: () => void client.invalidateQueries({ queryKey: ['student'] }),
  });
}

export function useCreateMatchRequest() {
  const client = useQueryClient();
  return useMutation<StudentMatch, Error, { college_id: string; profile_id?: string; need: string; city?: string; consent: true }>({
    mutationFn: async (body) =>
      matchSchema.parse(
        await apiRequest<unknown>('/student/match-requests', {
          method: 'POST',
          body: { college_id: body.college_id, profile_id: body.profile_id, procedure: body.need, city: body.city ?? '' },
        }),
      ),
    onSuccess: () => void client.invalidateQueries({ queryKey: ['student'] }),
  });
}

export async function downloadLogbook(): Promise<void> {
  const bytes = await apiDownload('/student/logbook.pdf');
  const { File, Paths } = await import('expo-file-system');
  const file = new File(Paths.cache, 'shifora-logbook.pdf');
  file.write(bytes);
  file.preview();
}

export function useSupervisorCases() {
  return useQuery<StudentCase[]>({
    queryKey: ['student', 'supervisor-cases'],
    queryFn: () => get('/student/supervisor/cases', (v) => listOf(studentCaseSchema).parse(v)),
  });
}

export function useMyMatchRequests() {
  return useQuery<StudentMatch[]>({
    queryKey: ['student', 'match-requests-mine'],
    queryFn: () => get('/student/match-requests/mine', (v) => listOf(matchSchema).parse(v)),
  });
}

export function useSaveSupervisorCollege() {
  return useMutation<unknown, Error, string>({
    mutationFn: async (college_id) =>
      apiRequest<unknown>('/student/supervisor-colleges', { method: 'PUT', body: { college_id } }),
  });
}

export function useSupervisors(collegeId?: string | null) {
  return useQuery<Supervisor[]>({
    queryKey: ['student', 'supervisors', collegeId ?? 'mine'],
    queryFn: () =>
      get(
        collegeId ? `/student/supervisors?college_id=${encodeURIComponent(collegeId)}` : '/student/supervisors',
        (v) => listOf(supervisorSchema).parse(v),
      ),
  });
}
