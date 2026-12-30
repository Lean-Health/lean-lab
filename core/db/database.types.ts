export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type Database = {
  graphql_public: {
    Tables: {
      [_ in never]: never;
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      graphql: {
        Args: {
          extensions?: Json;
          operationName?: string;
          query?: string;
          variables?: Json;
        };
        Returns: Json;
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
  public: {
    Tables: {
      blocks: {
        Row: {
          case_id: string | null;
          created_at: string;
          id: string;
          label: string;
          macro_description: string | null;
          specimen_id: string | null;
          status: string;
        };
        Insert: {
          case_id?: string | null;
          created_at?: string;
          id?: string;
          label: string;
          macro_description?: string | null;
          specimen_id?: string | null;
          status?: string;
        };
        Update: {
          case_id?: string | null;
          created_at?: string;
          id?: string;
          label?: string;
          macro_description?: string | null;
          specimen_id?: string | null;
          status?: string;
        };
        Relationships: [
          {
            foreignKeyName: "blocks_case_id_fkey";
            columns: ["case_id"];
            isOneToOne: false;
            referencedRelation: "cases";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "blocks_specimen_id_fkey";
            columns: ["specimen_id"];
            isOneToOne: false;
            referencedRelation: "specimens";
            referencedColumns: ["id"];
          },
        ];
      };
      cases: {
        Row: {
          assigned_pathologist: string | null;
          assigned_to: string | null;
          billing_status: string;
          clinical_info: string | null;
          created_at: string;
          date_received: string | null;
          diagnosis_text: string | null;
          dob: string | null;
          id: string;
          immuno_text: string | null;
          is_urgent: boolean | null;
          macroscopic_description: string | null;
          micro_description: string | null;
          molecular_text: string | null;
          origin: string | null;
          origin_department: string | null;
          patient_name: string;
          priority: string | null;
          request_url: string | null;
          results_ready: boolean | null;
          specimen_count: number | null;
          specimen_type: string | null;
          status: Database["public"]["Enums"]["case_status"];
        };
        Insert: {
          assigned_pathologist?: string | null;
          assigned_to?: string | null;
          billing_status?: string;
          clinical_info?: string | null;
          created_at?: string;
          date_received?: string | null;
          diagnosis_text?: string | null;
          dob?: string | null;
          id: string;
          immuno_text?: string | null;
          is_urgent?: boolean | null;
          macroscopic_description?: string | null;
          micro_description?: string | null;
          molecular_text?: string | null;
          origin?: string | null;
          origin_department?: string | null;
          patient_name: string;
          priority?: string | null;
          request_url?: string | null;
          results_ready?: boolean | null;
          specimen_count?: number | null;
          specimen_type?: string | null;
          status?: Database["public"]["Enums"]["case_status"];
        };
        Update: {
          assigned_pathologist?: string | null;
          assigned_to?: string | null;
          billing_status?: string;
          clinical_info?: string | null;
          created_at?: string;
          date_received?: string | null;
          diagnosis_text?: string | null;
          dob?: string | null;
          id?: string;
          immuno_text?: string | null;
          is_urgent?: boolean | null;
          macroscopic_description?: string | null;
          micro_description?: string | null;
          molecular_text?: string | null;
          origin?: string | null;
          origin_department?: string | null;
          patient_name?: string;
          priority?: string | null;
          request_url?: string | null;
          results_ready?: boolean | null;
          specimen_count?: number | null;
          specimen_type?: string | null;
          status?: Database["public"]["Enums"]["case_status"];
        };
        Relationships: [];
      };
      doctors: {
        Row: {
          id: string;
          name: string;
        };
        Insert: {
          id?: string;
          name: string;
        };
        Update: {
          id?: string;
          name?: string;
        };
        Relationships: [];
      };
      pathologists: {
        Row: {
          created_at: string;
          id: string;
          is_active: boolean;
          name: string;
        };
        Insert: {
          created_at?: string;
          id?: string;
          is_active?: boolean;
          name: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          is_active?: boolean;
          name?: string;
        };
        Relationships: [];
      };
      slides: {
        Row: {
          block_id: string;
          created_at: string;
          digital_image_url: string | null;
          id: string;
          label: string | null;
          qr_code_string: string | null;
          stain_type: Database["public"]["Enums"]["stain_type"];
          status: Database["public"]["Enums"]["slide_status"];
        };
        Insert: {
          block_id: string;
          created_at?: string;
          digital_image_url?: string | null;
          id?: string;
          label?: string | null;
          qr_code_string?: string | null;
          stain_type: Database["public"]["Enums"]["stain_type"];
          status?: Database["public"]["Enums"]["slide_status"];
        };
        Update: {
          block_id?: string;
          created_at?: string;
          digital_image_url?: string | null;
          id?: string;
          label?: string | null;
          qr_code_string?: string | null;
          stain_type?: Database["public"]["Enums"]["stain_type"];
          status?: Database["public"]["Enums"]["slide_status"];
        };
        Relationships: [
          {
            foreignKeyName: "slides_block_id_fkey";
            columns: ["block_id"];
            isOneToOne: false;
            referencedRelation: "blocks";
            referencedColumns: ["id"];
          },
        ];
      };
      specimens: {
        Row: {
          case_id: string;
          created_at: string;
          description: string | null;
          id: string;
          label: string;
          qr_code_string: string | null;
          unprocessed_reason?: string | null;
        };
        Insert: {
          case_id: string;
          created_at?: string;
          description?: string | null;
          id?: string;
          label: string;
          qr_code_string?: string | null;
          unprocessed_reason?: string | null;
        };
        Update: {
          case_id?: string;
          created_at?: string;
          description?: string | null;
          id?: string;
          label?: string;
          qr_code_string?: string | null;
          unprocessed_reason?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "specimens_case_id_fkey";
            columns: ["case_id"];
            isOneToOne: false;
            referencedRelation: "cases";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      [_ in never]: never;
    };
    Enums: {
      case_status:
        | "registered"
        | "macro_done"
        | "processing"
        | "diagnosis_pending"
        | "reported"
        | "archived"
        | "billed"
        | "finalized"
        | "draft"
        | "assigned"
        | "in_progress"
        | "pending_review"
        | "pending_lab";
      slide_status: "cut" | "scanned" | "reviewed" | "pending" | "ready";
      stain_type:
        "HE" | "IHC" | "PAS" | "EVG" | "Fe" | "MOLECULAR" | "SPECIAL_STAIN";
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<
  keyof Database,
  "public"
>];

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
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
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
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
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
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {
      case_status: [
        "registered",
        "macro_done",
        "processing",
        "diagnosis_pending",
        "reported",
        "archived",
        "billed",
        "finalized",
        "draft",
        "assigned",
        "in_progress",
        "pending_review",
        "pending_lab",
      ],
      slide_status: ["cut", "scanned", "reviewed", "pending", "ready"],
      stain_type: [
        "HE",
        "IHC",
        "PAS",
        "EVG",
        "Fe",
        "MOLECULAR",
        "SPECIAL_STAIN",
      ],
    },
  },
} as const;
