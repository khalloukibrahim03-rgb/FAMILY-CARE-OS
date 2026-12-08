import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useSession } from "@/features/auth/hooks";
import { fetchFamilyEvents, fetchMemories } from "./api";
import { MEMORY_SIGNED_URL_REFRESH_INTERVAL_MS } from "./media";

export function useMemories(familyId: string | undefined) {
  const { session } = useSession();
  return useQuery({
    queryKey: ["familyMemories", familyId],
    queryFn: () => fetchMemories(familyId as string),
    enabled: !!familyId && !!session,
    staleTime: 15_000,
    refetchInterval: MEMORY_SIGNED_URL_REFRESH_INTERVAL_MS,
  });
}

export function useFamilyEvents(familyId: string | undefined) {
  const { session } = useSession();
  return useQuery({
    queryKey: ["familyEvents", familyId],
    queryFn: () => fetchFamilyEvents(familyId as string),
    enabled: !!familyId && !!session,
    staleTime: 15_000,
  });
}

export function useInvalidateFamilySpace() {
  const client = useQueryClient();
  return () => {
    void client.invalidateQueries({ queryKey: ["familyMemories"] });
    void client.invalidateQueries({ queryKey: ["familyEvents"] });
  };
}
