// All Supabase Auth calls live here; screens never touch the client directly.
import * as ExpoLinking from "expo-linking";

import { supabase } from "@/services/supabase/client";
import type {
  ResetPasswordInput,
  ResetRequestInput,
  SignInInput,
  SignUpInput,
} from "./schemas";

export async function signIn(input: SignInInput): Promise<void> {
  const { error } = await supabase.auth.signInWithPassword({
    email: input.email,
    password: input.password,
  });
  if (error) throw error;
}

export async function signUp(input: SignUpInput): Promise<void> {
  const { error } = await supabase.auth.signUp({
    email: input.email,
    password: input.password,
    options: {
      data: { full_name: input.fullName },
      // deep link back into the app for verification / recovery
      emailRedirectTo: "familycareos://auth/callback",
    },
  });
  if (error) throw error;
}

export async function requestPasswordReset(input: ResetRequestInput): Promise<void> {
  const { error } = await supabase.auth.resetPasswordForEmail(input.email, {
    redirectTo: "familycareos://reset-password",
  });
  if (error) throw error;
}

export async function updatePassword(input: ResetPasswordInput): Promise<void> {
  const { error } = await supabase.auth.updateUser({ password: input.password });
  if (error) throw error;
}

export async function signOut(): Promise<void> {
  const { error } = await supabase.auth.signOut();
  if (error) throw error;
}

// Supabase may return implicit-flow tokens in the URL fragment or PKCE
// authorization codes in the query string. Support both callback formats.
export function getAuthCallbackParams(url: string): {
  accessToken?: string;
  refreshToken?: string;
  code?: string;
} {
  const parsed = ExpoLinking.parse(url);
  const fragmentParams = new URLSearchParams(
    (parsed.fragment ?? "").replace(/^[#?]/, ""),
  );
  const read = (key: string): string | undefined => {
    const value = parsed.queryParams?.[key];
    if (typeof value === "string" && value.length > 0) return value;
    if (Array.isArray(value) && typeof value[0] === "string") return value[0];
    return fragmentParams.get(key) ?? undefined;
  };
  return {
    accessToken: read("access_token"),
    refreshToken: read("refresh_token"),
    code: read("code"),
  };
}

export async function handleRecoveryUrl(url: string): Promise<boolean> {
  const { accessToken, refreshToken, code } = getAuthCallbackParams(url);
  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) throw error;
    return true;
  }
  if (accessToken && refreshToken) {
    const { error } = await supabase.auth.setSession({
      access_token: accessToken,
      refresh_token: refreshToken,
    });
    if (error) throw error;
    return true;
  }
  return false;
}

// Map common Supabase auth errors to i18n keys (UI never leaks raw errors).
export function mapAuthError(error: unknown): string {
  const code = (error as { code?: string } | null)?.code;
  const message = (error as { message?: string } | null)?.message ?? "";
  if (code === "invalid_credentials" || /invalid login credentials/i.test(message)) {
    return "auth.error.invalidCredentials";
  }
  if (code === "user_already_exists" || /already registered/i.test(message)) {
    return "auth.error.emailInUse";
  }
  if (code === "over_request_rate_limit" || /rate limit/i.test(message)) {
    return "auth.error.rateLimited";
  }
  return "common.error";
}
