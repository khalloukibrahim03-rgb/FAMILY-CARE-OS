// Tasks hooks (server state via TanStack Query).
import { useQuery, useQueryClient } from "@tanstack/react-query";

import { useSession } from "@/features/auth/hooks";
import { fetchTasks, type TaskRow } from "./api";

export function useTasksQuery(familyId: string | undefined) {
  const { session } = useSession();

  return useQuery<TaskRow[]>({
    queryKey: ["tasks", familyId],
    queryFn: () => fetchTasks(familyId as string, session?.user.id ?? ""),
    enabled: !!familyId && !!session,
    staleTime: 15_000,
  });
}

// Compact previews can keep using this data-only hook. Full screens should
// use useTasksQuery so a failed load is not mistaken for an empty task list.
export function useTasks(familyId: string | undefined): TaskRow[] {
  const query = useTasksQuery(familyId);
  return query.data ?? [];
}

export function useInvalidateTasks(): () => void {
  const queryClient = useQueryClient();
  return () => {
    void queryClient.invalidateQueries({ queryKey: ["tasks"] });
  };
}
