// Tiny client store for a pending invitation token captured from a deep
// link before the user is signed in (familycareos://invite?token=...).
import { create } from "zustand";

type PendingInviteState = {
  token: string | null;
  setToken: (token: string | null) => void;
};

export const usePendingInvite = create<PendingInviteState>((set) => ({
  token: null,
  setToken: (token) => set({ token }),
}));
