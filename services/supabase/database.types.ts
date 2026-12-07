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
      family_posts: {
        Row: {
          id: string;
          family_id: string;
          author_id: string;
          content: string;
          post_type: "post" | "announcement" | "memory" | "birthday";
          visibility: "family" | "admins";
          created_at: string;
          updated_at: string;
        };
        Insert: {
          family_id: string;
          author_id: string;
          content?: string;
          post_type?: "post" | "announcement" | "memory" | "birthday";
          visibility?: "family" | "admins";
        };
        Update: {
          content?: string;
          post_type?: "post" | "announcement" | "memory" | "birthday";
          visibility?: "family" | "admins";
        };
        Relationships: [
          {
            foreignKeyName: "family_posts_family_id_fkey";
            columns: ["family_id"];
            isOneToOne: false;
            referencedRelation: "families";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "family_posts_author_id_fkey";
            columns: ["author_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      post_media: {
        Row: {
          id: string;
          post_id: string;
          family_id: string;
          media_type: "image" | "video" | "audio";
          storage_path: string;
          mime_type: string;
          width: number | null;
          height: number | null;
          duration_seconds: number | null;
          position: number;
          created_at: string;
        };
        Insert: {
          post_id: string;
          family_id: string;
          media_type: "image" | "video" | "audio";
          storage_path: string;
          mime_type: string;
          width?: number | null;
          height?: number | null;
          duration_seconds?: number | null;
          position?: number;
        };
        Update: { position?: number };
        Relationships: [
          {
            foreignKeyName: "post_media_post_id_fkey";
            columns: ["post_id"];
            isOneToOne: false;
            referencedRelation: "family_posts";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "post_media_family_id_fkey";
            columns: ["family_id"];
            isOneToOne: false;
            referencedRelation: "families";
            referencedColumns: ["id"];
          },
        ];
      };
      post_comments: {
        Row: {
          id: string;
          post_id: string;
          family_id: string;
          author_id: string;
          parent_comment_id: string | null;
          content: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          post_id: string;
          family_id: string;
          author_id: string;
          content: string;
          parent_comment_id?: string | null;
        };
        Update: { content?: string };
        Relationships: [
          {
            foreignKeyName: "post_comments_post_id_fkey";
            columns: ["post_id"];
            isOneToOne: false;
            referencedRelation: "family_posts";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "post_comments_family_id_fkey";
            columns: ["family_id"];
            isOneToOne: false;
            referencedRelation: "families";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "post_comments_author_id_fkey";
            columns: ["author_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "post_comments_parent_comment_id_fkey";
            columns: ["parent_comment_id"];
            isOneToOne: false;
            referencedRelation: "post_comments";
            referencedColumns: ["id"];
          },
        ];
      };
      post_reactions: {
        Row: {
          post_id: string;
          user_id: string;
          reaction: "like" | "love" | "celebrate";
          created_at: string;
        };
        Insert: { post_id: string; user_id: string; reaction: "like" | "love" | "celebrate" };
        Update: Record<string, never>;
        Relationships: [
          {
            foreignKeyName: "post_reactions_post_id_fkey";
            columns: ["post_id"];
            isOneToOne: false;
            referencedRelation: "family_posts";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "post_reactions_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      daily_checkins: {
        Row: {
          id: string;
          family_id: string;
          user_id: string;
          checked_in_at: string;
          source: "app" | "widget" | "voice";
          note: string | null;
          checkin_date: string; // generated: (checked_in_at at time zone 'utc')::date
        };
        Insert: {
          family_id: string;
          user_id: string;
          source?: "app" | "widget" | "voice";
          note?: string;
        };
        Update: Record<string, never>; // immutable records; delete+reinsert only
        Relationships: [
          {
            foreignKeyName: "daily_checkins_family_id_fkey";
            columns: ["family_id"];
            isOneToOne: false;
            referencedRelation: "families";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "daily_checkins_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      care_requests: {
        Row: {
          id: string;
          family_id: string;
          requested_by: string;
          request_type:
            | "call"
            | "medication"
            | "transportation"
            | "shopping"
            | "visit"
            | "general"
            | "custom";
          details: string;
          status: "open" | "claimed" | "resolved" | "cancelled";
          claimed_by: string | null;
          resolved_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          family_id: string;
          requested_by: string;
          request_type?:
            | "call"
            | "medication"
            | "transportation"
            | "shopping"
            | "visit"
            | "general"
            | "custom";
          details?: string;
        };
        Update: {
          status?: "open" | "claimed" | "resolved" | "cancelled";
          claimed_by?: string | null;
          resolved_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "care_requests_family_id_fkey";
            columns: ["family_id"];
            isOneToOne: false;
            referencedRelation: "families";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "care_requests_requested_by_fkey";
            columns: ["requested_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "care_requests_claimed_by_fkey";
            columns: ["claimed_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      care_tasks: {
        Row: {
          id: string;
          family_id: string;
          title: string;
          notes: string | null;
          priority: "low" | "medium" | "high";
          status: "open" | "in_progress" | "done" | "cancelled";
          due_date: string | null;
          recurrence: "daily" | "weekly" | "monthly" | null;
          created_by: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          family_id: string;
          title: string;
          notes?: string;
          priority?: "low" | "medium" | "high";
          status?: "open" | "in_progress" | "done" | "cancelled";
          due_date?: string | null;
          recurrence?: "daily" | "weekly" | "monthly" | null;
          created_by: string;
        };
        Update: {
          title?: string;
          notes?: string;
          priority?: "low" | "medium" | "high";
          status?: "open" | "in_progress" | "done" | "cancelled";
          due_date?: string | null;
          recurrence?: "daily" | "weekly" | "monthly" | null;
        };
        Relationships: [
          {
            foreignKeyName: "care_tasks_family_id_fkey";
            columns: ["family_id"];
            isOneToOne: false;
            referencedRelation: "families";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "care_tasks_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      task_assignments: {
        Row: {
          id: string;
          task_id: string;
          family_id: string;
          user_id: string;
          assigned_by: string;
          status: "assigned" | "accepted" | "completed" | "declined";
          completed_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          task_id: string;
          family_id: string;
          user_id: string;
          assigned_by: string;
          status?: "assigned" | "accepted" | "completed" | "declined";
        };
        Update: {
          status?: "assigned" | "accepted" | "completed" | "declined";
          completed_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "task_assignments_task_id_fkey";
            columns: ["task_id"];
            isOneToOne: false;
            referencedRelation: "care_tasks";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "task_assignments_family_id_fkey";
            columns: ["family_id"];
            isOneToOne: false;
            referencedRelation: "families";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "task_assignments_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "task_assignments_assigned_by_fkey";
            columns: ["assigned_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      medications: {
        Row: {
          id: string; family_id: string; name: string; dosage: string; instructions: string;
          start_date: string; end_date: string | null; responsible_member_id: string | null;
          refill_due_date: string | null; is_active: boolean; created_by: string;
          created_at: string; updated_at: string;
        };
        Insert: {
          family_id: string; name: string; dosage?: string; instructions?: string;
          start_date?: string; end_date?: string | null; responsible_member_id?: string | null;
          refill_due_date?: string | null; is_active?: boolean; created_by: string;
        };
        Update: {
          name?: string; dosage?: string; instructions?: string; start_date?: string;
          end_date?: string | null; responsible_member_id?: string | null;
          refill_due_date?: string | null; is_active?: boolean;
        };
        Relationships: [
          { foreignKeyName: "medications_family_id_fkey"; columns: ["family_id"]; isOneToOne: false; referencedRelation: "families"; referencedColumns: ["id"] },
          { foreignKeyName: "medications_responsible_member_id_fkey"; columns: ["responsible_member_id"]; isOneToOne: false; referencedRelation: "profiles"; referencedColumns: ["id"] },
          { foreignKeyName: "medications_created_by_fkey"; columns: ["created_by"]; isOneToOne: false; referencedRelation: "profiles"; referencedColumns: ["id"] }
        ];
      };
      medication_schedules: {
        Row: {
          id: string; medication_id: string; family_id: string; time_of_day: string;
          days_of_week: string; dosage: string | null; is_active: boolean;
          created_at: string; updated_at: string;
        };
        Insert: {
          medication_id: string; family_id: string; time_of_day: string;
          days_of_week?: string; dosage?: string | null; is_active?: boolean;
        };
        Update: {
          time_of_day?: string; days_of_week?: string; dosage?: string | null; is_active?: boolean;
        };
        Relationships: [
          { foreignKeyName: "medication_schedules_medication_id_fkey"; columns: ["medication_id"]; isOneToOne: false; referencedRelation: "medications"; referencedColumns: ["id"] },
          { foreignKeyName: "medication_schedules_family_id_fkey"; columns: ["family_id"]; isOneToOne: false; referencedRelation: "families"; referencedColumns: ["id"] }
        ];
      };
      medication_logs: {
        Row: {
          id: string; medication_id: string; schedule_id: string | null; family_id: string;
          logged_by: string; scheduled_for: string | null; taken: boolean; note: string;
          logged_at: string;
        };
        Insert: {
          medication_id: string; schedule_id?: string | null; family_id: string;
          logged_by: string; scheduled_for?: string | null; taken: boolean; note?: string;
        };
        Update: { taken?: boolean; note?: string };
        Relationships: [
          { foreignKeyName: "medication_logs_medication_id_fkey"; columns: ["medication_id"]; isOneToOne: false; referencedRelation: "medications"; referencedColumns: ["id"] },
          { foreignKeyName: "medication_logs_schedule_id_fkey"; columns: ["schedule_id"]; isOneToOne: false; referencedRelation: "medication_schedules"; referencedColumns: ["id"] },
          { foreignKeyName: "medication_logs_family_id_fkey"; columns: ["family_id"]; isOneToOne: false; referencedRelation: "families"; referencedColumns: ["id"] },
          { foreignKeyName: "medication_logs_logged_by_fkey"; columns: ["logged_by"]; isOneToOne: false; referencedRelation: "profiles"; referencedColumns: ["id"] }
        ];
      };
      appointments: {
        Row: {
          id: string; family_id: string; title: string; category: "medical" | "personal" | "family" | "other";
          location: string | null; appointment_at: string; duration_minutes: number | null;
          transport_assigned_to: string | null; notes: string | null;
          status: "scheduled" | "completed" | "cancelled"; created_by: string;
          created_at: string; updated_at: string;
        };
        Insert: {
          family_id: string; title: string; category?: "medical" | "personal" | "family" | "other";
          location?: string | null; appointment_at: string; duration_minutes?: number | null;
          transport_assigned_to?: string | null; notes?: string | null; created_by: string;
          status?: "scheduled" | "completed" | "cancelled";
        };
        Update: {
          title?: string; category?: "medical" | "personal" | "family" | "other";
          location?: string | null; appointment_at?: string; duration_minutes?: number | null;
          transport_assigned_to?: string | null; notes?: string | null;
          status?: "scheduled" | "completed" | "cancelled";
        };
        Relationships: [
          { foreignKeyName: "appointments_family_id_fkey"; columns: ["family_id"]; isOneToOne: false; referencedRelation: "families"; referencedColumns: ["id"] },
          { foreignKeyName: "appointments_transport_assigned_to_fkey"; columns: ["transport_assigned_to"]; isOneToOne: false; referencedRelation: "profiles"; referencedColumns: ["id"] },
          { foreignKeyName: "appointments_created_by_fkey"; columns: ["created_by"]; isOneToOne: false; referencedRelation: "profiles"; referencedColumns: ["id"] }
        ];
      };
      medications: {
        Row: { id:string; family_id:string; name:string; dosage:string; instructions:string; start_date:string; end_date:string|null; responsible_member_id:string|null; refill_due_date:string|null; is_active:boolean; created_by:string; created_at:string; updated_at:string };
        Insert: { family_id:string; name:string; dosage?:string; instructions?:string; start_date?:string; end_date?:string|null; responsible_member_id?:string|null; refill_due_date?:string|null; is_active?:boolean; created_by:string };
        Update: { name?:string; dosage?:string; instructions?:string; start_date?:string; end_date?:string|null; responsible_member_id?:string|null; refill_due_date?:string|null; is_active?:boolean };
        Relationships: [
          { foreignKeyName:"medications_family_id_fkey"; columns:["family_id"]; isOneToOne:false; referencedRelation:"families"; referencedColumns:["id"] },
          { foreignKeyName:"medications_responsible_member_id_fkey"; columns:["responsible_member_id"]; isOneToOne:false; referencedRelation:"profiles"; referencedColumns:["id"] },
          { foreignKeyName:"medications_created_by_fkey"; columns:["created_by"]; isOneToOne:false; referencedRelation:"profiles"; referencedColumns:["id"] }
        ];
      };
      medication_schedules: {
        Row: { id:string; medication_id:string; family_id:string; time_of_day:string; days_of_week:string; dosage:string|null; is_active:boolean; created_at:string; updated_at:string };
        Insert: { medication_id:string; family_id:string; time_of_day:string; days_of_week?:string; dosage?:string|null; is_active?:boolean };
        Update: { time_of_day?:string; days_of_week?:string; dosage?:string|null; is_active?:boolean };
        Relationships: [
          { foreignKeyName:"medication_schedules_medication_id_fkey"; columns:["medication_id"]; isOneToOne:false; referencedRelation:"medications"; referencedColumns:["id"] },
          { foreignKeyName:"medication_schedules_family_id_fkey"; columns:["family_id"]; isOneToOne:false; referencedRelation:"families"; referencedColumns:["id"] }
        ];
      };
      medication_logs: {
        Row: { id:string; medication_id:string; schedule_id:string|null; family_id:string; logged_by:string; scheduled_for:string|null; taken:boolean; note:string|null; logged_at:string };
        Insert: { medication_id:string; schedule_id?:string|null; family_id:string; logged_by:string; scheduled_for?:string|null; taken:boolean; note?:string|null };
        Update: { taken?:boolean; note?:string|null };
        Relationships: [
          { foreignKeyName:"medication_logs_medication_id_fkey"; columns:["medication_id"]; isOneToOne:false; referencedRelation:"medications"; referencedColumns:["id"] },
          { foreignKeyName:"medication_logs_schedule_id_fkey"; columns:["schedule_id"]; isOneToOne:false; referencedRelation:"medication_schedules"; referencedColumns:["id"] },
          { foreignKeyName:"medication_logs_family_id_fkey"; columns:["family_id"]; isOneToOne:false; referencedRelation:"families"; referencedColumns:["id"] },
          { foreignKeyName:"medication_logs_logged_by_fkey"; columns:["logged_by"]; isOneToOne:false; referencedRelation:"profiles"; referencedColumns:["id"] }
        ];
      };
      appointments: {
        Row: { id:string; family_id:string; title:string; category:"medical"|"personal"|"family"|"other"; location:string|null; appointment_at:string; duration_minutes:number|null; transport_assigned_to:string|null; notes:string|null; status:"scheduled"|"completed"|"cancelled"; created_by:string; created_at:string; updated_at:string };
        Insert: { family_id:string; title:string; category?:"medical"|"personal"|"family"|"other"; location?:string|null; appointment_at:string; duration_minutes?:number|null; transport_assigned_to?:string|null; notes?:string|null; created_by:string; status?:"scheduled"|"completed"|"cancelled" };
        Update: { title?:string; category?:"medical"|"personal"|"family"|"other"; location?:string|null; appointment_at?:string; duration_minutes?:number|null; transport_assigned_to?:string|null; notes?:string|null; status?:"scheduled"|"completed"|"cancelled" };
        Relationships: [
          { foreignKeyName:"appointments_family_id_fkey"; columns:["family_id"]; isOneToOne:false; referencedRelation:"families"; referencedColumns:["id"] },
          { foreignKeyName:"appointments_transport_assigned_to_fkey"; columns:["transport_assigned_to"]; isOneToOne:false; referencedRelation:"profiles"; referencedColumns:["id"] },
          { foreignKeyName:"appointments_created_by_fkey"; columns:["created_by"]; isOneToOne:false; referencedRelation:"profiles"; referencedColumns:["id"] }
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
