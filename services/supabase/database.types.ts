// Placeholder database types.
// TODO(Phase 2): regenerate from the live project with
//   npx supabase gen types typescript --linked > services/supabase/database.types.ts
// This placeholder keeps the compiler green until the Supabase project exists;
// it intentionally covers only what Phase 1 touches.

export type Database = {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          email: string;
          full_name: string;
          avatar_path: string | null;
          app_role: "user" | "admin";
          locale: "en" | "ar" | "fr";
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          email: string;
          full_name?: string;
          avatar_path?: string | null;
          app_role?: "user" | "admin";
          locale?: "en" | "ar" | "fr";
        };
        Update: {
          full_name?: string;
          avatar_path?: string | null;
          locale?: "en" | "ar" | "fr";
        };
      };
    };
    Views: Record<string, never>;
    Functions: {
      create_family: { Args: { p_name: string; p_timezone?: string }; Returns: string };
      accept_invitation: { Args: { p_token: string }; Returns: string };
    };
    Enums: Record<string, never>;
  };
};
