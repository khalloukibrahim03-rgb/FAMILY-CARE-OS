import { useQuery, useQueryClient } from "@tanstack/react-query";

import { checkPlatformAdmin, fetchAdminOverview } from "./api";
import { useSession } from "@/features/auth/hooks";

export function useAdminOverview(enabled = true) {
  return useQuery({
    queryKey: ["adminOverview"],
    queryFn: fetchAdminOverview,
    enabled,
    staleTime: 15_000,
    retry: false,
  });
}

export function useIsPlatformAdmin() {
  const { session } = useSession();
  return useQuery({
    queryKey: ["isPlatformAdmin", session?.user.id],
    queryFn: checkPlatformAdmin,
    enabled: !!session,
    staleTime: 60_000,
    retry: false,
  });
}

export function useRefreshAdminOverview() {
  const queryClient = useQueryClient();
  return () => {
    void queryClient.invalidateQueries({ queryKey: ["adminOverview"] });
  };
}
