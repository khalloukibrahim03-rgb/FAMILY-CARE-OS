// Family feature hooks (server state via TanStack Query).
import { useQuery, useQueryClient } from "@tanstack/react-query";

import {
  fetchInvitations,
  fetchMembers,
  fetchMyFamily,
  fetchNotificationPrefs,
  type FamilyMemberRow,
  type InvitationRow,
  type MyFamily,
} from "./api";
import { useSession } from "@/features/auth/hooks";
import type { NotificationPrefs } from "./schemas";

export function useMyFamily(): {
  family: MyFamily | null | undefined;
  isPending: boolean;
  isError: boolean;
  refetch: () => Promise<unknown>;
} {
  const { session } = useSession();
  const query = useQuery<MyFamily | null>({
    queryKey: ["myFamily", session?.user.id],
    queryFn: fetchMyFamily,
    enabled: !!session,
    staleTime: 30_000,
  });
  return {
    family: query.data,
    isPending: query.isPending,
    isError: query.isError,
    refetch: query.refetch,
  };
}

export function useFamilyMembersQuery(familyId: string | undefined) {
  const { session } = useSession();
  return useQuery<FamilyMemberRow[]>({
    queryKey: ["familyMembers", familyId],
    queryFn: () => fetchMembers(familyId as string),
    enabled: !!familyId && !!session,
    staleTime: 30_000,
  });
}

export function useFamilyMembers(familyId: string | undefined): FamilyMemberRow[] {
  const query = useFamilyMembersQuery(familyId);
  return query.data ?? [];
}

export function useInvitations(familyId: string | undefined): InvitationRow[] {
  const { session } = useSession();
  const { data } = useQuery<InvitationRow[]>({
    queryKey: ["familyInvitations", familyId],
    queryFn: () => fetchInvitations(familyId as string),
    enabled: !!familyId && !!session,
    staleTime: 15_000,
  });
  return data ?? [];
}

export function useInvalidateFamily(): () => void {
  const queryClient = useQueryClient();
  return () => {
    void queryClient.invalidateQueries({ queryKey: ["myFamily"] });
    void queryClient.invalidateQueries({ queryKey: ["familyMembers"] });
    void queryClient.invalidateQueries({ queryKey: ["familyInvitations"] });
  };
}

export function useNotificationPrefs(familyId: string | undefined) {
  const { session } = useSession();
  return useQuery<NotificationPrefs>({
    queryKey: ["notificationPrefs", familyId, session?.user.id],
    queryFn: () => fetchNotificationPrefs({ familyId: familyId as string, userId: session!.user.id }),
    enabled: !!familyId && !!session,
    staleTime: 30_000,
  });
}

export function useInvalidateNotificationPrefs(): () => void {
  const queryClient = useQueryClient();
  return () => {
    void queryClient.invalidateQueries({ queryKey: ["notificationPrefs"] });
  };
}
