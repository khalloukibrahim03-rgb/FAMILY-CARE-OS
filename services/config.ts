// App configuration: env parsing + server feature flags.
// The client bundle contains ONLY public values (URL + anon key).

import { z } from "zod";

const envSchema = z.object({
  EXPO_PUBLIC_SUPABASE_URL: z
    .string()
    .url("EXPO_PUBLIC_SUPABASE_URL must be a valid URL"),
  EXPO_PUBLIC_SUPABASE_ANON_KEY: z
    .string()
    .min(1, "EXPO_PUBLIC_SUPABASE_ANON_KEY is required"),
});

export type AppConfig = {
  supabaseUrl: string;
  supabaseAnonKey: string;
};

export function parseAppConfig(
  env: Record<string, string | undefined> = process.env as Record<string, string | undefined>,
): AppConfig {
  const parsed = envSchema.safeParse(env);
  if (!parsed.success) {
    throw new Error(
      "Missing app configuration. Copy .env.example to .env and set " +
        "EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY " +
        "(see docs/DEVELOPMENT.md). Never put the service-role key here.",
    );
  }
  return {
    supabaseUrl: parsed.data.EXPO_PUBLIC_SUPABASE_URL,
    supabaseAnonKey: parsed.data.EXPO_PUBLIC_SUPABASE_ANON_KEY,
  };
}

let cached: AppConfig | undefined;

// Memoized so importing this module never throws at import time (tests can
// call parseAppConfig directly with a controlled env).
export function getAppConfig(): AppConfig {
  cached ??= parseAppConfig();
  return cached;
}

// Server-side feature flag (payments) — surfaced read-only through the
// `app_config` view. NEVER derived from a client-side switch.
export type ServerConfig = { payments_enabled: boolean };
