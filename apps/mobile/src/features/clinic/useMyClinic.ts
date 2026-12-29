import { useMyClinics, useMyProfessional } from './api';
import { professionalGate } from './schema';

export function useMyClinic() {
  const professional = useMyProfessional();
  const gate = professionalGate(professional.data);
  const clinics = useMyClinics(gate === 'verified');
  return {
    professional,
    gate,
    clinics,
    clinic: clinics.data?.[0] ?? null,
    isPending: professional.isPending || (gate === 'verified' && clinics.isPending),
    isError: professional.isError || clinics.isError,
    refetch: () => {
      void professional.refetch();
      void clinics.refetch();
    },
  };
}
