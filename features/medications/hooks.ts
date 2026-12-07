import { useQuery, useQueryClient } from "@tanstack/react-query";

import { useSession } from "@/features/auth/hooks";
import { fetchMedicationLogs, fetchMedications } from "./api";

export function useMedications(familyId: string | undefined) {
  const { session } = useSession();

  return useQuery({
    queryKey: ["medications", familyId],
    queryFn: () => fetchMedications(familyId as string),
    enabled: !!familyId && !!session,
    staleTime: 15_000,
  });
}

export function useMedicationLogs(familyId: string | undefined) {
  const { session } = useSession();

  return useQuery({
    queryKey: ["medicationLogs", familyId],
    queryFn: () => fetchMedicationLogs(familyId as string),
    enabled: !!familyId && !!session,
    staleTime: 10_000,
  });
}

export function useInvalidateMedications() {
  const queryClient = useQueryClient();

  return () => {
    void queryClient.invalidateQueries({ queryKey: ["medications"] });
    void queryClient.invalidateQueries({ queryKey: ["medicationLogs"] });
  };
}
