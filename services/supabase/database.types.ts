// Placeholder database types.
// TODO: regenerate from the live project with
//   npx supabase gen types typescript --linked > services/supabase/database.types.ts
// This hand-written placeholder covers what Phases 1-2 touch; it is replaced
// wholesale by generated types as soon as a Supabase project exists.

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
        Relationships: [];
      };
      families: {
        Row: {
          id: string;
          name: string;
          timezone: string;
          checkin_expected_at: string;
          checkin_grace_minutes: number;
          rotation_enabled: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: { name: string; timezone?: string };
        Update: {
          name?: string;
          timezone?: string;
          checkin_expected_at?: string;
          checkin_grace_minutes?: number;
          rotation_enabled?: boolean;
        };
        Relationships: [];
      };
      family_members: {
        Row: {
          family_id: string;
          user_id: string;
          role: "owner" | "admin" | "parent" | "member";
          display_name: string;
          permissions: {
            viewCheckins: boolean;
            viewRequests: boolean;
            manageMedications: boolean;
            manageAppointments: boolean;
          };
          rotation_order: number | null;
          invited_by: string | null;
          joined_at: string;
        };
        Insert: {
          family_id: string;
          user_id: string;
          role?: "owner" | "admin" | "parent" | "member";
          display_name?: string;
          permissions?: Database["public"]["Tables"]["family_members"]["Row"]["permissions"];
          invited_by?: string | null;
        };
        Update: {
          role?: "owner" | "admin" | "parent" | "member";
          display_name?: string;
          permissions?: Database["public"]["Tables"]["family_members"]["Row"]["permissions"];
          rotation_order?: number | null;
        };
        Relationships: [
          {
            foreignKeyName: "family_members_family_id_fkey";
            columns: ["family_id"];
            isOneToOne: false;
            referencedRelation: "families";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "family_members_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      family_invitations: {
        Row: {
          id: string;
          family_id: string;
          invited_by: string | null;
          email: string;
          token_hash: string;
          role: "admin" | "parent" | "member";
          status: "pending" | "accepted" | "revoked";
          expires_at: string;
          accepted_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: Record<string, never>; // created only via create_invitation()
        Update: { status?: "pending" | "accepted" | "revoked" };
        Relationships: [
          {
            foreignKeyName: "family_invitations_family_id_fkey";
            columns: ["family_id"];
            isOneToOne: false;
            referencedRelation: "families";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "family_invitations_invited_by_fkey";
            columns: ["invited_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      notification_preferences: {
        Row: {
          user_id: string;
          family_id: string;
          prefs: Record<string, unknown>;
          updated_at: string;
        };
        Insert: { user_id: string; family_id: string; prefs?: Record<string, unknown> };
        Update: { prefs?: Record<string, unknown> };
        Relationships: [
          {
            foreignKeyName: "notification_preferences_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "notification_preferences_family_id_fkey";
            columns: ["family_id"];
            isOneToOne: false;
            referencedRelation: "families";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: Record<string, never>;
    Functions: {
      create_family: { Args: { p_name: string; p_timezone?: string }; Returns: string };
      create_invitation: {
        Args: { p_family_id: string; p_email: string; p_role: "admin" | "parent" | "member" };
        Returns: string;
      };
      accept_invitation: { Args: { p_token: string }; Returns: string };
      revoke_invitation: { Args: { p_invitation_id: string }; Returns: null };
    };
    Enums: Record<string, never>;
  };
};
