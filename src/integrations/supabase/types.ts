export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.18";
  };
  public: {
    Tables: {
      chat_messages: {
        Row: {
          content: string;
          created_at: string;
          id: string;
          role: string;
          subject_id: string | null;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          content: string;
          created_at?: string;
          id?: string;
          role: string;
          subject_id?: string | null;
          user_id?: string;
        };
        Update: {
          content?: string;
          created_at?: string;
          id?: string;
          role?: string;
          subject_id?: string | null;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "chat_messages_subject_id_fkey";
            columns: ["subject_id"];
            isOneToOne: false;
            referencedRelation: "subjects";
            referencedColumns: ["id"];
          },
        ];
      };
      excluded_study_dates: {
        Row: {
          date: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          date: string;
          user_id?: string;
        };
        Update: {
          date?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      manual_plan_dates: {
        Row: { created_at: string; date: string; user_id: string };
        ComputedFields: never;
        Insert: { created_at?: string; date: string; user_id?: string };
        Update: { created_at?: string; date?: string; user_id?: string };
        Relationships: [];
      };
      plan_items: {
        Row: {
          completed_amount: number;
          created_at: string;
          date: string;
          id: string;
          textbook_id: string;
          unit_end: number;
          unit_start: number;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          completed_amount?: number;
          created_at?: string;
          date: string;
          id?: string;
          textbook_id: string;
          unit_end: number;
          unit_start: number;
          user_id?: string;
        };
        Update: {
          completed_amount?: number;
          created_at?: string;
          date?: string;
          id?: string;
          textbook_id?: string;
          unit_end?: number;
          unit_start?: number;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "plan_items_textbook_id_fkey";
            columns: ["textbook_id"];
            isOneToOne: false;
            referencedRelation: "textbooks";
            referencedColumns: ["id"];
          },
        ];
      };
      subjects: {
        Row: {
          created_at: string;
          current_score: number | null;
          id: string;
          name: string;
          study_content: string | null;
          study_range: string | null;
          target_score: number | null;
          textbook_name: string | null;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          current_score?: number | null;
          id?: string;
          name: string;
          study_content?: string | null;
          study_range?: string | null;
          target_score?: number | null;
          textbook_name?: string | null;
          user_id?: string;
        };
        Update: {
          created_at?: string;
          current_score?: number | null;
          id?: string;
          name?: string;
          study_content?: string | null;
          study_range?: string | null;
          target_score?: number | null;
          textbook_name?: string | null;
          user_id?: string;
        };
        Relationships: [];
      };
      textbooks: {
        Row: {
          created_at: string;
          day_ranges: NonNullable<Json>;
          end_date: string;
          end_unit: number;
          id: string;
          initial_completed: number;
          max_per_day: number | null;
          memo: string | null;
          name: string;
          start_date: string;
          start_unit: number;
          status: string;
          subject_id: string | null;
          unit_type: string;
          units_per_day: number;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          day_ranges?: NonNullable<Json>;
          end_date: string;
          end_unit: number;
          id?: string;
          initial_completed?: number;
          max_per_day?: number | null;
          memo?: string | null;
          name: string;
          start_date: string;
          start_unit?: number;
          status?: string;
          subject_id?: string | null;
          unit_type: string;
          units_per_day?: number;
          user_id?: string;
        };
        Update: {
          created_at?: string;
          day_ranges?: NonNullable<Json>;
          end_date?: string;
          end_unit?: number;
          id?: string;
          initial_completed?: number;
          max_per_day?: number | null;
          memo?: string | null;
          name?: string;
          start_date?: string;
          start_unit?: number;
          status?: string;
          subject_id?: string | null;
          unit_type?: string;
          units_per_day?: number;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "textbooks_subject_id_fkey";
            columns: ["subject_id"];
            isOneToOne: false;
            referencedRelation: "subjects";
            referencedColumns: ["id"];
          },
        ];
      };
      weekday_settings: {
        Row: {
          is_rest: boolean;
          subject_ids: string[];
          user_id: string;
          weekday: number;
        };
        ComputedFields: never;
        Insert: {
          is_rest?: boolean;
          subject_ids?: string[];
          user_id?: string;
          weekday: number;
        };
        Update: {
          is_rest?: boolean;
          subject_ids?: string[];
          user_id?: string;
          weekday?: number;
        };
        Relationships: [];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      [_ in never]: never;
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema["Enums"] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    keyof DefaultSchema["CompositeTypes"] | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  public: {
    Enums: {},
  },
} as const;
