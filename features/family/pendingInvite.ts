// Tiny client store for a pending invitation token captured from a deep
// link before the user is signed in (familycareos://invite?token=...).
import { create } from "zustand";

export function isValidInvitationToken(token: string): boolean {
  // create_invitation generates 32 random bytes encoded as 64 lowercase hex chars.
  return /^[a-f0-9]{64}$/.test(token);
}

type PendingInviteState = {
  token: string | null;
  setToken: (token: string | null) => void;
};

export const usePendingInvite = create<PendingInviteState>((set) => ({
  token: null,
  setToken: (token) => set({ token: token && isValidInvitationToken(token) ? token : null }),
}));
