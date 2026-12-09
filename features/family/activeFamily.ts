import * as SecureStore from "expo-secure-store";
import { create } from "zustand";

const STORAGE_KEY = "family-care-os.active-family.v1";

export type ActiveFamilySelection = {
  userId: string;
  familyId: string;
};

type ActiveFamilyState = {
  selection: ActiveFamilySelection | null;
  hydrated: boolean;
  hydrating: boolean;
  hydrate: () => Promise<void>;
  select: (userId: string, familyId: string | null) => Promise<void>;
};

export const useActiveFamily = create<ActiveFamilyState>((set, get) => ({
  selection: null,
  hydrated: false,
  hydrating: false,

  hydrate: async () => {
    if (get().hydrated || get().hydrating) return;
    set({ hydrating: true });
    try {
      const raw = await SecureStore.getItemAsync(STORAGE_KEY);
      if (raw) {
        const value: unknown = JSON.parse(raw);
        if (
          typeof value === "object" &&
          value !== null &&
          "userId" in value &&
          "familyId" in value &&
          typeof value.userId === "string" &&
          typeof value.familyId === "string"
        ) {
          set({ selection: { userId: value.userId, familyId: value.familyId } });
        }
      }
    } catch {
      // A corrupt or unavailable preference must never block family access.
      set({ selection: null });
    } finally {
      set({ hydrated: true, hydrating: false });
    }
  },

  select: async (userId, familyId) => {
    const selection = familyId ? { userId, familyId } : null;
    set({ selection });
    try {
      if (selection) {
        await SecureStore.setItemAsync(STORAGE_KEY, JSON.stringify(selection));
      } else {
        await SecureStore.deleteItemAsync(STORAGE_KEY);
      }
    } catch {
      // The in-memory selection remains usable for this app session.
    }
  },
}));
