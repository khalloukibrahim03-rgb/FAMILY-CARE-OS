import { useQuery, useQueryClient } from "@tanstack/react-query";

import { useSession } from "@/features/auth/hooks";
import { fetchAppointments } from "./api";

export function useAppointments(familyId: string | undefined) {
  const { session } = useSession();

  return useQuery({
    queryKey: ["appointments", familyId],
    queryFn: () => fetchAppointments(familyId as string),
    enabled: !!familyId && !!session,
    staleTime: 15_000,
  });
}

export function useInvalidateAppointments() {
  const queryClient = useQueryClient();

  return () => {
    void queryClient.invalidateQueries({ queryKey: ["appointments"] });
  };
}
