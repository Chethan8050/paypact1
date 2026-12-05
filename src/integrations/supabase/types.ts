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
      bank_details: {
        Row: {
          account_holder_name: string
          account_number_enc: string
          account_number_last4: string
          bank_name: string
          created_at: string
          ifsc: string
          razorpay_fund_account_id: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          account_holder_name: string
          account_number_enc: string
          account_number_last4: string
          bank_name: string
          created_at?: string
          ifsc: string
          razorpay_fund_account_id?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          account_holder_name?: string
          account_number_enc?: string
          account_number_last4?: string
          bank_name?: string
          created_at?: string
          ifsc?: string
          razorpay_fund_account_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      idempotency_keys: {
        Row: {
          created_at: string
          id: string
          key: string
          project_id: string | null
          response: Json | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          key: string
          project_id?: string | null
          response?: Json | null
        }
        Update: {
          created_at?: string
          id?: string
          key?: string
          project_id?: string | null
          response?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "idempotency_keys_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      ledger_entries: {
        Row: {
          amount_paise: number
          created_at: string
          id: string
          idempotency_key: string | null
          meta: Json | null
          milestone_id: string | null
          project_id: string
          provider_ref: string | null
          type: Database["public"]["Enums"]["ledger_entry_type"]
        }
        ComputedFields: never
        Insert: {
          amount_paise: number
          created_at?: string
          id?: string
          idempotency_key?: string | null
          meta?: Json | null
          milestone_id?: string | null
          project_id: string
          provider_ref?: string | null
          type: Database["public"]["Enums"]["ledger_entry_type"]
        }
        Update: {
          amount_paise?: number
          created_at?: string
          id?: string
          idempotency_key?: string | null
          meta?: Json | null
          milestone_id?: string | null
          project_id?: string
          provider_ref?: string | null
          type?: Database["public"]["Enums"]["ledger_entry_type"]
        }
        Relationships: [
          {
            foreignKeyName: "ledger_entries_milestone_id_fkey"
            columns: ["milestone_id"]
            isOneToOne: false
            referencedRelation: "milestones"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ledger_entries_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      legacy_users: {
        Row: {
          auth_user_id: string | null
          claimed_at: string | null
          created_at: string
          email: string
          legacy_id: string
          name: string
          role: Database["public"]["Enums"]["user_role"]
        }
        ComputedFields: never
        Insert: {
          auth_user_id?: string | null
          claimed_at?: string | null
          created_at?: string
          email: string
          legacy_id: string
          name: string
          role: Database["public"]["Enums"]["user_role"]
        }
        Update: {
          auth_user_id?: string | null
          claimed_at?: string | null
          created_at?: string
          email?: string
          legacy_id?: string
          name?: string
          role?: Database["public"]["Enums"]["user_role"]
        }
        Relationships: []
      }
      milestones: {
        Row: {
          amount_paise: number
          approved_at: string | null
          created_at: string
          deliverable_key: string | null
          deliverable_url: string | null
          description: string | null
          due_at: string | null
          id: string
          order_index: number
          project_id: string
          released_at: string | null
          revision_count: number
          revision_note: string | null
          status: Database["public"]["Enums"]["milestone_status"]
          submit_note: string | null
          submitted_at: string | null
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount_paise: number
          approved_at?: string | null
          created_at?: string
          deliverable_key?: string | null
          deliverable_url?: string | null
          description?: string | null
          due_at?: string | null
          id?: string
          order_index: number
          project_id: string
          released_at?: string | null
          revision_count?: number
          revision_note?: string | null
          status?: Database["public"]["Enums"]["milestone_status"]
          submit_note?: string | null
          submitted_at?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          amount_paise?: number
          approved_at?: string | null
          created_at?: string
          deliverable_key?: string | null
          deliverable_url?: string | null
          description?: string | null
          due_at?: string | null
          id?: string
          order_index?: number
          project_id?: string
          released_at?: string | null
          revision_count?: number
          revision_note?: string | null
          status?: Database["public"]["Enums"]["milestone_status"]
          submit_note?: string | null
          submitted_at?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "milestones_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      processed_events: {
        Row: {
          created_at: string
          event_id: string
          id: string
          provider: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          event_id: string
          id?: string
          provider: string
        }
        Update: {
          created_at?: string
          event_id?: string
          id?: string
          provider?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          created_at: string
          email: string
          id: string
          name: string
          role: Database["public"]["Enums"]["user_role"] | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          id: string
          name?: string
          role?: Database["public"]["Enums"]["user_role"] | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          name?: string
          role?: Database["public"]["Enums"]["user_role"] | null
          updated_at?: string
        }
        Relationships: []
      }
      project_events: {
        Row: {
          actor_id: string | null
          created_at: string
          id: string
          message: string
          meta: Json | null
          project_id: string
          type: Database["public"]["Enums"]["event_type"]
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          created_at?: string
          id?: string
          message: string
          meta?: Json | null
          project_id: string
          type: Database["public"]["Enums"]["event_type"]
        }
        Update: {
          actor_id?: string | null
          created_at?: string
          id?: string
          message?: string
          meta?: Json | null
          project_id?: string
          type?: Database["public"]["Enums"]["event_type"]
        }
        Relationships: [
          {
            foreignKeyName: "project_events_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      projects: {
        Row: {
          client_id: string
          created_at: string
          description: string | null
          freelancer_id: string
          id: string
          payment_link_id: string | null
          payment_link_url: string | null
          provider_payment_id: string | null
          status: Database["public"]["Enums"]["project_status"]
          termination_proposal: Json | null
          title: string
          total_amount_paise: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          client_id: string
          created_at?: string
          description?: string | null
          freelancer_id: string
          id?: string
          payment_link_id?: string | null
          payment_link_url?: string | null
          provider_payment_id?: string | null
          status?: Database["public"]["Enums"]["project_status"]
          termination_proposal?: Json | null
          title: string
          total_amount_paise: number
          updated_at?: string
        }
        Update: {
          client_id?: string
          created_at?: string
          description?: string | null
          freelancer_id?: string
          id?: string
          payment_link_id?: string | null
          payment_link_url?: string | null
          provider_payment_id?: string | null
          status?: Database["public"]["Enums"]["project_status"]
          termination_proposal?: Json | null
          title?: string
          total_amount_paise?: number
          updated_at?: string
        }
        Relationships: []
      }
      waitlist_entries: {
        Row: {
          created_at: string
          email: string
          id: string
          name: string | null
          role: Database["public"]["Enums"]["user_role"]
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          id?: string
          name?: string | null
          role: Database["public"]["Enums"]["user_role"]
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          name?: string | null
          role?: Database["public"]["Enums"]["user_role"]
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      is_project_party: { Args: { _project: string }; Returns: boolean }
    }
    Enums: {
      event_type:
        | "PROJECT_CREATED"
        | "FUNDING_LINK_CREATED"
        | "PROJECT_FUNDED"
        | "MILESTONE_SUBMITTED"
        | "MILESTONE_APPROVED"
        | "MILESTONE_REVISION_REQUESTED"
        | "MILESTONE_REJECTED"
        | "MILESTONE_AUTO_APPROVED"
        | "MILESTONE_RELEASED"
        | "TERMINATION_PROPOSED"
        | "TERMINATION_CONFIRMED"
        | "DISPUTE_OPENED"
        | "BANK_UPDATED"
      ledger_entry_type:
        | "FUND_RECEIVED"
        | "MILESTONE_RELEASED"
        | "PLATFORM_FEE"
        | "PAYOUT_INITIATED"
        | "PAYOUT_SUCCEEDED"
        | "PAYOUT_FAILED"
        | "REFUND_INITIATED"
        | "REFUND_SUCCEEDED"
        | "DISPUTE_OPENED"
      milestone_status:
        | "PENDING"
        | "FUNDED"
        | "SUBMITTED"
        | "REVISION_REQUESTED"
        | "APPROVED"
        | "AUTO_APPROVED"
        | "RELEASED"
        | "DISPUTED"
      project_status:
        | "DRAFT"
        | "PENDING_FUNDING"
        | "FUNDED"
        | "COMPLETED"
        | "TERMINATED"
        | "DISPUTED"
      user_role: "CLIENT" | "FREELANCER"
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
      event_type: [
        "PROJECT_CREATED",
        "FUNDING_LINK_CREATED",
        "PROJECT_FUNDED",
        "MILESTONE_SUBMITTED",
        "MILESTONE_APPROVED",
        "MILESTONE_REVISION_REQUESTED",
        "MILESTONE_REJECTED",
        "MILESTONE_AUTO_APPROVED",
        "MILESTONE_RELEASED",
        "TERMINATION_PROPOSED",
        "TERMINATION_CONFIRMED",
        "DISPUTE_OPENED",
        "BANK_UPDATED",
      ],
      ledger_entry_type: [
        "FUND_RECEIVED",
        "MILESTONE_RELEASED",
        "PLATFORM_FEE",
        "PAYOUT_INITIATED",
        "PAYOUT_SUCCEEDED",
        "PAYOUT_FAILED",
        "REFUND_INITIATED",
        "REFUND_SUCCEEDED",
        "DISPUTE_OPENED",
      ],
      milestone_status: [
        "PENDING",
        "FUNDED",
        "SUBMITTED",
        "REVISION_REQUESTED",
        "APPROVED",
        "AUTO_APPROVED",
        "RELEASED",
        "DISPUTED",
      ],
      project_status: [
        "DRAFT",
        "PENDING_FUNDING",
        "FUNDED",
        "COMPLETED",
        "TERMINATED",
        "DISPUTED",
      ],
      user_role: ["CLIENT", "FREELANCER"],
    },
  },
} as const
