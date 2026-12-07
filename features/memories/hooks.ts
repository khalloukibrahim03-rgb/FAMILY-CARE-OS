import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useSession } from "@/features/auth/hooks";
import { fetchFamilyEvents, fetchMemories } from "./api";

export function useMemories(familyId: string | undefined) {
  const { session } = useSession();
  return useQuery({
    queryKey: ["familyMemories", familyId],
    queryFn: () => fetchMemories(familyId as string),
    enabled: !!familyId && !!session,
    staleTime: 15_000,
    refetchInterval: 55 * 60_000,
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
