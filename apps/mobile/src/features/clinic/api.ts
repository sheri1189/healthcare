import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { ApiError, apiRequest } from '@/lib/api';
import { useSession } from '@/stores/session';

import {
  appointmentSchema,
  clinicAnalyticsSchema,
  clinicSchema,
  clinicianAlertSchema,
  dentalChartSchema,
  dentalPlanSchema,
  listOf,
  priceItemSchema,
  professionalSchema,
  queueTodaySchema,
  queueTokenSchema,
  recallSchema,
  visitSchema,
  type Appointment,
  type Clinic,
  type DentalChart,
  type DentalPlan,
  type PriceItem,
  type Professional,
  type QueueToday,
  type QueueToken,
  type ToothEntry,
  type Visit,
} from './schema';

const get = async <T>(path: string, parse: (value: unknown) => T): Promise<T> =>
  parse(await apiRequest<unknown>(path));

export function useMyProfessional() {
  return useQuery<Professional | null>({
    queryKey: ['professional', 'me'],
    queryFn: async () => {
      try {
        return professionalSchema.parse(await apiRequest<unknown>('/professionals/me'));
      } catch (error) {
        if (error instanceof ApiError && error.status === 404) return null;
        throw error;
      }
    },
  });
}

export function useRegisterProfessional() {
  const client = useQueryClient();
  return useMutation<Professional, Error, { type: 'doctor' | 'dentist' | 'pharmacist' | 'supervisor'; registration_number: string; council: string; full_name?: string; specialty?: string }>({
    mutationFn: async (body) =>
      professionalSchema.parse(
        await apiRequest<unknown>('/professionals', {
          method: 'POST',
          body: { type: body.type, registration_no: body.registration_number, council: body.council },
        }),
      ),
    onSuccess: () => void client.invalidateQueries({ queryKey: ['professional'] }),
  });
}

export function useClinics(search: string, city: string) {
  const params = new URLSearchParams();
  if (search.trim()) params.set('q', search.trim());
  if (city.trim()) params.set('city', city.trim());
  const query = params.toString();
  return useQuery<Clinic[]>({
    queryKey: ['clinics', search.trim(), city.trim()],
    queryFn: () => get(`/clinics${query ? `?${query}` : ''}`, (v) => listOf(clinicSchema).parse(v)),
  });
}

export function useClinic(id: string | undefined) {
  return useQuery<Clinic>({
    queryKey: ['clinic', id],
    enabled: Boolean(id),
    queryFn: () => get(`/clinics/${id}`, (v) => clinicSchema.parse(v)),
  });
}

export function useMyClinics(enabled: boolean) {
  return useQuery<Clinic[]>({
    queryKey: ['clinics', 'mine'],
    enabled,
    queryFn: async () => {
      const all = listOf(clinicSchema).parse(await apiRequest<unknown>('/clinics?limit=100'));
      const meId = useSession.getState().me?.id;
      const mine = all.filter(
        (clinic) =>
          clinic.owner_id === meId ||
          clinic.staff.some((member) => (member as { user_id?: string }).user_id === meId),
      );
      return mine;
    },
  });
}

export type ClinicInput = {
  name: string;
  city: string;
  address?: string;
  phone?: string;
  timings?: string;
  consultation_fee?: number;
};

export function useSaveClinic() {
  const client = useQueryClient();
  return useMutation<Clinic, Error, { id?: string; body: ClinicInput }>({
    mutationFn: async ({ id, body }) =>
      clinicSchema.parse(
        await apiRequest<unknown>(id ? `/clinics/${id}` : '/clinics', {
          method: id ? 'PATCH' : 'POST',
          body: {
            name: body.name,
            city: body.city,
            address: body.address ?? '',
            phone: body.phone,
            timings: body.timings ? { summary: body.timings } : {},
          },
        }),
      ),
    onSuccess: () => void client.invalidateQueries({ queryKey: ['clinics'] }),
  });
}

export function useSavePrice() {
  const client = useQueryClient();
  return useMutation<PriceItem, Error, { clinicId: string; id?: string; name: string; amount: number }>({
    mutationFn: async ({ clinicId, id, name, amount }) =>
      priceItemSchema.parse(
        await apiRequest<unknown>(id ? `/clinics/${clinicId}/prices/${id}` : `/clinics/${clinicId}/prices`, {
          method: id ? 'PATCH' : 'POST',
          body: { name, min_price: amount, max_price: amount },
        }),
      ),
    onSuccess: () => void client.invalidateQueries({ queryKey: ['clinic'] }),
  });
}

export function useDeletePrice() {
  const client = useQueryClient();
  return useMutation<void, Error, { clinicId: string; id: string }>({
    mutationFn: async ({ clinicId, id }) => {
      await apiRequest<void>(`/clinics/${clinicId}/prices/${id}`, { method: 'DELETE' });
    },
    onSuccess: () => void client.invalidateQueries({ queryKey: ['clinic'] }),
  });
}

export function useAddStaff() {
  const client = useQueryClient();
  return useMutation<unknown, Error, { clinicId: string; professional_id: string; role: string }>({
    mutationFn: async ({ clinicId, professional_id, role }) =>
      apiRequest<unknown>(`/clinics/${clinicId}/staff`, { method: 'POST', body: { user_id: professional_id, role } }),
    onSuccess: () => void client.invalidateQueries({ queryKey: ['clinic'] }),
  });
}

export function useAppointments(clinicId?: string, enabled = true) {
  return useQuery<Appointment[]>({
    queryKey: ['appointments', clinicId ?? 'mine'],
    enabled,
    queryFn: () =>
      get(
        clinicId ? `/appointments?clinic_id=${encodeURIComponent(clinicId)}` : '/appointments',
        (v) => listOf(appointmentSchema).parse(v),
      ),
  });
}

export function useBookAppointment() {
  const client = useQueryClient();
  return useMutation<Appointment, Error, { clinic_id: string; profile_id: string; professional_id?: string; starts_at: string; reason?: string }>({
    mutationFn: async (body) =>
      appointmentSchema.parse(await apiRequest<unknown>('/appointments', { method: 'POST', body })),
    onSuccess: () => void client.invalidateQueries({ queryKey: ['appointments'] }),
  });
}

export function useUpdateAppointment() {
  const client = useQueryClient();
  return useMutation<Appointment, Error, { id: string; status: string }>({
    mutationFn: async ({ id, status }) =>
      appointmentSchema.parse(
        await apiRequest<unknown>(`/appointments/${id}`, { method: 'PATCH', body: { status } }),
      ),
    onSuccess: () => void client.invalidateQueries({ queryKey: ['appointments'] }),
  });
}

export function useQueueToday(clinicId: string | undefined, poll = false) {
  return useQuery<QueueToday>({
    queryKey: ['queue', 'today', clinicId],
    enabled: Boolean(clinicId),
    refetchInterval: poll ? 15000 : false,
    queryFn: () => get(`/queue/clinics/${clinicId}/today`, (v) => queueTodaySchema.parse(v)),
  });
}

export function useMyTokens(poll = false) {
  return useQuery<QueueToken[]>({
    queryKey: ['queue', 'mine'],
    refetchInterval: poll ? 15000 : false,
    queryFn: () => get('/queue/tokens/mine', (v) => listOf(queueTokenSchema).parse(v)),
  });
}

export function useTakeToken() {
  const client = useQueryClient();
  return useMutation<QueueToken, Error, { clinic_id: string; profile_id: string }>({
    mutationFn: async (body) =>
      queueTokenSchema.parse(await apiRequest<unknown>('/queue/tokens', { method: 'POST', body })),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: ['queue'] });
    },
  });
}

export function useCallNext() {
  const client = useQueryClient();
  return useMutation<QueueToken | null, Error, string>({
    mutationFn: async (clinicId) => {
      await apiRequest<unknown>('/queue/next', {
        method: 'POST',
        body: { clinic_id: clinicId },
      });
      return null;
    },
    onSuccess: () => void client.invalidateQueries({ queryKey: ['queue'] }),
  });
}

export function useUpdateToken() {
  const client = useQueryClient();
  return useMutation<QueueToken, Error, { id: string; status: string }>({
    mutationFn: async ({ id, status }) =>
      queueTokenSchema.parse(
        await apiRequest<unknown>(`/queue/tokens/${id}`, { method: 'PATCH', body: { status } }),
      ),
    onSuccess: () => void client.invalidateQueries({ queryKey: ['queue'] }),
  });
}

export function useVisits() {
  return useQuery<Visit[]>({
    queryKey: ['visits'],
    queryFn: () => get('/visits', (v) => listOf(visitSchema).parse(v)),
  });
}

export function useCreateVisit() {
  const client = useQueryClient();
  return useMutation<Visit, Error, { clinic_id: string; profile_id: string; notes?: string; diagnosis?: string; appointment_id?: string }>({
    mutationFn: async (body) => {
      const professional = professionalSchema.parse(await apiRequest<unknown>('/professionals/me'));
      return visitSchema.parse(
        await apiRequest<unknown>('/visits', {
          method: 'POST',
          body: {
            profile_id: body.profile_id,
            professional_id: professional.id,
            clinic_id: body.clinic_id,
            date: new Date().toISOString().slice(0, 10),
            notes: [body.diagnosis, body.notes].filter(Boolean).join('\n'),
          },
        }),
      );
    },
    onSuccess: () => void client.invalidateQueries({ queryKey: ['visits'] }),
  });
}

export function useDentalChart(profileId: string | undefined) {
  return useQuery<DentalChart>({
    queryKey: ['dental', 'chart', profileId],
    enabled: Boolean(profileId),
    queryFn: () => get(`/dental/${profileId}/chart`, (v) => dentalChartSchema.parse(v)),
  });
}

export function useSaveDentalChart() {
  const client = useQueryClient();
  return useMutation<DentalChart, Error, { profileId: string; entries: ToothEntry[] }>({
    mutationFn: async ({ profileId, entries }) =>
      dentalChartSchema.parse(
        await apiRequest<unknown>(`/dental/${profileId}/chart`, {
          method: 'PUT',
          body: {
            records: entries.map((entry) => ({
              tooth_fdi: entry.tooth,
              condition: entry.condition === 'rootCanal' ? 'root_canal' : entry.condition,
              procedure: entry.procedure ?? null,
              status: entry.status === 'completed' ? 'treated' : entry.status === 'planned' ? 'planned' : 'recorded',
            })),
          },
        }),
      ),
    onSuccess: () => void client.invalidateQueries({ queryKey: ['dental'] }),
  });
}

export function useDentalPlans() {
  return useQuery<DentalPlan[]>({
    queryKey: ['dental', 'plans'],
    queryFn: () => get('/dental/plans', (v) => listOf(dentalPlanSchema).parse(v)),
  });
}

export function useSaveDentalPlan() {
  const client = useQueryClient();
  return useMutation<DentalPlan, Error, { id?: string; profile_id: string; clinic_id?: string; title: string; items: { tooth?: number; procedure: string; sittings: number; estimated_cost: number }[] }>({
    mutationFn: async ({ id, profile_id, title, items }) => {
      const estimate = items.reduce((sum, item) => sum + item.estimated_cost, 0);
      return dentalPlanSchema.parse(
        await apiRequest<unknown>(id ? `/dental/plans/${id}` : '/dental/plans', {
          method: id ? 'PATCH' : 'POST',
          body: id
            ? { title, estimate }
            : {
                profile_id,
                title,
                estimate,
                sittings: items.flatMap((item) =>
                  Array.from({ length: Math.max(1, item.sittings) }, (_, index) => ({
                    sequence: index + 1,
                    procedure: item.procedure,
                    teeth: item.tooth ? [item.tooth] : [],
                  })),
                ).map((sitting, index) => ({ ...sitting, sequence: index + 1 })),
              },
        }),
      );
    },
    onSuccess: () => void client.invalidateQueries({ queryKey: ['dental'] }),
  });
}

export function useDeleteDentalPlan() {
  const client = useQueryClient();
  return useMutation<void, Error, string>({
    mutationFn: async (id) => {
      await apiRequest<void>(`/dental/plans/${id}`, { method: 'DELETE' });
    },
    onSuccess: () => void client.invalidateQueries({ queryKey: ['dental'] }),
  });
}

export function useMyRecalls() {
  return useQuery({
    queryKey: ['dental', 'recalls', 'mine'],
    queryFn: () => get('/dental/recalls/mine', (v) => listOf(recallSchema).parse(v)),
  });
}

export function useClinicAnalytics(clinicId: string | undefined) {
  const query = `?clinic_id=${clinicId}`;
  return useQuery({
    queryKey: ['analytics', 'clinic', clinicId],
    enabled: Boolean(clinicId),
    queryFn: () => get(`/analytics/clinic${query}`, (v) => clinicAnalyticsSchema.parse(v)),
  });
}

export function useClinicianAlerts() {
  return useQuery({
    queryKey: ['clinician', 'alerts'],
    queryFn: () => get('/clinician/alerts', (v) => listOf(clinicianAlertSchema).parse(v)),
  });
}
