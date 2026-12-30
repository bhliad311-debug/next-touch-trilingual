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
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      access_invitation_attempts: {
        Row: {
          attempted_at: string
          id: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          attempted_at?: string
          id?: never
          user_id: string
        }
        Update: {
          attempted_at?: string
          id?: never
          user_id?: string
        }
        Relationships: []
      }
      access_invitations: {
        Row: {
          athlete_id: string | null
          claimed_at: string | null
          claimed_by: string | null
          created_at: string
          created_by: string
          expires_at: string
          id: string
          organization_id: string
          ref: string
          resolution: string | null
          resolved_at: string | null
          resolved_by: string | null
          revoked_at: string | null
          revoked_by: string | null
          role: Database["public"]["Enums"]["app_role"]
          team_id: string
          token_hash: string
        }
        ComputedFields: never
        Insert: {
          athlete_id?: string | null
          claimed_at?: string | null
          claimed_by?: string | null
          created_at?: string
          created_by: string
          expires_at: string
          id?: string
          organization_id: string
          ref: string
          resolution?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          revoked_at?: string | null
          revoked_by?: string | null
          role: Database["public"]["Enums"]["app_role"]
          team_id: string
          token_hash: string
        }
        Update: {
          athlete_id?: string | null
          claimed_at?: string | null
          claimed_by?: string | null
          created_at?: string
          created_by?: string
          expires_at?: string
          id?: string
          organization_id?: string
          ref?: string
          resolution?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          revoked_at?: string | null
          revoked_by?: string | null
          role?: Database["public"]["Enums"]["app_role"]
          team_id?: string
          token_hash?: string
        }
        Relationships: [
          {
            foreignKeyName: "access_invitations_athlete_fk"
            columns: ["athlete_id", "team_id", "organization_id"]
            isOneToOne: false
            referencedRelation: "athletes"
            referencedColumns: ["id", "team_id", "organization_id"]
          },
          {
            foreignKeyName: "access_invitations_team_id_organization_id_fkey"
            columns: ["team_id", "organization_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id", "organization_id"]
          },
        ]
      }
      account_access: {
        Row: {
          created_at: string
          reviewed_at: string | null
          reviewed_by: string | null
          state: Database["public"]["Enums"]["account_state"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          state?: Database["public"]["Enums"]["account_state"]
          user_id: string
        }
        Update: {
          created_at?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          state?: Database["public"]["Enums"]["account_state"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "account_access_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      account_review_events: {
        Row: {
          action: string
          actor_id: string
          created_at: string
          details: NonNullable<Json>
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id: string
          created_at?: string
          details?: NonNullable<Json>
          id?: string
          user_id: string
        }
        Update: {
          action?: string
          actor_id?: string
          created_at?: string
          details?: NonNullable<Json>
          id?: string
          user_id?: string
        }
        Relationships: []
      }
      adult_wellness_items: {
        Row: {
          archived_at: string | null
          body: string
          created_at: string
          id: string
          kind: string
          professional_label: string
          source: string
          title: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          archived_at?: string | null
          body?: string
          created_at?: string
          id?: string
          kind: string
          professional_label?: string
          source: string
          title: string
          user_id: string
        }
        Update: {
          archived_at?: string | null
          body?: string
          created_at?: string
          id?: string
          kind?: string
          professional_label?: string
          source?: string
          title?: string
          user_id?: string
        }
        Relationships: []
      }
      ai_requests: {
        Row: {
          action: string
          created_at: string
          error_code: string | null
          finished_at: string | null
          id: string
          input_tokens: number | null
          latency_ms: number | null
          model: string
          output_tokens: number | null
          prompt_version: string
          status: string
          team_id: string
          user_id: string
          validation: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          action: string
          created_at?: string
          error_code?: string | null
          finished_at?: string | null
          id?: string
          input_tokens?: number | null
          latency_ms?: number | null
          model: string
          output_tokens?: number | null
          prompt_version: string
          status?: string
          team_id: string
          user_id: string
          validation?: NonNullable<Json>
        }
        Update: {
          action?: string
          created_at?: string
          error_code?: string | null
          finished_at?: string | null
          id?: string
          input_tokens?: number | null
          latency_ms?: number | null
          model?: string
          output_tokens?: number | null
          prompt_version?: string
          status?: string
          team_id?: string
          user_id?: string
          validation?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "ai_requests_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_settings: {
        Row: {
          enabled: boolean
          id: boolean
          monthly_request_ceiling: number
          monthly_token_ceiling: number
          per_team_daily: number
          per_user_daily: number
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          enabled?: boolean
          id?: boolean
          monthly_request_ceiling?: number
          monthly_token_ceiling?: number
          per_team_daily?: number
          per_user_daily?: number
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          enabled?: boolean
          id?: boolean
          monthly_request_ceiling?: number
          monthly_token_ceiling?: number
          per_team_daily?: number
          per_user_daily?: number
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      announcements: {
        Row: {
          archived_at: string | null
          archived_by: string | null
          author_id: string
          body: string
          created_at: string
          id: string
          locale: string
          organization_id: string
          team_id: string
          title: string
        }
        ComputedFields: never
        Insert: {
          archived_at?: string | null
          archived_by?: string | null
          author_id?: string
          body: string
          created_at?: string
          id?: string
          locale: string
          organization_id: string
          team_id: string
          title: string
        }
        Update: {
          archived_at?: string | null
          archived_by?: string | null
          author_id?: string
          body?: string
          created_at?: string
          id?: string
          locale?: string
          organization_id?: string
          team_id?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "announcements_team_id_organization_id_fkey"
            columns: ["team_id", "organization_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id", "organization_id"]
          },
        ]
      }
      assessment_corrections: {
        Row: {
          actor_id: string
          after: NonNullable<Json>
          assessment_id: string
          before: NonNullable<Json>
          created_at: string
          id: string
          reason: string
          team_id: string
        }
        ComputedFields: never
        Insert: {
          actor_id: string
          after: NonNullable<Json>
          assessment_id: string
          before: NonNullable<Json>
          created_at?: string
          id?: string
          reason: string
          team_id: string
        }
        Update: {
          actor_id?: string
          after?: NonNullable<Json>
          assessment_id?: string
          before?: NonNullable<Json>
          created_at?: string
          id?: string
          reason?: string
          team_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "assessment_corrections_assessment_id_fkey"
            columns: ["assessment_id"]
            isOneToOne: false
            referencedRelation: "assessments"
            referencedColumns: ["id"]
          },
        ]
      }
      assessment_protocols: {
        Row: {
          created_at: string
          created_by: string
          difficulty: string
          id: string
          organization_id: string
          skill: string
          texts: NonNullable<Json>
          version: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by: string
          difficulty: string
          id?: string
          organization_id: string
          skill: string
          texts: NonNullable<Json>
          version: number
        }
        Update: {
          created_at?: string
          created_by?: string
          difficulty?: string
          id?: string
          organization_id?: string
          skill?: string
          texts?: NonNullable<Json>
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "assessment_protocols_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      assessments: {
        Row: {
          athlete_id: string
          attempts: number | null
          conditions: string
          created_at: string
          id: string
          observed_on: string
          protocol_id: string
          published: boolean
          recorder_id: string
          revision: number
          source: string
          successes: number | null
          team_id: string
        }
        ComputedFields: never
        Insert: {
          athlete_id: string
          attempts?: number | null
          conditions?: string
          created_at?: string
          id?: string
          observed_on: string
          protocol_id: string
          published?: boolean
          recorder_id: string
          revision?: number
          source: string
          successes?: number | null
          team_id: string
        }
        Update: {
          athlete_id?: string
          attempts?: number | null
          conditions?: string
          created_at?: string
          id?: string
          observed_on?: string
          protocol_id?: string
          published?: boolean
          recorder_id?: string
          revision?: number
          source?: string
          successes?: number | null
          team_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "assessments_athlete_id_fkey"
            columns: ["athlete_id"]
            isOneToOne: false
            referencedRelation: "athletes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assessments_protocol_id_fkey"
            columns: ["protocol_id"]
            isOneToOne: false
            referencedRelation: "assessment_protocols"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assessments_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      athlete_card_reads: {
        Row: {
          read_at: string
          update_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          read_at?: string
          update_id: string
          user_id: string
        }
        Update: {
          read_at?: string
          update_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "athlete_card_reads_update_id_fkey"
            columns: ["update_id"]
            isOneToOne: false
            referencedRelation: "athlete_card_updates"
            referencedColumns: ["id"]
          },
        ]
      }
      athlete_card_receipts: {
        Row: {
          actor: string
          athlete_id: string
          created_at: string
          operation_id: string
          payload: NonNullable<Json>
          previous: Json | null
          result: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          actor: string
          athlete_id: string
          created_at?: string
          operation_id: string
          payload: NonNullable<Json>
          previous?: Json | null
          result: NonNullable<Json>
        }
        Update: {
          actor?: string
          athlete_id?: string
          created_at?: string
          operation_id?: string
          payload?: NonNullable<Json>
          previous?: Json | null
          result?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "athlete_card_receipts_athlete_id_fkey"
            columns: ["athlete_id"]
            isOneToOne: false
            referencedRelation: "athletes"
            referencedColumns: ["id"]
          },
        ]
      }
      athlete_card_updates: {
        Row: {
          athlete_id: string
          created_at: string
          id: string
          kind: string
          target_id: string
        }
        ComputedFields: never
        Insert: {
          athlete_id: string
          created_at?: string
          id?: string
          kind: string
          target_id: string
        }
        Update: {
          athlete_id?: string
          created_at?: string
          id?: string
          kind?: string
          target_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "athlete_card_updates_athlete_id_fkey"
            columns: ["athlete_id"]
            isOneToOne: false
            referencedRelation: "athletes"
            referencedColumns: ["id"]
          },
        ]
      }
      athlete_cards: {
        Row: {
          accent: string
          athlete_id: string
          dominant_hand: string | null
          hitting_arm: string | null
          jersey: number | null
          position: string | null
          revision: number
        }
        ComputedFields: never
        Insert: {
          accent?: string
          athlete_id: string
          dominant_hand?: string | null
          hitting_arm?: string | null
          jersey?: number | null
          position?: string | null
          revision?: number
        }
        Update: {
          accent?: string
          athlete_id?: string
          dominant_hand?: string | null
          hitting_arm?: string | null
          jersey?: number | null
          position?: string | null
          revision?: number
        }
        Relationships: [
          {
            foreignKeyName: "athlete_cards_athlete_id_fkey"
            columns: ["athlete_id"]
            isOneToOne: true
            referencedRelation: "athletes"
            referencedColumns: ["id"]
          },
        ]
      }
      athlete_eligibility: {
        Row: {
          athlete_id: string
          band: string
          id: string
          organization_id: string
          team_id: string
          verified_at: string
          verified_by: string
        }
        ComputedFields: never
        Insert: {
          athlete_id: string
          band: string
          id?: string
          organization_id: string
          team_id: string
          verified_at?: string
          verified_by: string
        }
        Update: {
          athlete_id?: string
          band?: string
          id?: string
          organization_id?: string
          team_id?: string
          verified_at?: string
          verified_by?: string
        }
        Relationships: [
          {
            foreignKeyName: "athlete_eligibility_athlete_id_team_id_organization_id_fkey"
            columns: ["athlete_id", "team_id", "organization_id"]
            isOneToOne: false
            referencedRelation: "athletes"
            referencedColumns: ["id", "team_id", "organization_id"]
          },
        ]
      }
      athlete_numeric_goals: {
        Row: {
          active: boolean
          athlete_id: string
          baseline: number | null
          due_on: string | null
          method: string
          metric: string
          revision: number
          shoes: string
          target: number
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          athlete_id: string
          baseline?: number | null
          due_on?: string | null
          method: string
          metric: string
          revision: number
          shoes: string
          target: number
        }
        Update: {
          active?: boolean
          athlete_id?: string
          baseline?: number | null
          due_on?: string | null
          method?: string
          metric?: string
          revision?: number
          shoes?: string
          target?: number
        }
        Relationships: [
          {
            foreignKeyName: "athlete_numeric_goals_athlete_id_fkey"
            columns: ["athlete_id"]
            isOneToOne: true
            referencedRelation: "athletes"
            referencedColumns: ["id"]
          },
        ]
      }
      athlete_self_build: {
        Row: {
          athlete_id: string
          granted_at: string
          granted_by: string
          id: string
          organization_id: string
          revoked_at: string | null
          revoked_by: string | null
          team_id: string
        }
        ComputedFields: never
        Insert: {
          athlete_id: string
          granted_at?: string
          granted_by: string
          id?: string
          organization_id: string
          revoked_at?: string | null
          revoked_by?: string | null
          team_id: string
        }
        Update: {
          athlete_id?: string
          granted_at?: string
          granted_by?: string
          id?: string
          organization_id?: string
          revoked_at?: string | null
          revoked_by?: string | null
          team_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "athlete_self_build_athlete_id_team_id_organization_id_fkey"
            columns: ["athlete_id", "team_id", "organization_id"]
            isOneToOne: false
            referencedRelation: "athletes"
            referencedColumns: ["id", "team_id", "organization_id"]
          },
        ]
      }
      athletes: {
        Row: {
          active: boolean
          age_group: string
          created_at: string
          grade: number | null
          id: string
          jersey_number: number | null
          name: string
          organization_id: string
          primary_position: string | null
          secondary_position: string | null
          team_id: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          age_group?: string
          created_at?: string
          grade?: number | null
          id?: string
          jersey_number?: number | null
          name: string
          organization_id: string
          primary_position?: string | null
          secondary_position?: string | null
          team_id: string
          user_id?: string | null
        }
        Update: {
          active?: boolean
          age_group?: string
          created_at?: string
          grade?: number | null
          id?: string
          jersey_number?: number | null
          name?: string
          organization_id?: string
          primary_position?: string | null
          secondary_position?: string | null
          team_id?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "athletes_team_id_organization_id_fkey"
            columns: ["team_id", "organization_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id", "organization_id"]
          },
          {
            foreignKeyName: "athletes_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      attendance: {
        Row: {
          athlete_id: string
          marked_at: string
          marked_by: string
          organization_id: string
          session_id: string
          state: string
          team_id: string
        }
        ComputedFields: never
        Insert: {
          athlete_id: string
          marked_at?: string
          marked_by?: string
          organization_id: string
          session_id: string
          state?: string
          team_id: string
        }
        Update: {
          athlete_id?: string
          marked_at?: string
          marked_by?: string
          organization_id?: string
          session_id?: string
          state?: string
          team_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "attendance_athlete_id_team_id_organization_id_fkey"
            columns: ["athlete_id", "team_id", "organization_id"]
            isOneToOne: false
            referencedRelation: "athletes"
            referencedColumns: ["id", "team_id", "organization_id"]
          },
          {
            foreignKeyName: "attendance_session_id_team_id_organization_id_fkey"
            columns: ["session_id", "team_id", "organization_id"]
            isOneToOne: false
            referencedRelation: "team_sessions"
            referencedColumns: ["id", "team_id", "organization_id"]
          },
        ]
      }
      attendance_history: {
        Row: {
          actor_id: string
          athlete_id: string
          id: string
          reason: string
          recorded_at: string
          session_id: string
          state: string
          team_id: string
        }
        ComputedFields: never
        Insert: {
          actor_id: string
          athlete_id: string
          id?: string
          reason?: string
          recorded_at?: string
          session_id: string
          state: string
          team_id: string
        }
        Update: {
          actor_id?: string
          athlete_id?: string
          id?: string
          reason?: string
          recorded_at?: string
          session_id?: string
          state?: string
          team_id?: string
        }
        Relationships: []
      }
      child_acknowledgements: {
        Row: {
          athlete_id: string
          explanation_id: string
          id: string
          locale: string
          operation_id: string
          organization_id: string
          recorded_at: string
          team_id: string
          user_id: string
          version: string
        }
        ComputedFields: never
        Insert: {
          athlete_id: string
          explanation_id: string
          id?: string
          locale: string
          operation_id: string
          organization_id: string
          recorded_at?: string
          team_id: string
          user_id: string
          version: string
        }
        Update: {
          athlete_id?: string
          explanation_id?: string
          id?: string
          locale?: string
          operation_id?: string
          organization_id?: string
          recorded_at?: string
          team_id?: string
          user_id?: string
          version?: string
        }
        Relationships: [
          {
            foreignKeyName: "child_acknowledgements_athlete_id_team_id_organization_id_fkey"
            columns: ["athlete_id", "team_id", "organization_id"]
            isOneToOne: false
            referencedRelation: "athletes"
            referencedColumns: ["id", "team_id", "organization_id"]
          },
          {
            foreignKeyName: "child_acknowledgements_explanation_id_fkey"
            columns: ["explanation_id"]
            isOneToOne: false
            referencedRelation: "child_explanations"
            referencedColumns: ["id"]
          },
        ]
      }
      child_document_receipts: {
        Row: {
          athlete_id: string
          decision: string
          document_id: string
          guardian_link_id: string
          id: string
          kind: string
          locale: string
          operation_id: string
          organization_id: string
          recorded_at: string
          signer_id: string
          team_id: string
          version: string
        }
        ComputedFields: never
        Insert: {
          athlete_id: string
          decision: string
          document_id: string
          guardian_link_id: string
          id?: string
          kind: string
          locale: string
          operation_id: string
          organization_id: string
          recorded_at?: string
          signer_id: string
          team_id: string
          version: string
        }
        Update: {
          athlete_id?: string
          decision?: string
          document_id?: string
          guardian_link_id?: string
          id?: string
          kind?: string
          locale?: string
          operation_id?: string
          organization_id?: string
          recorded_at?: string
          signer_id?: string
          team_id?: string
          version?: string
        }
        Relationships: [
          {
            foreignKeyName: "child_document_receipts_athlete_id_team_id_organization_id_fkey"
            columns: ["athlete_id", "team_id", "organization_id"]
            isOneToOne: false
            referencedRelation: "athletes"
            referencedColumns: ["id", "team_id", "organization_id"]
          },
          {
            foreignKeyName: "child_document_receipts_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "legal_documents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "child_document_receipts_guardian_link_id_fkey"
            columns: ["guardian_link_id"]
            isOneToOne: false
            referencedRelation: "guardian_links"
            referencedColumns: ["id"]
          },
        ]
      }
      child_explanations: {
        Row: {
          approved: boolean
          body: string
          created_at: string
          id: string
          locale: string
          revision: number
          version: string
        }
        ComputedFields: never
        Insert: {
          approved?: boolean
          body: string
          created_at?: string
          id?: string
          locale: string
          revision?: never
          version: string
        }
        Update: {
          approved?: boolean
          body?: string
          created_at?: string
          id?: string
          locale?: string
          revision?: never
          version?: string
        }
        Relationships: []
      }
      concern_requests: {
        Row: {
          acknowledged_at: string | null
          acknowledged_by: string | null
          author_id: string
          body: string
          category: string
          created_at: string
          id: string
          shared_with_staff: boolean
          team_id: string
        }
        ComputedFields: never
        Insert: {
          acknowledged_at?: string | null
          acknowledged_by?: string | null
          author_id: string
          body?: string
          category: string
          created_at?: string
          id?: string
          shared_with_staff: boolean
          team_id: string
        }
        Update: {
          acknowledged_at?: string | null
          acknowledged_by?: string | null
          author_id?: string
          body?: string
          category?: string
          created_at?: string
          id?: string
          shared_with_staff?: boolean
          team_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "concern_requests_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      consent_history: {
        Row: {
          athlete_id: string
          granted: boolean
          guardian_link_id: string
          id: string
          locale: string
          organization_id: string
          purpose: string
          signed_at: string
          signer_id: string
          team_id: string
          text_id: string
          text_snapshot: string
          version: number
        }
        ComputedFields: never
        Insert: {
          athlete_id: string
          granted: boolean
          guardian_link_id: string
          id?: string
          locale: string
          organization_id: string
          purpose: string
          signed_at?: string
          signer_id: string
          team_id: string
          text_id: string
          text_snapshot: string
          version: number
        }
        Update: {
          athlete_id?: string
          granted?: boolean
          guardian_link_id?: string
          id?: string
          locale?: string
          organization_id?: string
          purpose?: string
          signed_at?: string
          signer_id?: string
          team_id?: string
          text_id?: string
          text_snapshot?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "consent_history_athlete_id_team_id_organization_id_fkey"
            columns: ["athlete_id", "team_id", "organization_id"]
            isOneToOne: false
            referencedRelation: "athletes"
            referencedColumns: ["id", "team_id", "organization_id"]
          },
          {
            foreignKeyName: "consent_history_guardian_link_id_fkey"
            columns: ["guardian_link_id"]
            isOneToOne: false
            referencedRelation: "guardian_links"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "consent_history_text_id_fkey"
            columns: ["text_id"]
            isOneToOne: false
            referencedRelation: "consent_texts"
            referencedColumns: ["id"]
          },
        ]
      }
      consent_texts: {
        Row: {
          approved: boolean
          body: string
          created_at: string
          created_by: string
          id: string
          locale: string
          organization_id: string
          purpose: string
          version: number
        }
        ComputedFields: never
        Insert: {
          approved?: boolean
          body: string
          created_at?: string
          created_by: string
          id?: string
          locale: string
          organization_id: string
          purpose: string
          version: number
        }
        Update: {
          approved?: boolean
          body?: string
          created_at?: string
          created_by?: string
          id?: string
          locale?: string
          organization_id?: string
          purpose?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "consent_texts_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      content_reviewer_scopes: {
        Row: {
          basis: string
          domain: string
          granted_at: string
          granted_by: string
          id: string
          locale: string
          revoked_at: string | null
          revoked_by: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          basis: string
          domain: string
          granted_at?: string
          granted_by: string
          id?: string
          locale: string
          revoked_at?: string | null
          revoked_by?: string | null
          user_id: string
        }
        Update: {
          basis?: string
          domain?: string
          granted_at?: string
          granted_by?: string
          id?: string
          locale?: string
          revoked_at?: string | null
          revoked_by?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "content_reviewer_scopes_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      court_operations: {
        Row: {
          actor_id: string
          created_at: string
          operation_id: string
          payload: NonNullable<Json>
          plan_id: string
        }
        ComputedFields: never
        Insert: {
          actor_id: string
          created_at?: string
          operation_id: string
          payload: NonNullable<Json>
          plan_id: string
        }
        Update: {
          actor_id?: string
          created_at?: string
          operation_id?: string
          payload?: NonNullable<Json>
          plan_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "court_operations_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "court_plans"
            referencedColumns: ["id"]
          },
        ]
      }
      court_plan_drafts: {
        Row: {
          base_revision: number
          payload: NonNullable<Json>
          plan_id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          base_revision?: number
          payload: NonNullable<Json>
          plan_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          base_revision?: number
          payload?: NonNullable<Json>
          plan_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      court_plans: {
        Row: {
          blocks: NonNullable<Json>
          created_by: string
          equipment: string
          id: string
          logistics: NonNullable<Json>
          minutes: number
          organization_id: string
          participants: number
          review_state: string
          revision: number
          starts_at: string
          team_id: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          blocks: NonNullable<Json>
          created_by: string
          equipment?: string
          id: string
          logistics?: NonNullable<Json>
          minutes: number
          organization_id: string
          participants: number
          review_state?: string
          revision?: number
          starts_at: string
          team_id: string
          title: string
          updated_at?: string
        }
        Update: {
          blocks?: NonNullable<Json>
          created_by?: string
          equipment?: string
          id?: string
          logistics?: NonNullable<Json>
          minutes?: number
          organization_id?: string
          participants?: number
          review_state?: string
          revision?: number
          starts_at?: string
          team_id?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "court_plans_team_id_organization_id_fkey"
            columns: ["team_id", "organization_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id", "organization_id"]
          },
        ]
      }
      court_run_corrections: {
        Row: {
          actor_id: string
          after: NonNullable<Json>
          before: NonNullable<Json>
          created_at: string
          from_revision: number
          id: string
          reason: string
          run_id: string
          team_id: string
        }
        ComputedFields: never
        Insert: {
          actor_id: string
          after: NonNullable<Json>
          before: NonNullable<Json>
          created_at?: string
          from_revision: number
          id?: string
          reason: string
          run_id: string
          team_id: string
        }
        Update: {
          actor_id?: string
          after?: NonNullable<Json>
          before?: NonNullable<Json>
          created_at?: string
          from_revision?: number
          id?: string
          reason?: string
          run_id?: string
          team_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "court_run_corrections_run_id_fkey"
            columns: ["run_id"]
            isOneToOne: false
            referencedRelation: "court_runs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "court_run_corrections_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      court_runs: {
        Row: {
          current_index: number
          finished_at: string | null
          id: string
          next_focus: string
          notes: string
          organization_id: string
          plan_id: string
          results: NonNullable<Json>
          revision: number
          running_since: string | null
          snapshot: NonNullable<Json>
          started_at: string
          state: string
          team_id: string
        }
        ComputedFields: never
        Insert: {
          current_index?: number
          finished_at?: string | null
          id?: string
          next_focus?: string
          notes?: string
          organization_id: string
          plan_id: string
          results?: NonNullable<Json>
          revision?: number
          running_since?: string | null
          snapshot: NonNullable<Json>
          started_at?: string
          state: string
          team_id: string
        }
        Update: {
          current_index?: number
          finished_at?: string | null
          id?: string
          next_focus?: string
          notes?: string
          organization_id?: string
          plan_id?: string
          results?: NonNullable<Json>
          revision?: number
          running_since?: string | null
          snapshot?: NonNullable<Json>
          started_at?: string
          state?: string
          team_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "court_runs_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: true
            referencedRelation: "court_plans"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "court_runs_team_id_organization_id_fkey"
            columns: ["team_id", "organization_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id", "organization_id"]
          },
        ]
      }
      dev_events: {
        Row: {
          action: string
          actor_id: string
          athlete_id: string
          created_at: string
          details: NonNullable<Json>
          id: string
          target_id: string
          team_id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id: string
          athlete_id: string
          created_at?: string
          details?: NonNullable<Json>
          id?: string
          target_id: string
          team_id: string
        }
        Update: {
          action?: string
          actor_id?: string
          athlete_id?: string
          created_at?: string
          details?: NonNullable<Json>
          id?: string
          target_id?: string
          team_id?: string
        }
        Relationships: []
      }
      dev_evidence: {
        Row: {
          assessment_id: string | null
          athlete_id: string
          confidence: string
          created_at: string
          created_by: string
          id: string
          kind: string
          limitations: string
          observed_on: string
          report_id: string | null
          shared: boolean
          statement: string
          team_id: string
          withdrawn_at: string | null
        }
        ComputedFields: never
        Insert: {
          assessment_id?: string | null
          athlete_id: string
          confidence: string
          created_at?: string
          created_by: string
          id?: string
          kind: string
          limitations?: string
          observed_on: string
          report_id?: string | null
          shared?: boolean
          statement: string
          team_id: string
          withdrawn_at?: string | null
        }
        Update: {
          assessment_id?: string | null
          athlete_id?: string
          confidence?: string
          created_at?: string
          created_by?: string
          id?: string
          kind?: string
          limitations?: string
          observed_on?: string
          report_id?: string | null
          shared?: boolean
          statement?: string
          team_id?: string
          withdrawn_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "dev_evidence_assessment_id_fkey"
            columns: ["assessment_id"]
            isOneToOne: false
            referencedRelation: "assessments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dev_evidence_athlete_id_fkey"
            columns: ["athlete_id"]
            isOneToOne: false
            referencedRelation: "athletes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dev_evidence_report_id_fkey"
            columns: ["report_id"]
            isOneToOne: false
            referencedRelation: "dev_reports"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dev_evidence_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      dev_evidence_responses: {
        Row: {
          author_id: string
          author_role: string
          body: string
          created_at: string
          evidence_id: string
          id: string
          stance: string
          team_id: string
        }
        ComputedFields: never
        Insert: {
          author_id: string
          author_role: string
          body?: string
          created_at?: string
          evidence_id: string
          id?: string
          stance: string
          team_id: string
        }
        Update: {
          author_id?: string
          author_role?: string
          body?: string
          created_at?: string
          evidence_id?: string
          id?: string
          stance?: string
          team_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "dev_evidence_responses_evidence_id_fkey"
            columns: ["evidence_id"]
            isOneToOne: false
            referencedRelation: "dev_evidence"
            referencedColumns: ["id"]
          },
        ]
      }
      dev_plan_responses: {
        Row: {
          author_id: string
          body: string
          created_at: string
          id: string
          stance: string
          team_id: string
          version_id: string
        }
        ComputedFields: never
        Insert: {
          author_id: string
          body?: string
          created_at?: string
          id?: string
          stance: string
          team_id: string
          version_id: string
        }
        Update: {
          author_id?: string
          body?: string
          created_at?: string
          id?: string
          stance?: string
          team_id?: string
          version_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "dev_plan_responses_version_id_fkey"
            columns: ["version_id"]
            isOneToOne: false
            referencedRelation: "dev_plan_versions"
            referencedColumns: ["id"]
          },
        ]
      }
      dev_plan_versions: {
        Row: {
          author_id: string
          created_at: string
          equipment: string
          evidence_ids: string[]
          exercise_version_ids: string[]
          focus: string
          id: string
          lesson_version_ids: string[]
          minutes: number
          plan_id: string
          review_note: string
          review_on: string
          reviewed_at: string | null
          reviewer_id: string | null
          scope_id: string | null
          sessions_per_week: number
          status: string
          success_criterion: string
          team_id: string
          version: number
        }
        ComputedFields: never
        Insert: {
          author_id: string
          created_at?: string
          equipment?: string
          evidence_ids?: string[]
          exercise_version_ids?: string[]
          focus: string
          id?: string
          lesson_version_ids?: string[]
          minutes: number
          plan_id: string
          review_note?: string
          review_on: string
          reviewed_at?: string | null
          reviewer_id?: string | null
          scope_id?: string | null
          sessions_per_week: number
          status?: string
          success_criterion: string
          team_id: string
          version: number
        }
        Update: {
          author_id?: string
          created_at?: string
          equipment?: string
          evidence_ids?: string[]
          exercise_version_ids?: string[]
          focus?: string
          id?: string
          lesson_version_ids?: string[]
          minutes?: number
          plan_id?: string
          review_note?: string
          review_on?: string
          reviewed_at?: string | null
          reviewer_id?: string | null
          scope_id?: string | null
          sessions_per_week?: number
          status?: string
          success_criterion?: string
          team_id?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "dev_plan_versions_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "dev_plans"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dev_plan_versions_scope_id_fkey"
            columns: ["scope_id"]
            isOneToOne: false
            referencedRelation: "content_reviewer_scopes"
            referencedColumns: ["id"]
          },
        ]
      }
      dev_plans: {
        Row: {
          active_version_id: string | null
          athlete_id: string
          created_at: string
          created_by: string
          current_version: number
          id: string
          team_id: string
        }
        ComputedFields: never
        Insert: {
          active_version_id?: string | null
          athlete_id: string
          created_at?: string
          created_by: string
          current_version?: number
          id?: string
          team_id: string
        }
        Update: {
          active_version_id?: string | null
          athlete_id?: string
          created_at?: string
          created_by?: string
          current_version?: number
          id?: string
          team_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "dev_plans_athlete_id_fkey"
            columns: ["athlete_id"]
            isOneToOne: false
            referencedRelation: "athletes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dev_plans_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      dev_reports: {
        Row: {
          athlete_id: string
          attempted: boolean | null
          author_id: string
          created_at: string
          difficulty: string | null
          difficulty_text: string
          enjoyed: string | null
          enjoyed_text: string
          experience: string | null
          goal: string | null
          id: string
          kind: string
          plan_version_id: string | null
          question: string
          review_note: string
          reviewed_at: string | null
          reviewed_by: string | null
          revision: number
          state: string
          submitted_at: string | null
          team_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          athlete_id: string
          attempted?: boolean | null
          author_id: string
          created_at?: string
          difficulty?: string | null
          difficulty_text?: string
          enjoyed?: string | null
          enjoyed_text?: string
          experience?: string | null
          goal?: string | null
          id?: string
          kind?: string
          plan_version_id?: string | null
          question?: string
          review_note?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          revision?: number
          state?: string
          submitted_at?: string | null
          team_id: string
          updated_at?: string
        }
        Update: {
          athlete_id?: string
          attempted?: boolean | null
          author_id?: string
          created_at?: string
          difficulty?: string | null
          difficulty_text?: string
          enjoyed?: string | null
          enjoyed_text?: string
          experience?: string | null
          goal?: string | null
          id?: string
          kind?: string
          plan_version_id?: string | null
          question?: string
          review_note?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          revision?: number
          state?: string
          submitted_at?: string | null
          team_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "dev_reports_athlete_id_fkey"
            columns: ["athlete_id"]
            isOneToOne: false
            referencedRelation: "athletes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dev_reports_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      exercise_favorites: {
        Row: {
          created_at: string
          exercise_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          exercise_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          exercise_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "exercise_favorites_exercise_id_fkey"
            columns: ["exercise_id"]
            isOneToOne: false
            referencedRelation: "exercises"
            referencedColumns: ["id"]
          },
        ]
      }
      exercise_reviews: {
        Row: {
          created_at: string
          decision: string
          id: string
          locale: string
          note: string
          reviewer_id: string
          scope_id: string
          version_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          decision: string
          id?: string
          locale: string
          note?: string
          reviewer_id: string
          scope_id: string
          version_id: string
        }
        Update: {
          created_at?: string
          decision?: string
          id?: string
          locale?: string
          note?: string
          reviewer_id?: string
          scope_id?: string
          version_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "exercise_reviews_scope_id_fkey"
            columns: ["scope_id"]
            isOneToOne: false
            referencedRelation: "content_reviewer_scopes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "exercise_reviews_version_id_fkey"
            columns: ["version_id"]
            isOneToOne: false
            referencedRelation: "exercise_versions"
            referencedColumns: ["id"]
          },
        ]
      }
      exercise_versions: {
        Row: {
          attributes: NonNullable<Json>
          created_at: string
          created_by: string | null
          diagram: Json | null
          exercise_id: string
          id: string
          rights: string
          sources: string
          texts: NonNullable<Json>
          version: number
        }
        ComputedFields: never
        Insert: {
          attributes: NonNullable<Json>
          created_at?: string
          created_by?: string | null
          diagram?: Json | null
          exercise_id: string
          id?: string
          rights?: string
          sources?: string
          texts: NonNullable<Json>
          version: number
        }
        Update: {
          attributes?: NonNullable<Json>
          created_at?: string
          created_by?: string | null
          diagram?: Json | null
          exercise_id?: string
          id?: string
          rights?: string
          sources?: string
          texts?: NonNullable<Json>
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "exercise_versions_exercise_id_fkey"
            columns: ["exercise_id"]
            isOneToOne: false
            referencedRelation: "exercises"
            referencedColumns: ["id"]
          },
        ]
      }
      exercises: {
        Row: {
          created_at: string
          created_by: string | null
          domain: string
          id: string
          organization_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          domain: string
          id?: string
          organization_id: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          domain?: string
          id?: string
          organization_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "exercises_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      guardian_invitations: {
        Row: {
          athlete_id: string
          consumed_at: string | null
          created_at: string
          created_by: string
          expires_at: string
          guardian_id: string
          id: string
          organization_id: string
          revoked_at: string | null
          team_id: string
          token_hash: string
          verification_note: string
        }
        ComputedFields: never
        Insert: {
          athlete_id: string
          consumed_at?: string | null
          created_at?: string
          created_by: string
          expires_at: string
          guardian_id: string
          id?: string
          organization_id: string
          revoked_at?: string | null
          team_id: string
          token_hash: string
          verification_note: string
        }
        Update: {
          athlete_id?: string
          consumed_at?: string | null
          created_at?: string
          created_by?: string
          expires_at?: string
          guardian_id?: string
          id?: string
          organization_id?: string
          revoked_at?: string | null
          team_id?: string
          token_hash?: string
          verification_note?: string
        }
        Relationships: [
          {
            foreignKeyName: "guardian_invitations_athlete_id_team_id_organization_id_fkey"
            columns: ["athlete_id", "team_id", "organization_id"]
            isOneToOne: false
            referencedRelation: "athletes"
            referencedColumns: ["id", "team_id", "organization_id"]
          },
          {
            foreignKeyName: "guardian_invitations_guardian_id_fkey"
            columns: ["guardian_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      guardian_links: {
        Row: {
          athlete_id: string
          guardian_id: string
          id: string
          invitation_id: string
          organization_id: string
          revoked_at: string | null
          team_id: string
          verification_note: string
          verified_at: string
          verified_by: string
        }
        ComputedFields: never
        Insert: {
          athlete_id: string
          guardian_id: string
          id?: string
          invitation_id: string
          organization_id: string
          revoked_at?: string | null
          team_id: string
          verification_note: string
          verified_at?: string
          verified_by: string
        }
        Update: {
          athlete_id?: string
          guardian_id?: string
          id?: string
          invitation_id?: string
          organization_id?: string
          revoked_at?: string | null
          team_id?: string
          verification_note?: string
          verified_at?: string
          verified_by?: string
        }
        Relationships: [
          {
            foreignKeyName: "guardian_links_athlete_id_team_id_organization_id_fkey"
            columns: ["athlete_id", "team_id", "organization_id"]
            isOneToOne: false
            referencedRelation: "athletes"
            referencedColumns: ["id", "team_id", "organization_id"]
          },
          {
            foreignKeyName: "guardian_links_guardian_id_fkey"
            columns: ["guardian_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "guardian_links_invitation_id_fkey"
            columns: ["invitation_id"]
            isOneToOne: false
            referencedRelation: "guardian_invitations"
            referencedColumns: ["id"]
          },
        ]
      }
      habit_goals: {
        Row: {
          active: boolean
          habit: string
          reminder_time: string | null
          reminders: boolean
          target: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          habit: string
          reminder_time?: string | null
          reminders?: boolean
          target?: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          active?: boolean
          habit?: string
          reminder_time?: string | null
          reminders?: boolean
          target?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      habit_logs: {
        Row: {
          day: string
          habit: string
          note: string
          state: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          day: string
          habit: string
          note?: string
          state: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          day?: string
          habit?: string
          note?: string
          state?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      journal_entries: {
        Row: {
          body: string
          created_at: string
          id: string
          kind: string
          occurred_on: string
          played_minutes: number | null
          title: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          body?: string
          created_at?: string
          id?: string
          kind: string
          occurred_on: string
          played_minutes?: number | null
          title: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          body?: string
          created_at?: string
          id?: string
          kind?: string
          occurred_on?: string
          played_minutes?: number | null
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      journal_grants: {
        Row: {
          created_at: string
          entry_id: string
          grantee_id: string
          id: string
          owner_id: string
          revoked_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          entry_id: string
          grantee_id: string
          id?: string
          owner_id?: string
          revoked_at?: string | null
        }
        Update: {
          created_at?: string
          entry_id?: string
          grantee_id?: string
          id?: string
          owner_id?: string
          revoked_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "journal_grants_entry_id_fkey"
            columns: ["entry_id"]
            isOneToOne: false
            referencedRelation: "journal_entries"
            referencedColumns: ["id"]
          },
        ]
      }
      jump_test_receipts: {
        Row: {
          actor: string
          created_at: string
          operation_id: string
          payload: NonNullable<Json>
          previous: Json | null
          reason: string | null
          result: NonNullable<Json>
          test_id: string
        }
        ComputedFields: never
        Insert: {
          actor: string
          created_at?: string
          operation_id: string
          payload: NonNullable<Json>
          previous?: Json | null
          reason?: string | null
          result: NonNullable<Json>
          test_id: string
        }
        Update: {
          actor?: string
          created_at?: string
          operation_id?: string
          payload?: NonNullable<Json>
          previous?: Json | null
          reason?: string | null
          result?: NonNullable<Json>
          test_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "jump_test_receipts_test_id_fkey"
            columns: ["test_id"]
            isOneToOne: false
            referencedRelation: "jump_tests"
            referencedColumns: ["id"]
          },
        ]
      }
      jump_tests: {
        Row: {
          approach: number[]
          athlete_id: string
          block: number[]
          created_at: string
          id: string
          method: string
          observed_on: string
          published: boolean
          reach: number
          revision: number
          shoes: string
        }
        ComputedFields: never
        Insert: {
          approach: number[]
          athlete_id: string
          block: number[]
          created_at?: string
          id: string
          method: string
          observed_on: string
          published: boolean
          reach: number
          revision: number
          shoes: string
        }
        Update: {
          approach?: number[]
          athlete_id?: string
          block?: number[]
          created_at?: string
          id?: string
          method?: string
          observed_on?: string
          published?: boolean
          reach?: number
          revision?: number
          shoes?: string
        }
        Relationships: [
          {
            foreignKeyName: "jump_tests_athlete_id_fkey"
            columns: ["athlete_id"]
            isOneToOne: false
            referencedRelation: "athletes"
            referencedColumns: ["id"]
          },
        ]
      }
      learn_bookmarks: {
        Row: {
          created_at: string
          item_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          item_id: string
          user_id?: string
        }
        Update: {
          created_at?: string
          item_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "learn_bookmarks_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "learn_items"
            referencedColumns: ["id"]
          },
        ]
      }
      learn_items: {
        Row: {
          created_at: string
          id: string
          kind: string
          slug: string
          sort: number
          topic: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          kind: string
          slug: string
          sort?: number
          topic: string
        }
        Update: {
          created_at?: string
          id?: string
          kind?: string
          slug?: string
          sort?: number
          topic?: string
        }
        Relationships: []
      }
      learn_playlists: {
        Row: {
          created_at: string
          created_by: string
          id: string
          item_ids: string[]
          title: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string
          id?: string
          item_ids: string[]
          title: string
        }
        Update: {
          created_at?: string
          created_by?: string
          id?: string
          item_ids?: string[]
          title?: string
        }
        Relationships: []
      }
      learn_progress: {
        Row: {
          completed_at: string
          locale: string
          quiz_correct: number
          quiz_total: number
          user_id: string
          version_id: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string
          locale: string
          quiz_correct: number
          quiz_total: number
          user_id?: string
          version_id: string
        }
        Update: {
          completed_at?: string
          locale?: string
          quiz_correct?: number
          quiz_total?: number
          user_id?: string
          version_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "learn_progress_version_id_fkey"
            columns: ["version_id"]
            isOneToOne: false
            referencedRelation: "learn_versions"
            referencedColumns: ["id"]
          },
        ]
      }
      learn_reviews: {
        Row: {
          created_at: string
          decision: string
          id: string
          locale: string
          note: string
          reviewer_id: string
          scope_id: string
          version_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          decision: string
          id?: string
          locale: string
          note?: string
          reviewer_id: string
          scope_id: string
          version_id: string
        }
        Update: {
          created_at?: string
          decision?: string
          id?: string
          locale?: string
          note?: string
          reviewer_id?: string
          scope_id?: string
          version_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "learn_reviews_scope_id_fkey"
            columns: ["scope_id"]
            isOneToOne: false
            referencedRelation: "content_reviewer_scopes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "learn_reviews_version_id_fkey"
            columns: ["version_id"]
            isOneToOne: false
            referencedRelation: "learn_versions"
            referencedColumns: ["id"]
          },
        ]
      }
      learn_versions: {
        Row: {
          created_at: string
          created_by: string | null
          diagram: Json | null
          id: string
          item_id: string
          links: NonNullable<Json>
          related_exercise_ids: string[]
          sources: string
          texts: NonNullable<Json>
          version: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          diagram?: Json | null
          id?: string
          item_id: string
          links?: NonNullable<Json>
          related_exercise_ids?: string[]
          sources?: string
          texts: NonNullable<Json>
          version: number
        }
        Update: {
          created_at?: string
          created_by?: string | null
          diagram?: Json | null
          id?: string
          item_id?: string
          links?: NonNullable<Json>
          related_exercise_ids?: string[]
          sources?: string
          texts?: NonNullable<Json>
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "learn_versions_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "learn_items"
            referencedColumns: ["id"]
          },
        ]
      }
      legal_documents: {
        Row: {
          approved: boolean
          body: string
          created_at: string
          id: string
          kind: string
          locale: string
          revision: number
          version: string
        }
        ComputedFields: never
        Insert: {
          approved?: boolean
          body: string
          created_at?: string
          id?: string
          kind: string
          locale: string
          revision?: never
          version: string
        }
        Update: {
          approved?: boolean
          body?: string
          created_at?: string
          id?: string
          kind?: string
          locale?: string
          revision?: never
          version?: string
        }
        Relationships: []
      }
      legal_operations: {
        Row: {
          operation_id: string
          receipt_id: string
        }
        ComputedFields: never
        Insert: {
          operation_id: string
          receipt_id: string
        }
        Update: {
          operation_id?: string
          receipt_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "legal_operations_receipt_id_fkey"
            columns: ["receipt_id"]
            isOneToOne: false
            referencedRelation: "legal_receipts"
            referencedColumns: ["id"]
          },
        ]
      }
      legal_receipts: {
        Row: {
          actor_id: string
          decision: string
          document_id: string
          id: string
          kind: string
          locale: string
          operation_id: string
          recorded_at: string
          subject_id: string
          supersedes: string | null
          version: string
        }
        ComputedFields: never
        Insert: {
          actor_id: string
          decision: string
          document_id: string
          id?: string
          kind: string
          locale: string
          operation_id: string
          recorded_at?: string
          subject_id: string
          supersedes?: string | null
          version: string
        }
        Update: {
          actor_id?: string
          decision?: string
          document_id?: string
          id?: string
          kind?: string
          locale?: string
          operation_id?: string
          recorded_at?: string
          subject_id?: string
          supersedes?: string | null
          version?: string
        }
        Relationships: [
          {
            foreignKeyName: "legal_receipts_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "legal_documents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "legal_receipts_supersedes_fkey"
            columns: ["supersedes"]
            isOneToOne: true
            referencedRelation: "legal_receipts"
            referencedColumns: ["id"]
          },
        ]
      }
      match_event_history: {
        Row: {
          actor_id: string
          after: NonNullable<Json>
          before: NonNullable<Json>
          change: string
          created_at: string
          event_id: string
          id: string
          match_id: string
          reason: string
          team_id: string
        }
        ComputedFields: never
        Insert: {
          actor_id: string
          after: NonNullable<Json>
          before: NonNullable<Json>
          change: string
          created_at?: string
          event_id: string
          id?: string
          match_id: string
          reason?: string
          team_id: string
        }
        Update: {
          actor_id?: string
          after?: NonNullable<Json>
          before?: NonNullable<Json>
          change?: string
          created_at?: string
          event_id?: string
          id?: string
          match_id?: string
          reason?: string
          team_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "match_event_history_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "match_events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "match_event_history_match_id_team_id_fkey"
            columns: ["match_id", "team_id"]
            isOneToOne: false
            referencedRelation: "matches"
            referencedColumns: ["id", "team_id"]
          },
        ]
      }
      match_events: {
        Row: {
          acting_side: number | null
          action: string | null
          away_rotation: number
          contact_area: string | null
          contact_zone: number | null
          home_rotation: number
          id: string
          kind: string
          match_id: string
          operation_id: string
          participant_id: string | null
          participant_out_id: string | null
          recorded_at: string
          recorded_by: string
          revision: number
          sequence: number
          server_participant_id: string | null
          serving_side: number
          set_id: string
          team_id: string
          void_reason: string | null
          voided_at: string | null
          voided_by: string | null
          winner_side: number | null
        }
        ComputedFields: never
        Insert: {
          acting_side?: number | null
          action?: string | null
          away_rotation: number
          contact_area?: string | null
          contact_zone?: number | null
          home_rotation: number
          id?: string
          kind: string
          match_id: string
          operation_id: string
          participant_id?: string | null
          participant_out_id?: string | null
          recorded_at?: string
          recorded_by: string
          revision?: number
          sequence: number
          server_participant_id?: string | null
          serving_side: number
          set_id: string
          team_id: string
          void_reason?: string | null
          voided_at?: string | null
          voided_by?: string | null
          winner_side?: number | null
        }
        Update: {
          acting_side?: number | null
          action?: string | null
          away_rotation?: number
          contact_area?: string | null
          contact_zone?: number | null
          home_rotation?: number
          id?: string
          kind?: string
          match_id?: string
          operation_id?: string
          participant_id?: string | null
          participant_out_id?: string | null
          recorded_at?: string
          recorded_by?: string
          revision?: number
          sequence?: number
          server_participant_id?: string | null
          serving_side?: number
          set_id?: string
          team_id?: string
          void_reason?: string | null
          voided_at?: string | null
          voided_by?: string | null
          winner_side?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "match_events_match_id_team_id_fkey"
            columns: ["match_id", "team_id"]
            isOneToOne: false
            referencedRelation: "matches"
            referencedColumns: ["id", "team_id"]
          },
          {
            foreignKeyName: "match_events_participant_id_match_id_acting_side_fkey"
            columns: ["participant_id", "match_id", "acting_side"]
            isOneToOne: false
            referencedRelation: "match_participants"
            referencedColumns: ["id", "match_id", "side"]
          },
          {
            foreignKeyName: "match_events_participant_out_id_match_id_acting_side_fkey"
            columns: ["participant_out_id", "match_id", "acting_side"]
            isOneToOne: false
            referencedRelation: "match_participants"
            referencedColumns: ["id", "match_id", "side"]
          },
          {
            foreignKeyName: "match_events_server_participant_id_match_id_serving_side_fkey"
            columns: ["server_participant_id", "match_id", "serving_side"]
            isOneToOne: false
            referencedRelation: "match_participants"
            referencedColumns: ["id", "match_id", "side"]
          },
          {
            foreignKeyName: "match_events_set_id_match_id_fkey"
            columns: ["set_id", "match_id"]
            isOneToOne: false
            referencedRelation: "match_sets"
            referencedColumns: ["id", "match_id"]
          },
        ]
      }
      match_lineup_slots: {
        Row: {
          match_id: string
          participant_id: string
          set_id: string
          side: number
          slot: number
          team_id: string
        }
        ComputedFields: never
        Insert: {
          match_id: string
          participant_id: string
          set_id: string
          side: number
          slot: number
          team_id: string
        }
        Update: {
          match_id?: string
          participant_id?: string
          set_id?: string
          side?: number
          slot?: number
          team_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "match_lineup_slots_participant_id_match_id_side_fkey"
            columns: ["participant_id", "match_id", "side"]
            isOneToOne: false
            referencedRelation: "match_participants"
            referencedColumns: ["id", "match_id", "side"]
          },
          {
            foreignKeyName: "match_lineup_slots_set_id_match_id_fkey"
            columns: ["set_id", "match_id"]
            isOneToOne: false
            referencedRelation: "match_sets"
            referencedColumns: ["id", "match_id"]
          },
        ]
      }
      match_observations: {
        Row: {
          actor_id: string
          created_at: string
          detail: NonNullable<Json>
          event_id: string
          revision: number
        }
        ComputedFields: never
        Insert: {
          actor_id: string
          created_at?: string
          detail: NonNullable<Json>
          event_id: string
          revision: number
        }
        Update: {
          actor_id?: string
          created_at?: string
          detail?: NonNullable<Json>
          event_id?: string
          revision?: number
        }
        Relationships: [
          {
            foreignKeyName: "match_observations_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "match_events"
            referencedColumns: ["id"]
          },
        ]
      }
      match_operations: {
        Row: {
          actor_id: string
          created_at: string
          match_id: string
          operation_id: string
          payload: NonNullable<Json>
          result: NonNullable<Json>
          team_id: string
        }
        ComputedFields: never
        Insert: {
          actor_id: string
          created_at?: string
          match_id: string
          operation_id: string
          payload: NonNullable<Json>
          result: NonNullable<Json>
          team_id: string
        }
        Update: {
          actor_id?: string
          created_at?: string
          match_id?: string
          operation_id?: string
          payload?: NonNullable<Json>
          result?: NonNullable<Json>
          team_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "match_operations_match_id_team_id_fkey"
            columns: ["match_id", "team_id"]
            isOneToOne: false
            referencedRelation: "matches"
            referencedColumns: ["id", "team_id"]
          },
        ]
      }
      match_participants: {
        Row: {
          added_by: string
          athlete_id: string
          created_at: string
          id: string
          jersey_number: number | null
          match_id: string
          name: string
          organization_id: string
          primary_position: string | null
          secondary_position: string | null
          side: number
          team_id: string
          youth_subject: string | null
        }
        ComputedFields: never
        Insert: {
          added_by: string
          athlete_id: string
          created_at?: string
          id?: string
          jersey_number?: number | null
          match_id: string
          name: string
          organization_id: string
          primary_position?: string | null
          secondary_position?: string | null
          side: number
          team_id: string
          youth_subject?: string | null
        }
        Update: {
          added_by?: string
          athlete_id?: string
          created_at?: string
          id?: string
          jersey_number?: number | null
          match_id?: string
          name?: string
          organization_id?: string
          primary_position?: string | null
          secondary_position?: string | null
          side?: number
          team_id?: string
          youth_subject?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "match_participants_athlete_id_team_id_organization_id_fkey"
            columns: ["athlete_id", "team_id", "organization_id"]
            isOneToOne: false
            referencedRelation: "athletes"
            referencedColumns: ["id", "team_id", "organization_id"]
          },
          {
            foreignKeyName: "match_participants_match_id_team_id_fkey"
            columns: ["match_id", "team_id"]
            isOneToOne: false
            referencedRelation: "matches"
            referencedColumns: ["id", "team_id"]
          },
        ]
      }
      match_sets: {
        Row: {
          away_points: number
          finished_at: string | null
          first_serving_side: number
          home_points: number
          id: string
          match_id: string
          next_sequence: number
          number: number
          revision: number
          serving_side: number
          started_at: string
          state: NonNullable<Json>
          status: string
          team_id: string
        }
        ComputedFields: never
        Insert: {
          away_points?: number
          finished_at?: string | null
          first_serving_side: number
          home_points?: number
          id?: string
          match_id: string
          next_sequence?: number
          number: number
          revision?: number
          serving_side: number
          started_at?: string
          state?: NonNullable<Json>
          status?: string
          team_id: string
        }
        Update: {
          away_points?: number
          finished_at?: string | null
          first_serving_side?: number
          home_points?: number
          id?: string
          match_id?: string
          next_sequence?: number
          number?: number
          revision?: number
          serving_side?: number
          started_at?: string
          state?: NonNullable<Json>
          status?: string
          team_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "match_sets_match_id_team_id_fkey"
            columns: ["match_id", "team_id"]
            isOneToOne: false
            referencedRelation: "matches"
            referencedColumns: ["id", "team_id"]
          },
        ]
      }
      match_skill_samples: {
        Row: {
          actor_id: string
          area: string
          id: string
          match_id: string
          participant_id: string
          recorded_at: string
          result: string
          set_id: string
          skill: string
          voided_at: string | null
        }
        ComputedFields: never
        Insert: {
          actor_id: string
          area: string
          id: string
          match_id: string
          participant_id: string
          recorded_at?: string
          result: string
          set_id: string
          skill: string
          voided_at?: string | null
        }
        Update: {
          actor_id?: string
          area?: string
          id?: string
          match_id?: string
          participant_id?: string
          recorded_at?: string
          result?: string
          set_id?: string
          skill?: string
          voided_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "match_skill_samples_match_id_fkey"
            columns: ["match_id"]
            isOneToOne: false
            referencedRelation: "matches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "match_skill_samples_participant_id_fkey"
            columns: ["participant_id"]
            isOneToOne: false
            referencedRelation: "match_participants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "match_skill_samples_set_id_fkey"
            columns: ["set_id"]
            isOneToOne: false
            referencedRelation: "match_sets"
            referencedColumns: ["id"]
          },
        ]
      }
      match_stat_decisions: {
        Row: {
          athlete_id: string
          child_id: string
          decided_at: string
          granted: boolean
          link_id: string
          link_revision: number
          locale: string
          n: number
          operation_id: string
          organization_id: string
          signer_id: string
          team_id: string
          version: number
        }
        ComputedFields: never
        Insert: {
          athlete_id: string
          child_id: string
          decided_at?: string
          granted: boolean
          link_id: string
          link_revision: number
          locale: string
          n?: never
          operation_id: string
          organization_id: string
          signer_id: string
          team_id: string
          version: number
        }
        Update: {
          athlete_id?: string
          child_id?: string
          decided_at?: string
          granted?: boolean
          link_id?: string
          link_revision?: number
          locale?: string
          n?: never
          operation_id?: string
          organization_id?: string
          signer_id?: string
          team_id?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "match_stat_decisions_organization_id_version_fkey"
            columns: ["organization_id", "version"]
            isOneToOne: false
            referencedRelation: "match_stat_notices"
            referencedColumns: ["organization_id", "version"]
          },
        ]
      }
      match_stat_notices: {
        Row: {
          en: string
          he: string
          organization_id: string
          ru: string
          version: number
        }
        ComputedFields: never
        Insert: {
          en: string
          he: string
          organization_id: string
          ru: string
          version: number
        }
        Update: {
          en?: string
          he?: string
          organization_id?: string
          ru?: string
          version?: number
        }
        Relationships: []
      }
      matches: {
        Row: {
          away_label: string
          cancel_reason: string
          created_at: string
          created_by: string
          finished_at: string | null
          home_label: string
          id: string
          kind: string
          organization_id: string
          revision: number
          scheduled_at: string | null
          started_at: string | null
          status: string
          team_id: string
        }
        ComputedFields: never
        Insert: {
          away_label?: string
          cancel_reason?: string
          created_at?: string
          created_by: string
          finished_at?: string | null
          home_label?: string
          id?: string
          kind: string
          organization_id: string
          revision?: number
          scheduled_at?: string | null
          started_at?: string | null
          status?: string
          team_id: string
        }
        Update: {
          away_label?: string
          cancel_reason?: string
          created_at?: string
          created_by?: string
          finished_at?: string | null
          home_label?: string
          id?: string
          kind?: string
          organization_id?: string
          revision?: number
          scheduled_at?: string | null
          started_at?: string | null
          status?: string
          team_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "matches_team_id_organization_id_fkey"
            columns: ["team_id", "organization_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id", "organization_id"]
          },
        ]
      }
      media_annotation_history: {
        Row: {
          actor_id: string
          after: NonNullable<Json>
          annotation_id: string
          before: NonNullable<Json>
          clip_id: string
          created_at: string
          id: string
          reason: string
        }
        ComputedFields: never
        Insert: {
          actor_id: string
          after: NonNullable<Json>
          annotation_id: string
          before: NonNullable<Json>
          clip_id: string
          created_at?: string
          id?: string
          reason: string
        }
        Update: {
          actor_id?: string
          after?: NonNullable<Json>
          annotation_id?: string
          before?: NonNullable<Json>
          clip_id?: string
          created_at?: string
          id?: string
          reason?: string
        }
        Relationships: [
          {
            foreignKeyName: "media_annotation_history_annotation_id_fkey"
            columns: ["annotation_id"]
            isOneToOne: false
            referencedRelation: "media_annotations"
            referencedColumns: ["id"]
          },
        ]
      }
      media_annotations: {
        Row: {
          at_ms: number
          author_id: string
          body: string
          clip_id: string
          created_at: string
          id: string
          link_id: string | null
          link_kind: string | null
          revision: number
          updated_at: string
          visibility: string
        }
        ComputedFields: never
        Insert: {
          at_ms: number
          author_id: string
          body: string
          clip_id: string
          created_at?: string
          id?: string
          link_id?: string | null
          link_kind?: string | null
          revision?: number
          updated_at?: string
          visibility: string
        }
        Update: {
          at_ms?: number
          author_id?: string
          body?: string
          clip_id?: string
          created_at?: string
          id?: string
          link_id?: string | null
          link_kind?: string | null
          revision?: number
          updated_at?: string
          visibility?: string
        }
        Relationships: [
          {
            foreignKeyName: "media_annotations_clip_id_fkey"
            columns: ["clip_id"]
            isOneToOne: false
            referencedRelation: "media_clips"
            referencedColumns: ["id"]
          },
        ]
      }
      media_clip_subjects: {
        Row: {
          athlete_id: string
          clip_id: string
        }
        ComputedFields: never
        Insert: {
          athlete_id: string
          clip_id: string
        }
        Update: {
          athlete_id?: string
          clip_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "media_clip_subjects_athlete_id_fkey"
            columns: ["athlete_id"]
            isOneToOne: false
            referencedRelation: "athletes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "media_clip_subjects_clip_id_fkey"
            columns: ["clip_id"]
            isOneToOne: false
            referencedRelation: "media_clips"
            referencedColumns: ["id"]
          },
        ]
      }
      media_clips: {
        Row: {
          context: string
          created_at: string
          deleted_at: string | null
          deleted_by: string | null
          duplicate_of: string | null
          duration_ms: number | null
          id: string
          mime: string | null
          object_key: string
          object_removed: boolean
          owner_id: string
          rejection_reason: string
          request_id: string
          retention_until: string | null
          sha256: string | null
          shared_with_subjects: boolean
          size_bytes: number | null
          status: string
          team_id: string | null
          title: string
          validated_at: string | null
        }
        ComputedFields: never
        Insert: {
          context: string
          created_at?: string
          deleted_at?: string | null
          deleted_by?: string | null
          duplicate_of?: string | null
          duration_ms?: number | null
          id?: string
          mime?: string | null
          object_key: string
          object_removed?: boolean
          owner_id: string
          rejection_reason?: string
          request_id: string
          retention_until?: string | null
          sha256?: string | null
          shared_with_subjects?: boolean
          size_bytes?: number | null
          status?: string
          team_id?: string | null
          title?: string
          validated_at?: string | null
        }
        Update: {
          context?: string
          created_at?: string
          deleted_at?: string | null
          deleted_by?: string | null
          duplicate_of?: string | null
          duration_ms?: number | null
          id?: string
          mime?: string | null
          object_key?: string
          object_removed?: boolean
          owner_id?: string
          rejection_reason?: string
          request_id?: string
          retention_until?: string | null
          sha256?: string | null
          shared_with_subjects?: boolean
          size_bytes?: number | null
          status?: string
          team_id?: string | null
          title?: string
          validated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "media_clips_duplicate_of_fkey"
            columns: ["duplicate_of"]
            isOneToOne: false
            referencedRelation: "media_clips"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "media_clips_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      media_viewers: {
        Row: {
          clip_id: string
          created_at: string
          granted_by: string
          grantee_id: string
          id: string
          revoked_at: string | null
        }
        ComputedFields: never
        Insert: {
          clip_id: string
          created_at?: string
          granted_by: string
          grantee_id: string
          id?: string
          revoked_at?: string | null
        }
        Update: {
          clip_id?: string
          created_at?: string
          granted_by?: string
          grantee_id?: string
          id?: string
          revoked_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "media_viewers_clip_id_fkey"
            columns: ["clip_id"]
            isOneToOne: false
            referencedRelation: "media_clips"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          created_at: string
          id: string
          kind: string
          read_at: string | null
          target_id: string | null
          team_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          kind: string
          read_at?: string | null
          target_id?: string | null
          team_id?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          kind?: string
          read_at?: string | null
          target_id?: string | null
          team_id?: string | null
          user_id?: string
        }
        Relationships: []
      }
      nt_feedback_actions: {
        Row: {
          actor_id: string
          created_at: string
          operation: string
          payload: NonNullable<Json>
          report_id: string
        }
        ComputedFields: never
        Insert: {
          actor_id: string
          created_at?: string
          operation: string
          payload: NonNullable<Json>
          report_id: string
        }
        Update: {
          actor_id?: string
          created_at?: string
          operation?: string
          payload?: NonNullable<Json>
          report_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "nt_feedback_actions_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "nt_feedback_actions_report_id_fkey"
            columns: ["report_id"]
            isOneToOne: false
            referencedRelation: "nt_feedback_reports"
            referencedColumns: ["id"]
          },
        ]
      }
      nt_feedback_replies: {
        Row: {
          body: string
          created_at: string
          id: string
          report_id: string
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string
          id?: string
          report_id: string
        }
        Update: {
          body?: string
          created_at?: string
          id?: string
          report_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "nt_feedback_replies_report_id_fkey"
            columns: ["report_id"]
            isOneToOne: false
            referencedRelation: "nt_feedback_reports"
            referencedColumns: ["id"]
          },
        ]
      }
      nt_feedback_reports: {
        Row: {
          category: string
          created_at: string
          description: string
          id: string
          last_reply_at: string | null
          page_path: string
          priority: string
          reporter_id: string
          reporter_name: string
          reporter_seen_at: string | null
          revision: number
          status: string
          title: string
          updated_at: string
          nt_feedback_json: Json | null
        }
        ComputedFields: "nt_feedback_json"
        Insert: {
          category: string
          created_at?: string
          description: string
          id: string
          last_reply_at?: string | null
          page_path: string
          priority?: string
          reporter_id: string
          reporter_name: string
          reporter_seen_at?: string | null
          revision?: number
          status?: string
          title: string
          updated_at?: string
        }
        Update: {
          category?: string
          created_at?: string
          description?: string
          id?: string
          last_reply_at?: string | null
          page_path?: string
          priority?: string
          reporter_id?: string
          reporter_name?: string
          reporter_seen_at?: string | null
          revision?: number
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "nt_feedback_reports_reporter_id_fkey"
            columns: ["reporter_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      nt_training_weeks: {
        Row: {
          actor: string
          athlete: string
          baseline: number | null
          practice: number | null
          retest: number | null
          revision: number
          since_at: string
          skill: string
          team: string
          week_start: string
        }
        ComputedFields: never
        Insert: {
          actor: string
          athlete: string
          baseline?: number | null
          practice?: number | null
          retest?: number | null
          revision: number
          since_at: string
          skill: string
          team: string
          week_start: string
        }
        Update: {
          actor?: string
          athlete?: string
          baseline?: number | null
          practice?: number | null
          retest?: number | null
          revision?: number
          since_at?: string
          skill?: string
          team?: string
          week_start?: string
        }
        Relationships: [
          {
            foreignKeyName: "nt_training_weeks_athlete_fkey"
            columns: ["athlete"]
            isOneToOne: false
            referencedRelation: "athletes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "nt_training_weeks_team_fkey"
            columns: ["team"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      nt_weekly_marks: {
        Row: {
          actor: string
          athlete_id: string
          personal: boolean
          revision: number
          team_id: string
          together: boolean
          week_start: string
        }
        ComputedFields: never
        Insert: {
          actor: string
          athlete_id: string
          personal: boolean
          revision: number
          team_id: string
          together: boolean
          week_start: string
        }
        Update: {
          actor?: string
          athlete_id?: string
          personal?: boolean
          revision?: number
          team_id?: string
          together?: boolean
          week_start?: string
        }
        Relationships: [
          {
            foreignKeyName: "nt_weekly_marks_athlete_id_fkey"
            columns: ["athlete_id"]
            isOneToOne: false
            referencedRelation: "athletes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "nt_weekly_marks_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      organization_settings: {
        Row: {
          operator_contact: string | null
          organization_id: string
          retention_policy: string | null
          updated_at: string
          updated_by: string
        }
        ComputedFields: never
        Insert: {
          operator_contact?: string | null
          organization_id: string
          retention_policy?: string | null
          updated_at?: string
          updated_by: string
        }
        Update: {
          operator_contact?: string | null
          organization_id?: string
          retention_policy?: string | null
          updated_at?: string
          updated_by?: string
        }
        Relationships: [
          {
            foreignKeyName: "organization_settings_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: true
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      organization_settings_history: {
        Row: {
          actor_id: string
          created_at: string
          id: string
          operator_contact: string | null
          organization_id: string
          retention_policy: string | null
        }
        ComputedFields: never
        Insert: {
          actor_id: string
          created_at?: string
          id?: string
          operator_contact?: string | null
          organization_id: string
          retention_policy?: string | null
        }
        Update: {
          actor_id?: string
          created_at?: string
          id?: string
          operator_contact?: string | null
          organization_id?: string
          retention_policy?: string | null
        }
        Relationships: []
      }
      organizations: {
        Row: {
          id: string
          name: string
          singleton: boolean
        }
        ComputedFields: never
        Insert: {
          id?: string
          name: string
          singleton?: boolean
        }
        Update: {
          id?: string
          name?: string
          singleton?: boolean
        }
        Relationships: []
      }
      profiles: {
        Row: {
          created_at: string
          id: string
          locale: string
          theme: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id: string
          locale?: string
          theme?: string
        }
        Update: {
          created_at?: string
          id?: string
          locale?: string
          theme?: string
        }
        Relationships: []
      }
      progress_assignments: {
        Row: {
          athlete_id: string
          created_by: string
          due_on: string | null
          goal_id: string | null
          id: string
          published: boolean
          review_on: string | null
          state: string
          team_id: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          athlete_id: string
          created_by: string
          due_on?: string | null
          goal_id?: string | null
          id?: string
          published?: boolean
          review_on?: string | null
          state?: string
          team_id: string
          title: string
          updated_at?: string
        }
        Update: {
          athlete_id?: string
          created_by?: string
          due_on?: string | null
          goal_id?: string | null
          id?: string
          published?: boolean
          review_on?: string | null
          state?: string
          team_id?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "progress_assignments_athlete_id_fkey"
            columns: ["athlete_id"]
            isOneToOne: false
            referencedRelation: "athletes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "progress_assignments_goal_id_fkey"
            columns: ["goal_id"]
            isOneToOne: false
            referencedRelation: "progress_goals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "progress_assignments_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      progress_goals: {
        Row: {
          active: boolean
          athlete_id: string
          created_at: string
          created_by: string
          due_on: string | null
          id: string
          is_primary: boolean
          milestones: NonNullable<Json>
          published: boolean
          review_on: string | null
          skill: string | null
          team_id: string
          title: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          athlete_id: string
          created_at?: string
          created_by: string
          due_on?: string | null
          id?: string
          is_primary?: boolean
          milestones?: NonNullable<Json>
          published?: boolean
          review_on?: string | null
          skill?: string | null
          team_id: string
          title: string
        }
        Update: {
          active?: boolean
          athlete_id?: string
          created_at?: string
          created_by?: string
          due_on?: string | null
          id?: string
          is_primary?: boolean
          milestones?: NonNullable<Json>
          published?: boolean
          review_on?: string | null
          skill?: string | null
          team_id?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "progress_goals_athlete_id_fkey"
            columns: ["athlete_id"]
            isOneToOne: false
            referencedRelation: "athletes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "progress_goals_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      progress_staff_notes: {
        Row: {
          athlete_id: string
          author_id: string
          body: string
          created_at: string
          id: string
          team_id: string
        }
        ComputedFields: never
        Insert: {
          athlete_id: string
          author_id?: string
          body: string
          created_at?: string
          id?: string
          team_id: string
        }
        Update: {
          athlete_id?: string
          author_id?: string
          body?: string
          created_at?: string
          id?: string
          team_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "progress_staff_notes_athlete_id_fkey"
            columns: ["athlete_id"]
            isOneToOne: false
            referencedRelation: "athletes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "progress_staff_notes_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      record_history: {
        Row: {
          actor_id: string | null
          after: NonNullable<Json>
          before: NonNullable<Json>
          created_at: string
          entity: string
          entity_id: string
          id: string
          reason: string
          team_id: string
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          after: NonNullable<Json>
          before: NonNullable<Json>
          created_at?: string
          entity: string
          entity_id: string
          id?: string
          reason?: string
          team_id: string
        }
        Update: {
          actor_id?: string | null
          after?: NonNullable<Json>
          before?: NonNullable<Json>
          created_at?: string
          entity?: string
          entity_id?: string
          id?: string
          reason?: string
          team_id?: string
        }
        Relationships: []
      }
      session_plan_links: {
        Row: {
          event_minutes: number
          event_start: string
          plan_id: string | null
          plan_revision: number | null
          revision: number
          session_id: string
          stale: boolean
        }
        ComputedFields: never
        Insert: {
          event_minutes: number
          event_start: string
          plan_id?: string | null
          plan_revision?: number | null
          revision: number
          session_id: string
          stale?: boolean
        }
        Update: {
          event_minutes?: number
          event_start?: string
          plan_id?: string | null
          plan_revision?: number | null
          revision?: number
          session_id?: string
          stale?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "session_plan_links_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: true
            referencedRelation: "court_plans"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "session_plan_links_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: true
            referencedRelation: "team_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      session_rsvps: {
        Row: {
          athlete_id: string
          event_minutes: number
          event_start: string
          response: string
          revision: number
          session_id: string
          stale: boolean
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          athlete_id: string
          event_minutes: number
          event_start: string
          response: string
          revision: number
          session_id: string
          stale?: boolean
          updated_at?: string
        }
        Update: {
          athlete_id?: string
          event_minutes?: number
          event_start?: string
          response?: string
          revision?: number
          session_id?: string
          stale?: boolean
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "session_rsvps_athlete_id_fkey"
            columns: ["athlete_id"]
            isOneToOne: false
            referencedRelation: "athletes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "session_rsvps_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "team_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      session_staff: {
        Row: {
          id: string
          organization_id: string
          session_id: string
          team_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          organization_id: string
          session_id: string
          team_id: string
          user_id: string
        }
        Update: {
          id?: string
          organization_id?: string
          session_id?: string
          team_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "session_staff_session_id_team_id_organization_id_fkey"
            columns: ["session_id", "team_id", "organization_id"]
            isOneToOne: false
            referencedRelation: "team_sessions"
            referencedColumns: ["id", "team_id", "organization_id"]
          },
        ]
      }
      session_tool_receipts: {
        Row: {
          actor: string
          operation_id: string
          payload: NonNullable<Json>
          result: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          actor: string
          operation_id: string
          payload: NonNullable<Json>
          result: NonNullable<Json>
        }
        Update: {
          actor?: string
          operation_id?: string
          payload?: NonNullable<Json>
          result?: NonNullable<Json>
        }
        Relationships: []
      }
      staff_handoffs: {
        Row: {
          author_id: string
          body: string
          created_at: string
          id: string
          locale: string
          organization_id: string
          session_id: string
          team_id: string
        }
        ComputedFields: never
        Insert: {
          author_id?: string
          body: string
          created_at?: string
          id?: string
          locale: string
          organization_id: string
          session_id: string
          team_id: string
        }
        Update: {
          author_id?: string
          body?: string
          created_at?: string
          id?: string
          locale?: string
          organization_id?: string
          session_id?: string
          team_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "staff_handoffs_session_id_team_id_organization_id_fkey"
            columns: ["session_id", "team_id", "organization_id"]
            isOneToOne: false
            referencedRelation: "team_sessions"
            referencedColumns: ["id", "team_id", "organization_id"]
          },
        ]
      }
      strength_assignments: {
        Row: {
          id: string
          program_id: string
          reason: string
          requested_at: string
          requested_by: string
          review_note: string
          reviewed_at: string | null
          reviewer_id: string | null
          scope_id: string | null
          status: string
          team_id: string
          version_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          program_id: string
          reason: string
          requested_at?: string
          requested_by: string
          review_note?: string
          reviewed_at?: string | null
          reviewer_id?: string | null
          scope_id?: string | null
          status?: string
          team_id: string
          version_id: string
        }
        Update: {
          id?: string
          program_id?: string
          reason?: string
          requested_at?: string
          requested_by?: string
          review_note?: string
          reviewed_at?: string | null
          reviewer_id?: string | null
          scope_id?: string | null
          status?: string
          team_id?: string
          version_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "strength_assignments_program_id_fkey"
            columns: ["program_id"]
            isOneToOne: false
            referencedRelation: "strength_programs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "strength_assignments_scope_id_fkey"
            columns: ["scope_id"]
            isOneToOne: false
            referencedRelation: "content_reviewer_scopes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "strength_assignments_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "strength_assignments_version_id_fkey"
            columns: ["version_id"]
            isOneToOne: false
            referencedRelation: "strength_program_versions"
            referencedColumns: ["id"]
          },
        ]
      }
      strength_operations: {
        Row: {
          actor_id: string
          created_at: string
          operation_id: string
          payload: NonNullable<Json>
          target_id: string
        }
        ComputedFields: never
        Insert: {
          actor_id: string
          created_at?: string
          operation_id: string
          payload: NonNullable<Json>
          target_id: string
        }
        Update: {
          actor_id?: string
          created_at?: string
          operation_id?: string
          payload?: NonNullable<Json>
          target_id?: string
        }
        Relationships: []
      }
      strength_program_versions: {
        Row: {
          created_at: string
          created_by: string
          id: string
          program_id: string
          sessions: NonNullable<Json>
          title: string
          version: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by: string
          id?: string
          program_id: string
          sessions: NonNullable<Json>
          title: string
          version: number
        }
        Update: {
          created_at?: string
          created_by?: string
          id?: string
          program_id?: string
          sessions?: NonNullable<Json>
          title?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "strength_program_versions_program_id_fkey"
            columns: ["program_id"]
            isOneToOne: false
            referencedRelation: "strength_programs"
            referencedColumns: ["id"]
          },
        ]
      }
      strength_programs: {
        Row: {
          context: string
          created_by: string
          current_version: number
          id: string
          organization_id: string
          owner_user_id: string | null
          team_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          context: string
          created_by: string
          current_version?: number
          id: string
          organization_id: string
          owner_user_id?: string | null
          team_id?: string | null
          updated_at?: string
        }
        Update: {
          context?: string
          created_by?: string
          current_version?: number
          id?: string
          organization_id?: string
          owner_user_id?: string | null
          team_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "strength_programs_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "strength_programs_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      strength_workout_corrections: {
        Row: {
          created_at: string
          from_revision: number
          id: string
          reason: string
          sets_after: NonNullable<Json>
          sets_before: NonNullable<Json>
          user_id: string
          workout_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          from_revision: number
          id?: string
          reason: string
          sets_after: NonNullable<Json>
          sets_before: NonNullable<Json>
          user_id: string
          workout_id: string
        }
        Update: {
          created_at?: string
          from_revision?: number
          id?: string
          reason?: string
          sets_after?: NonNullable<Json>
          sets_before?: NonNullable<Json>
          user_id?: string
          workout_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "strength_workout_corrections_workout_id_fkey"
            columns: ["workout_id"]
            isOneToOne: false
            referencedRelation: "strength_workouts"
            referencedColumns: ["id"]
          },
        ]
      }
      strength_workouts: {
        Row: {
          active_seconds: number
          finished_at: string | null
          id: string
          notes: string
          program_version_id: string | null
          rest_until: string | null
          revision: number
          running_since: string | null
          session_id: string | null
          sets: NonNullable<Json>
          started_at: string
          state: string
          title: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          active_seconds?: number
          finished_at?: string | null
          id: string
          notes?: string
          program_version_id?: string | null
          rest_until?: string | null
          revision?: number
          running_since?: string | null
          session_id?: string | null
          sets: NonNullable<Json>
          started_at?: string
          state: string
          title: string
          updated_at?: string
          user_id: string
        }
        Update: {
          active_seconds?: number
          finished_at?: string | null
          id?: string
          notes?: string
          program_version_id?: string | null
          rest_until?: string | null
          revision?: number
          running_since?: string | null
          session_id?: string | null
          sets?: NonNullable<Json>
          started_at?: string
          state?: string
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "strength_workouts_program_version_id_fkey"
            columns: ["program_version_id"]
            isOneToOne: false
            referencedRelation: "strength_program_versions"
            referencedColumns: ["id"]
          },
        ]
      }
      team_memberships: {
        Row: {
          assigned_by: string
          created_at: string
          id: string
          organization_id: string
          role: Database["public"]["Enums"]["app_role"]
          team_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          assigned_by: string
          created_at?: string
          id?: string
          organization_id: string
          role: Database["public"]["Enums"]["app_role"]
          team_id: string
          user_id: string
        }
        Update: {
          assigned_by?: string
          created_at?: string
          id?: string
          organization_id?: string
          role?: Database["public"]["Enums"]["app_role"]
          team_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "team_memberships_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "team_memberships_team_id_organization_id_fkey"
            columns: ["team_id", "organization_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id", "organization_id"]
          },
          {
            foreignKeyName: "team_memberships_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      team_sessions: {
        Row: {
          cancel_reason: string
          cancelled_at: string | null
          cancelled_by: string | null
          created_at: string
          created_by: string
          id: string
          location: string
          minutes: number
          organization_id: string
          starts_at: string
          team_id: string
          title: string
        }
        ComputedFields: never
        Insert: {
          cancel_reason?: string
          cancelled_at?: string | null
          cancelled_by?: string | null
          created_at?: string
          created_by?: string
          id?: string
          location?: string
          minutes: number
          organization_id: string
          starts_at: string
          team_id: string
          title: string
        }
        Update: {
          cancel_reason?: string
          cancelled_at?: string | null
          cancelled_by?: string | null
          created_at?: string
          created_by?: string
          id?: string
          location?: string
          minutes?: number
          organization_id?: string
          starts_at?: string
          team_id?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "team_sessions_team_id_organization_id_fkey"
            columns: ["team_id", "organization_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id", "organization_id"]
          },
        ]
      }
      teams: {
        Row: {
          created_at: string
          id: string
          name: string
          organization_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          name: string
          organization_id: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          organization_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "teams_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      wellness_cards: {
        Row: {
          audience: string
          created_at: string
          current_version: number
          id: string
          slug: string
          sort: number
          topic: string
        }
        ComputedFields: never
        Insert: {
          audience?: string
          created_at?: string
          current_version?: number
          id?: string
          slug: string
          sort?: number
          topic: string
        }
        Update: {
          audience?: string
          created_at?: string
          current_version?: number
          id?: string
          slug?: string
          sort?: number
          topic?: string
        }
        Relationships: []
      }
      wellness_reviews: {
        Row: {
          created_at: string
          decision: string
          id: string
          locale: string
          note: string
          reviewer_id: string
          scope_id: string
          version_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          decision: string
          id?: string
          locale: string
          note?: string
          reviewer_id: string
          scope_id: string
          version_id: string
        }
        Update: {
          created_at?: string
          decision?: string
          id?: string
          locale?: string
          note?: string
          reviewer_id?: string
          scope_id?: string
          version_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "wellness_reviews_scope_id_fkey"
            columns: ["scope_id"]
            isOneToOne: false
            referencedRelation: "content_reviewer_scopes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "wellness_reviews_version_id_fkey"
            columns: ["version_id"]
            isOneToOne: false
            referencedRelation: "wellness_versions"
            referencedColumns: ["id"]
          },
        ]
      }
      wellness_versions: {
        Row: {
          card_id: string
          created_at: string
          created_by: string | null
          id: string
          sources: string
          texts: NonNullable<Json>
          version: number
        }
        ComputedFields: never
        Insert: {
          card_id: string
          created_at?: string
          created_by?: string | null
          id?: string
          sources: string
          texts: NonNullable<Json>
          version: number
        }
        Update: {
          card_id?: string
          created_at?: string
          created_by?: string | null
          id?: string
          sources?: string
          texts?: NonNullable<Json>
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "wellness_versions_card_id_fkey"
            columns: ["card_id"]
            isOneToOne: false
            referencedRelation: "wellness_cards"
            referencedColumns: ["id"]
          },
        ]
      }
      workout_assignment_notes: {
        Row: {
          assignment_id: string
          author_id: string
          body: string
          team_id: string
        }
        ComputedFields: never
        Insert: {
          assignment_id: string
          author_id: string
          body: string
          team_id: string
        }
        Update: {
          assignment_id?: string
          author_id?: string
          body?: string
          team_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "workout_assignment_notes_assignment_id_fkey"
            columns: ["assignment_id"]
            isOneToOne: true
            referencedRelation: "workout_assignments"
            referencedColumns: ["id"]
          },
        ]
      }
      workout_assignment_operations: {
        Row: {
          actor_id: string
          operation_id: string
          payload: string
          recipient_id: string
          revision: number
        }
        ComputedFields: never
        Insert: {
          actor_id: string
          operation_id: string
          payload: string
          recipient_id: string
          revision: number
        }
        Update: {
          actor_id?: string
          operation_id?: string
          payload?: string
          recipient_id?: string
          revision?: number
        }
        Relationships: []
      }
      workout_assignment_recipients: {
        Row: {
          assignment_id: string
          athlete_id: string
          completed_at: string | null
          done: NonNullable<Json>
          id: string
          organization_id: string
          revision: number
          scheduled_at: string | null
          started_at: string | null
          state: string
          team_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          assignment_id: string
          athlete_id: string
          completed_at?: string | null
          done?: NonNullable<Json>
          id?: string
          organization_id: string
          revision?: number
          scheduled_at?: string | null
          started_at?: string | null
          state?: string
          team_id: string
          updated_at?: string
        }
        Update: {
          assignment_id?: string
          athlete_id?: string
          completed_at?: string | null
          done?: NonNullable<Json>
          id?: string
          organization_id?: string
          revision?: number
          scheduled_at?: string | null
          started_at?: string | null
          state?: string
          team_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "workout_assignment_recipients_assignment_id_team_id_organi_fkey"
            columns: ["assignment_id", "team_id", "organization_id"]
            isOneToOne: false
            referencedRelation: "workout_assignments"
            referencedColumns: ["id", "team_id", "organization_id"]
          },
          {
            foreignKeyName: "workout_assignment_recipients_athlete_id_team_id_organizat_fkey"
            columns: ["athlete_id", "team_id", "organization_id"]
            isOneToOne: false
            referencedRelation: "athletes"
            referencedColumns: ["id", "team_id", "organization_id"]
          },
        ]
      }
      workout_assignments: {
        Row: {
          cancelled_at: string | null
          cancelled_by: string | null
          created_at: string
          created_by: string
          id: string
          kind: string
          minutes: number
          mode: string
          operation_id: string
          organization_id: string
          payload_hash: string
          session_id: string | null
          snapshot: NonNullable<Json>
          source_id: string | null
          source_kind: string
          source_revision: number | null
          team_id: string
          title: string
          window_from: string | null
          window_to: string | null
        }
        ComputedFields: never
        Insert: {
          cancelled_at?: string | null
          cancelled_by?: string | null
          created_at?: string
          created_by: string
          id?: string
          kind: string
          minutes: number
          mode: string
          operation_id: string
          organization_id: string
          payload_hash: string
          session_id?: string | null
          snapshot: NonNullable<Json>
          source_id?: string | null
          source_kind: string
          source_revision?: number | null
          team_id: string
          title: string
          window_from?: string | null
          window_to?: string | null
        }
        Update: {
          cancelled_at?: string | null
          cancelled_by?: string | null
          created_at?: string
          created_by?: string
          id?: string
          kind?: string
          minutes?: number
          mode?: string
          operation_id?: string
          organization_id?: string
          payload_hash?: string
          session_id?: string | null
          snapshot?: NonNullable<Json>
          source_id?: string | null
          source_kind?: string
          source_revision?: number | null
          team_id?: string
          title?: string
          window_from?: string | null
          window_to?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "workout_assignments_session_id_team_id_organization_id_fkey"
            columns: ["session_id", "team_id", "organization_id"]
            isOneToOne: false
            referencedRelation: "team_sessions"
            referencedColumns: ["id", "team_id", "organization_id"]
          },
          {
            foreignKeyName: "workout_assignments_team_id_organization_id_fkey"
            columns: ["team_id", "organization_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id", "organization_id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      accept_guardian_invitation: { Args: { _token: string }; Returns: string }
      access_invitation_hash: { Args: { _canonical: string }; Returns: string }
      access_invitation_prerequisites_met: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      access_invitation_random: { Args: { _length: number }; Returns: string }
      access_invitation_scopes: {
        Args: { _user_id: string }
        Returns: string[]
      }
      access_next_actor: { Args: { _blockers: string[] }; Returns: string }
      access_prerequisite_blockers: {
        Args: {
          _athlete_id: string
          _linking?: boolean
          _role: Database["public"]["Enums"]["app_role"]
          _team_id: string
          _user_id: string
        }
        Returns: string[]
      }
      acknowledge_child_explanation: {
        Args: { _locale: string; _operation_id: string; _version: string }
        Returns: string
      }
      acknowledge_concern: { Args: { _id: string }; Returns: undefined }
      add_dev_evidence: {
        Args: {
          _assessment_id: string
          _athlete_id: string
          _confidence: string
          _kind: string
          _limitations: string
          _observed_on: string
          _report_id: string
          _shared: boolean
          _statement: string
        }
        Returns: string
      }
      add_media_annotation: {
        Args: {
          _at_ms: number
          _body: string
          _clip: string
          _link_id: string
          _link_kind: string
          _visibility: string
        }
        Returns: string
      }
      ai_finish: {
        Args: {
          _error_code: string
          _id: string
          _input_tokens: number
          _latency_ms: number
          _output_tokens: number
          _status: string
          _validation: Json
        }
        Returns: undefined
      }
      ai_reserve: {
        Args: {
          _action: string
          _model: string
          _prompt_version: string
          _team_id: string
        }
        Returns: string
      }
      assign_workout: {
        Args: {
          _athlete_ids: string[]
          _kind: string
          _minutes: number
          _mode: string
          _operation_id: string
          _session_id: string
          _snapshot: Json
          _source_id: string
          _source_kind: string
          _staff_note: string
          _team_id: string
          _title: string
          _whole_team: boolean
          _window_from: string
          _window_to: string
        }
        Returns: Json
      }
      athlete_band_ok: { Args: { _athlete_id: string }; Returns: boolean }
      athlete_guardian_active: {
        Args: { _athlete_id: string }
        Returns: boolean
      }
      athlete_has_permission: {
        Args: { _athlete_id: string; _purpose: string }
        Returns: boolean
      }
      athlete_permission_active: {
        Args: { _athlete_id: string; _purpose: string }
        Returns: boolean
      }
      athlete_permission_state: {
        Args: { _athlete_id: string; _purpose: string }
        Returns: string
      }
      can_access_team: { Args: { _team_id: string }; Returns: boolean }
      can_author_learn: { Args: Record<PropertyKey, never>; Returns: boolean }
      can_author_wellness: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      can_keep_private_strength: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      can_manage_matches: { Args: { _team_id: string }; Returns: boolean }
      can_manage_media_clip: { Args: { _clip: string }; Returns: boolean }
      can_play_media_clip: { Args: { _clip: string }; Returns: boolean }
      can_read_athlete: { Args: { _athlete_id: string }; Returns: boolean }
      can_read_strength_program: {
        Args: { _program_id: string }
        Returns: boolean
      }
      can_use_catalog: { Args: Record<PropertyKey, never>; Returns: boolean }
      can_view_published_progress: {
        Args: { _athlete_id: string }
        Returns: boolean
      }
      cancel_workout_assignment: { Args: { _id: string }; Returns: undefined }
      card_best: {
        Args: {
          _athlete: string
          _method: string
          _metric: string
          _shoes: string
        }
        Returns: number
      }
      card_can_read: { Args: { _athlete: string }; Returns: boolean }
      card_update_visible: { Args: { _update: string }; Returns: boolean }
      child_ack_current: {
        Args: { _athlete_id: string; _user_id: string }
        Returns: boolean
      }
      child_documents_state: { Args: { _athlete_id: string }; Returns: string }
      child_documents_status: { Args: { _athlete_id: string }; Returns: Json }
      child_workouts: { Args: { _athlete_id: string }; Returns: Json }
      claim_access_invitation: { Args: { _code: string }; Returns: Json }
      claim_stale_media_uploads: {
        Args: { _owner: string }
        Returns: {
          id: string
          object_key: string
        }[]
      }
      command_court_run: {
        Args: {
          _action: string
          _focus?: string
          _note?: string
          _operation_id: string
          _plan_id: string
          _revision: number
        }
        Returns: string
      }
      command_match: {
        Args: {
          _action: string
          _match_id: string
          _operation_id: string
          _payload?: Json
          _revision: number
        }
        Returns: Json
      }
      command_strength_workout: {
        Args: {
          _action: string
          _id: string
          _operation_id: string
          _payload: Json
          _revision: number
        }
        Returns: number
      }
      complete_learn_lesson: {
        Args: { _answers: number[]; _locale: string; _version_id: string }
        Returns: Json
      }
      correct_assessment: {
        Args: {
          _attempts: number
          _conditions: string
          _id: string
          _published: boolean
          _reason: string
          _revision: number
          _successes: number
        }
        Returns: undefined
      }
      correct_court_run: {
        Args: {
          _focus: string
          _notes: string
          _operation_id: string
          _plan_id: string
          _reason: string
          _revision: number
        }
        Returns: undefined
      }
      correct_match_event: {
        Args: {
          _event_id: string
          _operation_id: string
          _patch: Json
          _reason: string
          _revision: number
        }
        Returns: Json
      }
      correct_match_with_observation: {
        Args: {
          _detail: Json
          _event_id: string
          _operation_id: string
          _patch: Json
          _reason: string
          _revision: number
        }
        Returns: Json
      }
      correct_media_annotation: {
        Args: {
          _body: string
          _id: string
          _reason: string
          _revision: number
          _visibility: string
        }
        Returns: undefined
      }
      create_assessment_protocol: {
        Args: { _difficulty: string; _skill: string; _texts: Json }
        Returns: string
      }
      create_consent_text: {
        Args: {
          _approved?: boolean
          _body: string
          _locale: string
          _purpose: string
          _version: number
        }
        Returns: string
      }
      create_exercise_version: {
        Args: {
          _attributes: Json
          _diagram: Json
          _domain: string
          _exercise_id: string
          _expected_version: number
          _rights: string
          _sources: string
          _texts: Json
        }
        Returns: string
      }
      create_learn_version: {
        Args: {
          _diagram: Json
          _expected_version: number
          _item_id: string
          _kind: string
          _links: Json
          _related: string[]
          _slug: string
          _sources: string
          _texts: Json
          _topic: string
        }
        Returns: string
      }
      create_media_clip: {
        Args: {
          _context: string
          _request_id: string
          _subjects: string[]
          _team_id: string
          _title: string
          _unknown_subjects: boolean
        }
        Returns: Json
      }
      create_wellness_version: {
        Args: {
          _card_id: string
          _expected_version: number
          _sources: string
          _texts: Json
        }
        Returns: string
      }
      current_legal_state: {
        Args: Record<PropertyKey, never>
        Returns: {
          decision: string
          is_current: boolean
          kind: string
          locale: string
          version: string
        }[]
      }
      decide_match_stats: {
        Args: {
          _athlete: string
          _expected: number
          _grant: boolean
          _locale: string
          _op: string
          _version: number
        }
        Returns: number
      }
      delete_dev_report_draft: { Args: { _id: string }; Returns: undefined }
      dev_log: {
        Args: {
          _action: string
          _athlete: string
          _details: Json
          _target: string
          _team: string
        }
        Returns: undefined
      }
      exercise_version_reviewed: {
        Args: { _version_id: string }
        Returns: boolean
      }
      family_access_blockers: { Args: { _user_id: string }; Returns: string[] }
      finish_media_validation: {
        Args: {
          _clip: string
          _duration_ms: number
          _mime: string
          _ok: boolean
          _reason: string
          _sha256: string
          _size: number
        }
        Returns: Json
      }
      get_guardian_relationships: {
        Args: { _team_id?: string }
        Returns: {
          athlete_id: string
          guardian_id: string
          id: string
          revoked_at: string
          team_id: string
          verified_at: string
        }[]
      }
      grant_media_viewer: {
        Args: { _clip: string; _grantee: string }
        Returns: string
      }
      grant_reviewer_scope: {
        Args: {
          _basis: string
          _domain: string
          _locale: string
          _user_id: string
        }
        Returns: string
      }
      has_approved_access: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      is_adult_user: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_approved_owner: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_athlete_self: { Args: { _athlete_id: string }; Returns: boolean }
      is_catalog_author: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_dev_plan_version_athlete: {
        Args: { _version_id: string }
        Returns: boolean
      }
      is_linked_guardian: { Args: { _athlete_id: string }; Returns: boolean }
      is_staff_user: {
        Args: { _team_id: string; _user_id: string }
        Returns: boolean
      }
      is_strength_reviewer: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      is_team_staff: { Args: { _team_id: string }; Returns: boolean }
      issue_guardian_invitation: {
        Args: {
          _athlete_id: string
          _guardian_id: string
          _verification_note: string
        }
        Returns: Json
      }
      journal_shared_with_me: { Args: { _entry_id: string }; Returns: boolean }
      jump_subject_ok: { Args: { _athlete: string }; Returns: boolean }
      jump_tests_staff: { Args: { _athlete: string }; Returns: boolean }
      learn_version_approved: {
        Args: { _locale: string; _version_id: string }
        Returns: boolean
      }
      learn_version_visible: { Args: { _version_id: string }; Returns: boolean }
      legal_receipts_current: { Args: { _user_id: string }; Returns: boolean }
      mark_attendance: {
        Args: {
          _athlete_id: string
          _reason: string
          _session_id: string
          _state: string
        }
        Returns: undefined
      }
      mark_card_update_read: { Args: { _update: string }; Returns: boolean }
      mark_media_object_removed: { Args: { _clip: string }; Returns: undefined }
      mark_notifications_read: { Args: { _ids: string[] }; Returns: number }
      match_data_ok: { Args: { _match: string }; Returns: boolean }
      match_data_staff: { Args: { _match: string }; Returns: boolean }
      match_eligible: { Args: { _athlete: string }; Returns: boolean }
      match_refresh_set: { Args: { _set_id: string }; Returns: Json }
      match_roster: { Args: { _team: string }; Returns: Json }
      match_set_state: { Args: { _set_id: string }; Returns: Json }
      match_stat_enabled: { Args: Record<PropertyKey, never>; Returns: boolean }
      match_stat_link: {
        Args: { _actor: string; _athlete: string }
        Returns: string
      }
      match_stat_window: { Args: { _athlete: string }; Returns: string }
      match_statistics: {
        Args: {
          _from?: string
          _match_id?: string
          _set_id?: string
          _team_id: string
          _to?: string
        }
        Returns: Json
      }
      media_clip_pending_key: { Args: { _clip: string }; Returns: string }
      media_retention_candidates: {
        Args: Record<PropertyKey, never>
        Returns: {
          id: string
          object_key: string
          retention_until: string
          status: string
        }[]
      }
      media_subjects_permitted: { Args: { _clip: string }; Returns: boolean }
      minor_access_active: { Args: { _athlete_id: string }; Returns: boolean }
      my_access_invitation: { Args: Record<PropertyKey, never>; Returns: Json }
      my_access_request: { Args: Record<PropertyKey, never>; Returns: Json }
      my_access_status: { Args: Record<PropertyKey, never>; Returns: Json }
      my_match_stat_counts: { Args: { _athlete: string }; Returns: Json }
      my_match_stat_landings: { Args: { _athlete: string }; Returns: Json }
      my_match_stat_notice: {
        Args: { _athlete: string; _locale: string }
        Returns: Json
      }
      my_workout_for_update: {
        Args: { _recipient_id: string }
        Returns: {
          assignment_id: string
          athlete_id: string
          completed_at: string | null
          done: NonNullable<Json>
          id: string
          organization_id: string
          revision: number
          scheduled_at: string | null
          started_at: string | null
          state: string
          team_id: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "workout_assignment_recipients"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      my_workouts: { Args: Record<PropertyKey, never>; Returns: Json }
      notify_team: {
        Args: {
          _kind: string
          _staff_only: boolean
          _target: string
          _team: string
        }
        Returns: undefined
      }
      nt_feedback_json: {
        Args: {
          _r: Omit<
            Database["public"]["Tables"]["nt_feedback_reports"]["Row"],
            Database["public"]["Tables"]["nt_feedback_reports"]["ComputedFields"]
          >
        }
        Returns: Json
      }
      nt_feedback_list: {
        Args: {
          _category?: string
          _offset?: number
          _owner?: boolean
          _priority?: string
          _status?: string
        }
        Returns: Json
      }
      nt_feedback_read: { Args: { _id: string }; Returns: Json }
      nt_feedback_review: {
        Args: {
          _id: string
          _operation: string
          _priority: string
          _reply: string
          _revision: number
          _status: string
        }
        Returns: undefined
      }
      nt_feedback_submit: {
        Args: {
          _category: string
          _description: string
          _id: string
          _name: string
          _path: string
          _title: string
        }
        Returns: string
      }
      nt_private_beta_ready: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      nt_training_read: { Args: { _athlete: string }; Returns: Json }
      nt_training_save: {
        Args: {
          _athlete: string
          _baseline: number
          _practice: number
          _retest: number
          _revision: number
          _skill: string
          _week: string
        }
        Returns: Json
      }
      nt_training_scope: {
        Args: { _athlete: string }
        Returns: {
          team_id: string
          window_start: string
        }[]
      }
      nt_untrusted_caller: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      nt_weekly_mark: {
        Args: {
          _athlete: string
          _personal: boolean
          _revision: number
          _team: string
          _together: boolean
          _week: string
        }
        Returns: Json
      }
      nt_weekly_read: {
        Args: { _athlete: string; _team: string }
        Returns: Json
      }
      observation_slot: {
        Args: { _event: string; _player: string }
        Returns: number
      }
      owner_access_remediation: {
        Args: Record<PropertyKey, never>
        Returns: {
          blockers: string[]
          user_id: string
        }[]
      }
      owner_access_request_blockers: {
        Args: Record<PropertyKey, never>
        Returns: {
          athlete_id: string
          blockers: string[]
          invitation_id: string
        }[]
      }
      owner_assign_self_coach: {
        Args: { _team_id: string }
        Returns: undefined
      }
      owner_bind_recipient: {
        Args: { _email: string; _expected: string; _invite: string }
        Returns: boolean
      }
      owner_create_team: { Args: { _name: string }; Returns: string }
      owner_decide_access_invitation: {
        Args: {
          _decision: string
          _expected_role: Database["public"]["Enums"]["app_role"]
          _expected_scopes: string[]
          _expected_team: string
          _expected_user: string
          _id: string
        }
        Returns: undefined
      }
      owner_decide_family_invitation: {
        Args: {
          _decision: string
          _expected_athlete: string
          _expected_role: Database["public"]["Enums"]["app_role"]
          _expected_scopes: string[]
          _expected_team: string
          _expected_user: string
          _id: string
          _verification_note?: string
        }
        Returns: undefined
      }
      owner_invariant: { Args: Record<PropertyKey, never>; Returns: Json }
      owner_issue_access_invitation: {
        Args: {
          _hours: number
          _role: Database["public"]["Enums"]["app_role"]
          _team_id: string
        }
        Returns: Json
      }
      owner_issue_family_invitation: {
        Args: {
          _athlete_id: string
          _hours: number
          _role: Database["public"]["Enums"]["app_role"]
          _team_id: string
        }
        Returns: Json
      }
      owner_personal_entry_ready: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      owner_review_account: {
        Args: {
          _role?: Database["public"]["Enums"]["app_role"]
          _state: Database["public"]["Enums"]["account_state"]
          _team_id?: string
          _user_id: string
        }
        Returns: undefined
      }
      owner_revoke_access_invitation: {
        Args: { _id: string }
        Returns: undefined
      }
      owner_revoke_scope: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _team_id?: string
          _user_id: string
        }
        Returns: undefined
      }
      owner_set_self_build: {
        Args: { _allowed: boolean; _athlete_id: string }
        Returns: undefined
      }
      owner_verify_eligibility: {
        Args: { _athlete_id: string; _band: string }
        Returns: undefined
      }
      owns_journal_entry: { Args: { _entry_id: string }; Returns: boolean }
      progress_my_workout: {
        Args: {
          _action: string
          _done: Json
          _operation_id: string
          _recipient_id: string
          _revision: number
        }
        Returns: number
      }
      raise_concern: {
        Args: {
          _body: string
          _category: string
          _share: boolean
          _team_id: string
        }
        Returns: string
      }
      read_athlete_card: { Args: { _athlete: string }; Returns: Json }
      read_court_link_states: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      read_jump_tests: { Args: { _athlete: string }; Returns: Json }
      read_match_observations: { Args: { _match_id: string }; Returns: Json }
      read_other_match_samples: { Args: { _match_id: string }; Returns: Json }
      read_session_tools: { Args: { _session: string }; Returns: Json }
      record_assessment: {
        Args: {
          _athlete_id: string
          _attempts: number
          _conditions: string
          _observed_on: string
          _protocol_id: string
          _published: boolean
          _source: string
          _successes: number
        }
        Returns: string
      }
      record_child_document: {
        Args: {
          _athlete_id: string
          _decision: string
          _kind: string
          _locale: string
          _operation_id: string
          _version: string
        }
        Returns: string
      }
      record_legal_receipt: {
        Args: {
          _decision: string
          _kind: string
          _locale: string
          _operation_id: string
          _version: string
        }
        Returns: string
      }
      record_match_event: {
        Args: {
          _event: Json
          _operation_id: string
          _revision: number
          _set_id: string
        }
        Returns: Json
      }
      record_other_match_sample: {
        Args: {
          _area: string
          _id: string
          _player: string
          _result: string
          _set_id: string
          _skill: string
        }
        Returns: boolean
      }
      remove_media_clip: { Args: { _clip: string }; Returns: string }
      request_strength_assignment: {
        Args: { _reason: string; _version_id: string }
        Returns: string
      }
      respond_dev_evidence: {
        Args: { _body: string; _id: string; _stance: string }
        Returns: string
      }
      respond_dev_plan: {
        Args: { _body: string; _stance: string; _version_id: string }
        Returns: string
      }
      review_dev_report: {
        Args: { _id: string; _note: string }
        Returns: undefined
      }
      review_exercise_version: {
        Args: {
          _decision: string
          _locale: string
          _note: string
          _version_id: string
        }
        Returns: string
      }
      review_learn_version: {
        Args: {
          _decision: string
          _locale: string
          _note: string
          _version_id: string
        }
        Returns: string
      }
      review_strength_assignment: {
        Args: { _assignment_id: string; _decision: string; _note: string }
        Returns: undefined
      }
      review_wellness_version: {
        Args: {
          _decision: string
          _locale: string
          _note: string
          _version_id: string
        }
        Returns: string
      }
      revoke_guardian_access: {
        Args: { _id: string; _invitation?: boolean }
        Returns: undefined
      }
      revoke_media_viewer: { Args: { _id: string }; Returns: undefined }
      revoke_reviewer_scope: { Args: { _scope_id: string }; Returns: undefined }
      save_adult_wellness_item: {
        Args: {
          _archive: boolean
          _body: string
          _id: string
          _kind: string
          _label: string
          _source: string
          _title: string
        }
        Returns: string
      }
      save_athlete_card: {
        Args: {
          _accent: string
          _arm: string
          _athlete: string
          _hand: string
          _jersey: number
          _operation: string
          _position: string
          _revision: number
        }
        Returns: Json
      }
      save_court_plan: {
        Args: {
          _id: string
          _operation_id: string
          _plan: Json
          _revision: number
          _team_id: string
        }
        Returns: string
      }
      save_dev_plan_version: {
        Args: {
          _athlete_id: string
          _criterion: string
          _equipment: string
          _evidence: string[]
          _exercises: string[]
          _expected_version: number
          _focus: string
          _lessons: string[]
          _minutes: number
          _plan_id: string
          _review_on: string
          _sessions: number
        }
        Returns: Json
      }
      save_dev_report: {
        Args: {
          _athlete_id: string
          _attempted: boolean
          _difficulty: string
          _difficulty_text: string
          _enjoyed: string
          _enjoyed_text: string
          _experience: string
          _goal: string
          _id: string
          _kind: string
          _plan_version_id: string
          _question: string
          _revision: number
          _submit: boolean
        }
        Returns: Json
      }
      save_jump_test: {
        Args: {
          _approach: number[]
          _athlete: string
          _block: number[]
          _date: string
          _id: string
          _method: string
          _operation: string
          _published: boolean
          _reach: number
          _reason: string
          _revision: number
          _shoes: string
        }
        Returns: Json
      }
      save_match: {
        Args: {
          _id: string
          _match: Json
          _operation_id: string
          _revision: number
          _team_id: string
        }
        Returns: Json
      }
      save_numeric_goal: {
        Args: {
          _active: boolean
          _athlete: string
          _due: string
          _method: string
          _metric: string
          _operation: string
          _revision: number
          _shoes: string
          _target: number
        }
        Returns: Json
      }
      save_progress_assignment: {
        Args: {
          _athlete_id: string
          _due_on: string
          _goal_id: string
          _id: string
          _published: boolean
          _review_on: string
          _title: string
        }
        Returns: string
      }
      save_progress_goal: {
        Args: {
          _active: boolean
          _athlete_id: string
          _due_on: string
          _id: string
          _is_primary: boolean
          _milestones: Json
          _published: boolean
          _review_on: string
          _skill: string
          _title: string
        }
        Returns: string
      }
      save_session_rsvp: {
        Args: {
          _athlete: string
          _event_minutes: number
          _event_start: string
          _operation: string
          _response: string
          _revision: number
          _session: string
        }
        Returns: Json
      }
      save_strength_program: {
        Args: {
          _context: string
          _expected_version: number
          _id: string
          _operation_id: string
          _sessions: Json
          _team_id: string
          _title: string
        }
        Returns: string
      }
      schedule_my_workout: {
        Args: {
          _date: string
          _operation_id: string
          _recipient_id: string
          _revision: number
          _time: string
        }
        Returns: number
      }
      self_build_workout: {
        Args: {
          _minutes: number
          _operation_id: string
          _snapshot: Json
          _title: string
          _window_from: string
          _window_to: string
        }
        Returns: string
      }
      session_subject_ok: { Args: { _athlete: string }; Returns: boolean }
      set_assignment_state: {
        Args: { _id: string; _state: string }
        Returns: undefined
      }
      set_athlete_match_profile: {
        Args: {
          _athlete_id: string
          _jersey_number: number
          _primary_position: string
          _reason?: string
          _secondary_position: string
        }
        Returns: undefined
      }
      set_media_sharing: {
        Args: { _clip: string; _shared: boolean }
        Returns: undefined
      }
      set_organization_settings: {
        Args: { _contact: string; _retention: string }
        Returns: undefined
      }
      set_session_plan: {
        Args: {
          _event_minutes: number
          _event_start: string
          _operation: string
          _plan: string
          _plan_revision: number
          _revision: number
          _session: string
        }
        Returns: Json
      }
      sign_athlete_consent: {
        Args: { _athlete_id: string; _granted: boolean; _text_id: string }
        Returns: string
      }
      team_self_build: {
        Args: { _team_id: string }
        Returns: {
          athlete_id: string
        }[]
      }
      team_workouts: { Args: { _team_id: string }; Returns: Json }
      transition_dev_plan: {
        Args: { _action: string; _note: string; _version_id: string }
        Returns: string
      }
      undo_match_event: {
        Args: {
          _operation_id: string
          _reason?: string
          _revision: number
          _set_id: string
        }
        Returns: Json
      }
      update_team_record: {
        Args: { _entity: string; _id: string; _patch: Json; _reason: string }
        Returns: undefined
      }
      valid_exercise_diagram: { Args: { _d: Json }; Returns: boolean }
      valid_strength_sets: { Args: { _s: Json }; Returns: boolean }
      valid_workout_snapshot: { Args: { _s: Json }; Returns: boolean }
      venue_today: { Args: Record<PropertyKey, never>; Returns: string }
      void_other_match_sample: { Args: { _id: string }; Returns: boolean }
      wellness_approved: {
        Args: { _locale: string; _version_id: string }
        Returns: boolean
      }
      wellness_version_visible: {
        Args: { _version_id: string }
        Returns: boolean
      }
      withdraw_athlete_consent: {
        Args: { _athlete_id: string; _purpose: string }
        Returns: string
      }
      withdraw_dev_evidence: {
        Args: { _id: string; _reason: string }
        Returns: undefined
      }
      workout_row: {
        Args: {
          a: Omit<
            Database["public"]["Tables"]["workout_assignments"]["Row"],
            Database["public"]["Tables"]["workout_assignments"]["ComputedFields"]
          >
          r: Omit<
            Database["public"]["Tables"]["workout_assignment_recipients"]["Row"],
            Database["public"]["Tables"]["workout_assignment_recipients"]["ComputedFields"]
          >
        }
        Returns: Json
      }
      workout_snapshot_reviewed: { Args: { _s: Json }; Returns: boolean }
      workout_subject_ok: { Args: { _athlete_id: string }; Returns: boolean }
    }
    Enums: {
      account_state: "pending" | "approved" | "rejected" | "suspended"
      app_role: "owner" | "coach" | "adult_player" | "trainee" | "parent"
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
      account_state: ["pending", "approved", "rejected", "suspended"],
      app_role: ["owner", "coach", "adult_player", "trainee", "parent"],
    },
  },
} as const
