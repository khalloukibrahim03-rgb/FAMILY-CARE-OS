import { useQuery, useQueryClient } from "@tanstack/react-query";

import { fetchAdminOverview } from "./api";

export function useAdminOverview(enabled = true) {
  return useQuery({
    queryKey: ["adminOverview"],
    queryFn: fetchAdminOverview,
    enabled,
    staleTime: 15_000,
    retry: false,
  });
}

export function useRefreshAdminOverview() {
  const queryClient = useQueryClient();
  return () => {
    void queryClient.invalidateQueries({ queryKey: ["adminOverview"] });
  };
}
