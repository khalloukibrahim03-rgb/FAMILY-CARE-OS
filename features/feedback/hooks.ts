import { useQuery } from "@tanstack/react-query";

import { fetchMyFeedbackSubmissions } from "./api";

export function useMyFeedbackSubmissions(userId: string | undefined) {
  return useQuery({
    queryKey: ["myFeedbackSubmissions", userId],
    queryFn: () => fetchMyFeedbackSubmissions(userId as string),
    enabled: !!userId,
    staleTime: 15_000,
  });
}
