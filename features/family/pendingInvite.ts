// Keeps invitation links available across auth redirects and app restarts.
import * as SecureStore from "expo-secure-store";
import { create } from "zustand";

const STORAGE_KEY = "family-care-os.pending-invite.v1";

type PendingInviteState = {
  token: string | null;
  onboardingActive: boolean;
  hydrated: boolean;
  hydrating: boolean;
  tokenSet: boolean;
  hydrate: () => Promise<void>;
  setToken: (token: string | null) => Promise<void>;
  setOnboardingActive: (active: boolean) => void;
};

let hydrationPromise: Promise<void> | null = null;
let persistenceQueue: Promise<void> = Promise.resolve();

export const usePendingInvite = create<PendingInviteState>((set, get) => ({
  token: null,
  onboardingActive: false,
  hydrated: false,
  hydrating: false,
  tokenSet: false,

  hydrate: () => {
    if (get().hydrated) return Promise.resolve();
    if (hydrationPromise) return hydrationPromise;

    set({ hydrating: true });
    hydrationPromise = (async () => {
      try {
        const saved = await SecureStore.getItemAsync(STORAGE_KEY);
        if (!get().tokenSet && saved) {
          set({ token: saved });
        }
      } catch {
        // Continue without a saved invitation if secure storage is unavailable.
      } finally {
        set({ hydrated: true, hydrating: false });
        hydrationPromise = null;
      }
    })();

    return hydrationPromise;
  },

  setToken: async (token) => {
    set({ token, tokenSet: true, hydrated: true });
    persistenceQueue = persistenceQueue
      .then(async () => {
        if (token) {
          await SecureStore.setItemAsync(STORAGE_KEY, token);
        } else {
          await SecureStore.deleteItemAsync(STORAGE_KEY);
        }
      })
      .catch(() => {
        // Keep the in-memory token state even if persistence is unavailable.
      });
    await persistenceQueue;
  },

  setOnboardingActive: (onboardingActive) => set({ onboardingActive }),
}));

export function hydratePendingInvite(): Promise<void> {
  return usePendingInvite.getState().hydrate();
}
