// In-memory state for an invitation link and an onboarding flow that has
// already created or joined a family but has not reached the final step.
import { create } from "zustand";

type PendingInviteState = {
  token: string | null;
  onboardingActive: boolean;
  setToken: (token: string | null) => void;
  setOnboardingActive: (active: boolean) => void;
};

export const usePendingInvite = create<PendingInviteState>((set) => ({
  token: null,
  onboardingActive: false,
  setToken: (token) => set({ token }),
  setOnboardingActive: (onboardingActive) => set({ onboardingActive }),
}));
