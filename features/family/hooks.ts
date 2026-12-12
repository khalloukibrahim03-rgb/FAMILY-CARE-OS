// Family feature hooks (server state via TanStack Query).
import { useEffect, useMemo } from "react";
import { useQuery, useQueryClient, type QueryObserverResult } from "@tanstack/react-query";

import {
  fetchInvitations,
  fetchMembers,
  fetchMyFamilies,
  fetchNotificationPrefs,
  type FamilyMemberRow,
  type InvitationRow,
  type MyFamily,
} from "./api";
import { useSession } from "@/features/auth/hooks";
import type { NotificationPrefs } from "./schemas";
import { useActiveFamily } from "./activeFamily";
import { resolveActiveFamily } from "./selection";

export function useMyFamily(): {
  family: MyFamily | null | undefined;
  families: MyFamily[];
  isPending: boolean;
  isError: boolean;
  refetch: () => Promise<QueryObserverResult<MyFamily[], Error>>;
  setActiveFamily: (familyId: string) => Promise<void>;
} {
  const { session } = useSession();
  const userId = session?.user.id;
  const query = useQuery<MyFamily[], Error>({
    queryKey: ["myFamilies", userId],
    queryFn: fetchMyFamilies,
    enabled: !!session,
    staleTime: 30_000,
  });

  const activeFamilyId = useActiveFamily((state) =>
    userId ? state.selections[userId] ?? null : null,
  );
  const hydrated = useActiveFamily((state) => state.hydrated);
  const hydrate = useActiveFamily((state) => state.hydrate);
  const select = useActiveFamily((state) => state.select);

  useEffect(() => {
    void hydrate();
  }, [hydrate]);

  useEffect(() => {
    if (!userId || !query.data || !hydrated) return;
    const selectedIsAvailable =
      activeFamilyId !== null &&
      query.data.some((item) => item.family.id === activeFamilyId);
    if (!selectedIsAvailable) {
      void select(userId, query.data[0]?.family.id ?? null);
    }
  }, [userId, query.data, hydrated, activeFamilyId, select]);

  const family = useMemo(
    () => (hydrated && query.data ? resolveActiveFamily(query.data, activeFamilyId) : undefined),
    [hydrated, query.data, activeFamilyId],
  );

  return {
    family,
    families: query.data ?? [],
    isPending: query.isPending || !hydrated,
    isError: query.isError,
    refetch: query.refetch,
    setActiveFamily: async (familyId) => {
      // The id can come from a just-accepted invitation before the membership
      // query has refreshed; the next query result validates the selection.
      if (userId) await select(userId, familyId);
    },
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

export function useInvitationsQuery(familyId: string | undefined) {
  const { session } = useSession();
  return useQuery<InvitationRow[]>({
    queryKey: ["familyInvitations", familyId],
    queryFn: () => fetchInvitations(familyId as string),
    enabled: !!familyId && !!session,
    staleTime: 15_000,
  });
}

export function useInvitations(familyId: string | undefined): InvitationRow[] {
  const query = useInvitationsQuery(familyId);
  return query.data ?? [];
}

export function useInvalidateFamily(): () => Promise<void> {
  const queryClient = useQueryClient();
  return async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["myFamilies"] }),
      queryClient.invalidateQueries({ queryKey: ["familyMembers"] }),
      queryClient.invalidateQueries({ queryKey: ["familyInvitations"] }),
    ]);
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
