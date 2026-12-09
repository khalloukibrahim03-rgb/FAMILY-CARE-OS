export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      app_ratings: {
        Row: {
          comment: string | null
          created_at: string
          ease_of_use: number | null
          favorite_feature: string | null
          helps_family: boolean | null
          id: string
          rating: number
          rating_date: string | null
          user_id: string
          would_recommend: boolean | null
        }
        ComputedFields: never
        Insert: {
          comment?: string | null
          created_at?: string
          ease_of_use?: number | null
          favorite_feature?: string | null
          helps_family?: boolean | null
          id?: string
          rating: number
          rating_date?: never
          user_id: string
          would_recommend?: boolean | null
        }
        Update: {
          comment?: string | null
          created_at?: string
          ease_of_use?: number | null
          favorite_feature?: string | null
          helps_family?: boolean | null
          id?: string
          rating?: number
          rating_date?: never
          user_id?: string
          would_recommend?: boolean | null
        }
        Relationships: [
          {
            foreignKeyName: "app_ratings_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      appointments: {
        Row: {
          appointment_at: string
          category: string
          created_at: string
          created_by: string
          duration_minutes: number | null
          family_id: string
          id: string
          location: string | null
          notes: string | null
          status: string
          title: string
          transport_assigned_to: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          appointment_at: string
          category?: string
          created_at?: string
          created_by: string
          duration_minutes?: number | null
          family_id: string
          id?: string
          location?: string | null
          notes?: string | null
          status?: string
          title: string
          transport_assigned_to?: string | null
          updated_at?: string
        }
        Update: {
          appointment_at?: string
          category?: string
          created_at?: string
          created_by?: string
          duration_minutes?: number | null
          family_id?: string
          id?: string
          location?: string | null
          notes?: string | null
          status?: string
          title?: string
          transport_assigned_to?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "appointments_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "appointments_family_id_fkey"
            columns: ["family_id"]
            isOneToOne: false
            referencedRelation: "families"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "appointments_transport_assigned_to_fkey"
            columns: ["transport_assigned_to"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      audit_logs: {
        Row: {
          action: string
          actor_id: string | null
          created_at: string
          details: NonNullable<Json>
          entity: string
          entity_id: string | null
          family_id: string | null
          id: number
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          created_at?: string
          details?: NonNullable<Json>
          entity: string
          entity_id?: string | null
          family_id?: string | null
          id?: never
        }
        Update: {
          action?: string
          actor_id?: string | null
          created_at?: string
          details?: NonNullable<Json>
          entity?: string
          entity_id?: string | null
          family_id?: string | null
          id?: never
        }
        Relationships: [
          {
            foreignKeyName: "audit_logs_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      bug_reports: {
        Row: {
          app_version: string | null
          created_at: string
          description: string
          device_type: string | null
          id: string
          admin_notes: string | null
          os_version: string | null
          screenshot_path: string | null
          status: string
          title: string
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          app_version?: string | null
          created_at?: string
          description: string
          device_type?: string | null
          id?: string
          admin_notes?: string | null
          os_version?: string | null
          screenshot_path?: string | null
          status?: string
          title: string
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          app_version?: string | null
          created_at?: string
          description?: string
          device_type?: string | null
          id?: string
          admin_notes?: string | null
          os_version?: string | null
          screenshot_path?: string | null
          status?: string
          title?: string
          updated_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "bug_reports_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      care_reminder_jobs: {
        Row: {
          attempt_count: number
          available_at: string
          created_at: string
          dedupe_key: string
          family_id: string
          id: string
          last_error_code: string | null
          locked_until: string | null
          payload: NonNullable<Json>
          processed_at: string | null
          recipient_id: string
          reminder_kind: string
          scheduled_for: string
          source_id: string
          source_type: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          attempt_count?: number
          available_at: string
          created_at?: string
          dedupe_key: string
          family_id: string
          id?: string
          last_error_code?: string | null
          locked_until?: string | null
          payload?: NonNullable<Json>
          processed_at?: string | null
          recipient_id: string
          reminder_kind: string
          scheduled_for: string
          source_id: string
          source_type: string
          status?: string
          updated_at?: string
        }
        Update: {
          attempt_count?: number
          available_at?: string
          created_at?: string
          dedupe_key?: string
          family_id?: string
          id?: string
          last_error_code?: string | null
          locked_until?: string | null
          payload?: NonNullable<Json>
          processed_at?: string | null
          recipient_id?: string
          reminder_kind?: string
          scheduled_for?: string
          source_id?: string
          source_type?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "care_reminder_jobs_family_id_fkey"
            columns: ["family_id"]
            isOneToOne: false
            referencedRelation: "families"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "care_reminder_jobs_recipient_id_fkey"
            columns: ["recipient_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      care_requests: {
        Row: {
          claimed_by: string | null
          created_at: string
          details: string
          family_id: string
          id: string
          request_type: string
          requested_by: string
          resolved_at: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          claimed_by?: string | null
          created_at?: string
          details?: string
          family_id: string
          id?: string
          request_type: string
          requested_by: string
          resolved_at?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          claimed_by?: string | null
          created_at?: string
          details?: string
          family_id?: string
          id?: string
          request_type?: string
          requested_by?: string
          resolved_at?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "care_requests_claimed_by_fkey"
            columns: ["claimed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "care_requests_family_id_fkey"
            columns: ["family_id"]
            isOneToOne: false
            referencedRelation: "families"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "care_requests_requested_by_fkey"
            columns: ["requested_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      care_tasks: {
        Row: {
          created_at: string
          created_by: string
          due_date: string | null
          family_id: string
          id: string
          notes: string | null
          priority: string
          recurrence: string | null
          status: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by: string
          due_date?: string | null
          family_id: string
          id?: string
          notes?: string | null
          priority?: string
          recurrence?: string | null
          status?: string
          title: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string
          due_date?: string | null
          family_id?: string
          id?: string
          notes?: string | null
          priority?: string
          recurrence?: string | null
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "care_tasks_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "care_tasks_family_id_fkey"
            columns: ["family_id"]
            isOneToOne: false
            referencedRelation: "families"
            referencedColumns: ["id"]
          },
        ]
      }
      daily_checkins: {
        Row: {
          checked_in_at: string
          checkin_date: string | null
          family_id: string
          id: string
          note: string | null
          source: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          checked_in_at?: string
          checkin_date?: never
          family_id: string
          id?: string
          note?: string | null
          source?: string
          user_id: string
        }
        Update: {
          checked_in_at?: string
          checkin_date?: never
          family_id?: string
          id?: string
          note?: string | null
          source?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "daily_checkins_family_id_fkey"
            columns: ["family_id"]
            isOneToOne: false
            referencedRelation: "families"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "daily_checkins_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      families: {
        Row: {
          checkin_expected_at: string
          checkin_grace_minutes: number
          created_at: string
          deletion_pending: boolean
          id: string
          name: string
          rotation_enabled: boolean
          timezone: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          checkin_expected_at?: string
          checkin_grace_minutes?: number
          created_at?: string
          deletion_pending?: boolean
          id?: string
          name: string
          rotation_enabled?: boolean
          timezone?: string
          updated_at?: string
        }
        Update: {
          checkin_expected_at?: string
          checkin_grace_minutes?: number
          created_at?: string
          deletion_pending?: boolean
          id?: string
          name?: string
          rotation_enabled?: boolean
          timezone?: string
          updated_at?: string
        }
        Relationships: []
      }
      family_albums: {
        Row: {
          cover_path: string | null
          created_at: string
          created_by: string
          description: string | null
          family_id: string
          id: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          cover_path?: string | null
          created_at?: string
          created_by: string
          description?: string | null
          family_id: string
          id?: string
          title: string
          updated_at?: string
        }
        Update: {
          cover_path?: string | null
          created_at?: string
          created_by?: string
          description?: string | null
          family_id?: string
          id?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "family_albums_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "family_albums_family_id_fkey"
            columns: ["family_id"]
            isOneToOne: false
            referencedRelation: "families"
            referencedColumns: ["id"]
          },
        ]
      }
      family_events: {
        Row: {
          created_at: string
          created_by: string
          event_date: string
          event_type: string
          family_id: string
          id: string
          notes: string | null
          recurrence: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by: string
          event_date: string
          event_type?: string
          family_id: string
          id?: string
          notes?: string | null
          recurrence?: string
          title: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string
          event_date?: string
          event_type?: string
          family_id?: string
          id?: string
          notes?: string | null
          recurrence?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "family_events_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "family_events_family_id_fkey"
            columns: ["family_id"]
            isOneToOne: false
            referencedRelation: "families"
            referencedColumns: ["id"]
          },
        ]
      }
      family_invitations: {
        Row: {
          accepted_at: string | null
          created_at: string
          email: string
          expires_at: string
          family_id: string
          id: string
          invited_by: string | null
          role: Database["public"]["Enums"]["family_member_role"]
          status: string
          token_hash: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string | null
          created_at?: string
          email: string
          expires_at?: string
          family_id: string
          id?: string
          invited_by?: string | null
          role?: Database["public"]["Enums"]["family_member_role"]
          status?: string
          token_hash: string
          updated_at?: string
        }
        Update: {
          accepted_at?: string | null
          created_at?: string
          email?: string
          expires_at?: string
          family_id?: string
          id?: string
          invited_by?: string | null
          role?: Database["public"]["Enums"]["family_member_role"]
          status?: string
          token_hash?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "family_invitations_family_id_fkey"
            columns: ["family_id"]
            isOneToOne: false
            referencedRelation: "families"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "family_invitations_invited_by_fkey"
            columns: ["invited_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      family_members: {
        Row: {
          display_name: string
          family_id: string
          invited_by: string | null
          joined_at: string
          permissions: NonNullable<Json>
          role: Database["public"]["Enums"]["family_member_role"]
          rotation_order: number | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          display_name?: string
          family_id: string
          invited_by?: string | null
          joined_at?: string
          permissions?: NonNullable<Json>
          role?: Database["public"]["Enums"]["family_member_role"]
          rotation_order?: number | null
          user_id: string
        }
        Update: {
          display_name?: string
          family_id?: string
          invited_by?: string | null
          joined_at?: string
          permissions?: NonNullable<Json>
          role?: Database["public"]["Enums"]["family_member_role"]
          rotation_order?: number | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "family_members_family_id_fkey"
            columns: ["family_id"]
            isOneToOne: false
            referencedRelation: "families"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "family_members_invited_by_fkey"
            columns: ["invited_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "family_members_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      family_memories: {
        Row: {
          album_id: string | null
          created_at: string
          created_by: string
          description: string | null
          family_id: string
          id: string
          media_type: string
          memory_date: string
          storage_path: string | null
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          album_id?: string | null
          created_at?: string
          created_by: string
          description?: string | null
          family_id: string
          id?: string
          media_type: string
          memory_date?: string
          storage_path?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          album_id?: string | null
          created_at?: string
          created_by?: string
          description?: string | null
          family_id?: string
          id?: string
          media_type?: string
          memory_date?: string
          storage_path?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "family_memories_album_id_fkey"
            columns: ["album_id"]
            isOneToOne: false
            referencedRelation: "family_albums"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "family_memories_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "family_memories_family_id_fkey"
            columns: ["family_id"]
            isOneToOne: false
            referencedRelation: "families"
            referencedColumns: ["id"]
          },
        ]
      }
      family_posts: {
        Row: {
          author_id: string
          content: string
          created_at: string
          family_id: string
          id: string
          post_type: string
          updated_at: string
          visibility: Database["public"]["Enums"]["post_visibility"]
        }
        ComputedFields: never
        Insert: {
          author_id: string
          content?: string
          created_at?: string
          family_id: string
          id?: string
          post_type?: string
          updated_at?: string
          visibility?: Database["public"]["Enums"]["post_visibility"]
        }
        Update: {
          author_id?: string
          content?: string
          created_at?: string
          family_id?: string
          id?: string
          post_type?: string
          updated_at?: string
          visibility?: Database["public"]["Enums"]["post_visibility"]
        }
        Relationships: [
          {
            foreignKeyName: "family_posts_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "family_posts_family_id_fkey"
            columns: ["family_id"]
            isOneToOne: false
            referencedRelation: "families"
            referencedColumns: ["id"]
          },
        ]
      }
      feature_requests: {
        Row: {
          category: string
          created_at: string
          description: string
          id: string
          admin_notes: string | null
          status: Database["public"]["Enums"]["feedback_status"]
          title: string
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          category?: string
          created_at?: string
          description: string
          id?: string
          admin_notes?: string | null
          status?: Database["public"]["Enums"]["feedback_status"]
          title: string
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          category?: string
          created_at?: string
          description?: string
          id?: string
          admin_notes?: string | null
          status?: Database["public"]["Enums"]["feedback_status"]
          title?: string
          updated_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "feature_requests_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      feedback: {
        Row: {
          created_at: string
          id: string
          message: string
          reply_email: string | null
          user_id: string | null
          wants_reply: boolean
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          message: string
          reply_email?: string | null
          user_id?: string | null
          wants_reply?: boolean
        }
        Update: {
          created_at?: string
          id?: string
          message?: string
          reply_email?: string | null
          user_id?: string | null
          wants_reply?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "feedback_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      feedback_admin_notes: {
        Row: {
          created_at: string
          created_by: string | null
          entity: string
          entity_id: string
          id: string
          note: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          entity: string
          entity_id: string
          id?: string
          note: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          entity?: string
          entity_id?: string
          id?: string
          note?: string
        }
        Relationships: [
          {
            foreignKeyName: "feedback_admin_notes_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      medication_logs: {
        Row: {
          family_id: string
          id: string
          logged_at: string
          logged_by: string
          medication_id: string
          note: string | null
          schedule_id: string | null
          scheduled_for: string | null
          taken: boolean
        }
        ComputedFields: never
        Insert: {
          family_id: string
          id?: string
          logged_at?: string
          logged_by: string
          medication_id: string
          note?: string | null
          schedule_id?: string | null
          scheduled_for?: string | null
          taken: boolean
        }
        Update: {
          family_id?: string
          id?: string
          logged_at?: string
          logged_by?: string
          medication_id?: string
          note?: string | null
          schedule_id?: string | null
          scheduled_for?: string | null
          taken?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "medication_logs_family_id_fkey"
            columns: ["family_id"]
            isOneToOne: false
            referencedRelation: "families"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "medication_logs_logged_by_fkey"
            columns: ["logged_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "medication_logs_medication_id_fkey"
            columns: ["medication_id"]
            isOneToOne: false
            referencedRelation: "medications"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "medication_logs_schedule_id_fkey"
            columns: ["schedule_id"]
            isOneToOne: false
            referencedRelation: "medication_schedules"
            referencedColumns: ["id"]
          },
        ]
      }
      medication_schedules: {
        Row: {
          created_at: string
          days_of_week: string
          dosage: string | null
          family_id: string
          id: string
          is_active: boolean
          medication_id: string
          time_of_day: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          days_of_week?: string
          dosage?: string | null
          family_id: string
          id?: string
          is_active?: boolean
          medication_id: string
          time_of_day: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          days_of_week?: string
          dosage?: string | null
          family_id?: string
          id?: string
          is_active?: boolean
          medication_id?: string
          time_of_day?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "medication_schedules_family_id_fkey"
            columns: ["family_id"]
            isOneToOne: false
            referencedRelation: "families"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "medication_schedules_medication_id_fkey"
            columns: ["medication_id"]
            isOneToOne: false
            referencedRelation: "medications"
            referencedColumns: ["id"]
          },
        ]
      }
      medications: {
        Row: {
          created_at: string
          created_by: string
          dosage: string
          end_date: string | null
          family_id: string
          id: string
          instructions: string
          is_active: boolean
          name: string
          refill_due_date: string | null
          responsible_member_id: string | null
          start_date: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by: string
          dosage?: string
          end_date?: string | null
          family_id: string
          id?: string
          instructions?: string
          is_active?: boolean
          name: string
          refill_due_date?: string | null
          responsible_member_id?: string | null
          start_date?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string
          dosage?: string
          end_date?: string | null
          family_id?: string
          id?: string
          instructions?: string
          is_active?: boolean
          name?: string
          refill_due_date?: string | null
          responsible_member_id?: string | null
          start_date?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "medications_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "medications_family_id_fkey"
            columns: ["family_id"]
            isOneToOne: false
            referencedRelation: "families"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "medications_responsible_member_id_fkey"
            columns: ["responsible_member_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      notification_preferences: {
        Row: {
          family_id: string
          prefs: NonNullable<Json>
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          family_id: string
          prefs?: NonNullable<Json>
          updated_at?: string
          user_id: string
        }
        Update: {
          family_id?: string
          prefs?: NonNullable<Json>
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notification_preferences_family_id_fkey"
            columns: ["family_id"]
            isOneToOne: false
            referencedRelation: "families"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notification_preferences_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          body: string
          data: NonNullable<Json>
          dedupe_key: string | null
          deep_link: string | null
          family_id: string | null
          id: string
          read_at: string | null
          recipient_id: string
          sent_at: string
          title: string
          type: string
        }
        ComputedFields: never
        Insert: {
          body?: string
          data?: NonNullable<Json>
          dedupe_key?: string | null
          deep_link?: string | null
          family_id?: string | null
          id?: string
          read_at?: string | null
          recipient_id: string
          sent_at?: string
          title: string
          type: string
        }
        Update: {
          body?: string
          data?: NonNullable<Json>
          dedupe_key?: string | null
          deep_link?: string | null
          family_id?: string | null
          id?: string
          read_at?: string | null
          recipient_id?: string
          sent_at?: string
          title?: string
          type?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_family_id_fkey"
            columns: ["family_id"]
            isOneToOne: false
            referencedRelation: "families"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_recipient_id_fkey"
            columns: ["recipient_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_events: {
        Row: {
          created_at: string
          event_type: string
          external_id: string | null
          id: string
          payload: NonNullable<Json>
          processed: boolean
          processed_at: string | null
          provider: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          event_type: string
          external_id?: string | null
          id?: string
          payload?: NonNullable<Json>
          processed?: boolean
          processed_at?: string | null
          provider: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          event_type?: string
          external_id?: string | null
          id?: string
          payload?: NonNullable<Json>
          processed?: boolean
          processed_at?: string | null
          provider?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "payment_events_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      post_comments: {
        Row: {
          author_id: string
          content: string
          created_at: string
          family_id: string
          id: string
          parent_comment_id: string | null
          post_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          author_id: string
          content: string
          created_at?: string
          family_id: string
          id?: string
          parent_comment_id?: string | null
          post_id: string
          updated_at?: string
        }
        Update: {
          author_id?: string
          content?: string
          created_at?: string
          family_id?: string
          id?: string
          parent_comment_id?: string | null
          post_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "post_comments_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "post_comments_family_id_fkey"
            columns: ["family_id"]
            isOneToOne: false
            referencedRelation: "families"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "post_comments_parent_comment_id_fkey"
            columns: ["parent_comment_id"]
            isOneToOne: false
            referencedRelation: "post_comments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "post_comments_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "family_posts"
            referencedColumns: ["id"]
          },
        ]
      }
      post_media: {
        Row: {
          created_at: string
          duration_seconds: number | null
          family_id: string
          height: number | null
          id: string
          media_type: string
          mime_type: string
          position: number
          post_id: string
          storage_path: string
          width: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          duration_seconds?: number | null
          family_id: string
          height?: number | null
          id?: string
          media_type: string
          mime_type: string
          position?: number
          post_id: string
          storage_path: string
          width?: number | null
        }
        Update: {
          created_at?: string
          duration_seconds?: number | null
          family_id?: string
          height?: number | null
          id?: string
          media_type?: string
          mime_type?: string
          position?: number
          post_id?: string
          storage_path?: string
          width?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "post_media_family_id_fkey"
            columns: ["family_id"]
            isOneToOne: false
            referencedRelation: "families"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "post_media_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "family_posts"
            referencedColumns: ["id"]
          },
        ]
      }
      post_reactions: {
        Row: {
          created_at: string
          post_id: string
          reaction: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          post_id: string
          reaction: string
          user_id: string
        }
        Update: {
          created_at?: string
          post_id?: string
          reaction?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "post_reactions_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "family_posts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "post_reactions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          app_role: string
          avatar_path: string | null
          created_at: string
          deletion_pending: boolean
          email: string
          full_name: string
          id: string
          locale: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          app_role?: string
          avatar_path?: string | null
          created_at?: string
          deletion_pending?: boolean
          email: string
          full_name?: string
          id: string
          locale?: string
          updated_at?: string
        }
        Update: {
          app_role?: string
          avatar_path?: string | null
          created_at?: string
          deletion_pending?: boolean
          email?: string
          full_name?: string
          id?: string
          locale?: string
          updated_at?: string
        }
        Relationships: []
      }
      subscription_plans: {
        Row: {
          features: NonNullable<Json>
          is_active: boolean
          limits: NonNullable<Json>
          name: string
          plan_code: string
          price_annual_cents: number | null
          price_monthly_cents: number
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          features?: NonNullable<Json>
          is_active?: boolean
          limits?: NonNullable<Json>
          name: string
          plan_code: string
          price_annual_cents?: number | null
          price_monthly_cents: number
          sort_order?: number
        }
        Update: {
          features?: NonNullable<Json>
          is_active?: boolean
          limits?: NonNullable<Json>
          name?: string
          plan_code?: string
          price_annual_cents?: number | null
          price_monthly_cents?: number
          sort_order?: number
        }
        Relationships: []
      }
      subscriptions: {
        Row: {
          cancel_at_period_end: boolean
          created_at: string
          current_period_end: string | null
          current_period_start: string | null
          external_subscription_id: string | null
          id: string
          plan_code: string
          platform: string
          provider: string | null
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          cancel_at_period_end?: boolean
          created_at?: string
          current_period_end?: string | null
          current_period_start?: string | null
          external_subscription_id?: string | null
          id?: string
          plan_code: string
          platform?: string
          provider?: string | null
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          cancel_at_period_end?: boolean
          created_at?: string
          current_period_end?: string | null
          current_period_start?: string | null
          external_subscription_id?: string | null
          id?: string
          plan_code?: string
          platform?: string
          provider?: string | null
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "subscriptions_plan_code_fkey"
            columns: ["plan_code"]
            isOneToOne: false
            referencedRelation: "subscription_plans"
            referencedColumns: ["plan_code"]
          },
          {
            foreignKeyName: "subscriptions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      system_settings: {
        Row: {
          description: string
          key: string
          updated_at: string
          updated_by: string | null
          value: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          description?: string
          key: string
          updated_at?: string
          updated_by?: string | null
          value: NonNullable<Json>
        }
        Update: {
          description?: string
          key?: string
          updated_at?: string
          updated_by?: string | null
          value?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "system_settings_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      task_assignments: {
        Row: {
          assigned_by: string
          completed_at: string | null
          created_at: string
          family_id: string
          id: string
          status: string
          task_id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          assigned_by: string
          completed_at?: string | null
          created_at?: string
          family_id: string
          id?: string
          status?: string
          task_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          assigned_by?: string
          completed_at?: string | null
          created_at?: string
          family_id?: string
          id?: string
          status?: string
          task_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "task_assignments_assigned_by_fkey"
            columns: ["assigned_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "task_assignments_family_id_fkey"
            columns: ["family_id"]
            isOneToOne: false
            referencedRelation: "families"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "task_assignments_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "care_tasks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "task_assignments_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      app_config: {
        Row: {
          key: string | null
          value: Json | null
        }
        ComputedFields: never
        Insert: {
          key?: string | null
          value?: Json | null
        }
        Update: {
          key?: string | null
          value?: Json | null
        }
        Relationships: []
      }
    }
    Functions: {
      toggle_post_reaction: {
        Args: { p_post_id: string; p_reaction: string }
        Returns: boolean
      }
      get_admin_metrics: {
        Args: Record<PropertyKey, never>
        Returns: {
          total_users: number
          total_families: number
          active_subscriptions: number
          paid_subscriptions: number
        }[]
      }
      is_platform_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
      accept_invitation: { Args: { p_token: string }; Returns: string }
      claim_due_care_reminders: {
        Args: { p_limit?: number }
        Returns: {
          attempt_count: number
          available_at: string
          created_at: string
          dedupe_key: string
          family_id: string
          id: string
          last_error_code: string | null
          locked_until: string | null
          payload: NonNullable<Json>
          processed_at: string | null
          recipient_id: string
          reminder_kind: string
          scheduled_for: string
          source_id: string
          source_type: string
          status: string
          updated_at: string
        }[]
        SetofOptions: {
          from: "*"
          to: "care_reminder_jobs"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      complete_family_task_assignment: {
        Args: {
          p_task_id: string
          p_assignment_id: string
        }
        Returns: undefined
      }
      create_family_medication: {
        Args: {
          p_family_id: string
          p_created_by: string
          p_name: string
          p_dosage?: string
          p_instructions?: string
          p_start_date?: string
          p_end_date?: string | null
          p_responsible_member_id?: string | null
          p_schedule_times?: string[]
        }
        Returns: string
      }
      create_family_task: {
        Args: {
          p_family_id: string
          p_created_by: string
          p_title: string
          p_notes?: string
          p_priority?: string
          p_due_date?: string | null
          p_recurrence?: string | null
          p_assignee_ids?: string[]
        }
        Returns: string
      }
      create_family: {
        Args: { p_name: string; p_timezone?: string }
        Returns: string
      }
      create_invitation: {
        Args: {
          p_email: string
          p_family_id: string
          p_role?: Database["public"]["Enums"]["family_member_role"]
        }
        Returns: string
      }
      enqueue_upcoming_medication_reminders: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      finalize_account_deletion: { Args: { p_user: string }; Returns: string[] }
      prepare_account_deletion: { Args: { p_user: string }; Returns: string[] }
      process_due_care_reminders: { Args: { p_limit?: number }; Returns: Json }
      revoke_invitation: {
        Args: { p_invitation_id: string }
        Returns: undefined
      }
    }
    Enums: {
      family_member_role: "owner" | "admin" | "parent" | "member"
      feedback_status:
        | "received"
        | "under_review"
        | "planned"
        | "in_development"
        | "completed"
        | "not_planned"
      post_visibility: "family" | "admins"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      family_member_role: ["owner", "admin", "parent", "member"],
      feedback_status: [
        "received",
        "under_review",
        "planned",
        "in_development",
        "completed",
        "not_planned",
      ],
      post_visibility: ["family", "admins"],
    },
  },
} as const
