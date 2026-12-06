// Tasks hooks (server state via TanStack Query).
import { useQuery, useQueryClient } from "@tanstack/react-query";

import { useSession } from "@/features/auth/hooks";
import { fetchTasks, type TaskRow } from "./api";

export function useTasks(familyId: string | undefined): TaskRow[] {
  const { session } = useSession();
  const { data } = useQuery<TaskRow[]>({
    queryKey: ["tasks", familyId],
    queryFn: () => fetchTasks(familyId as string, session?.user.id ?? ""),
    enabled: !!familyId && !!session,
    staleTime: 15_000,
  });
  return data ?? [];
}

export function useInvalidateTasks(): () => void {
  const queryClient = useQueryClient();
  return () => {
    void queryClient.invalidateQueries({ queryKey: ["tasks"] });
  };
}
