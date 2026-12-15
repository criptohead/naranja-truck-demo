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
      categories: {
        Row: {
          id: string
          label: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          id: string
          label: string
          sort_order?: number
        }
        Update: {
          id?: string
          label?: string
          sort_order?: number
        }
        Relationships: []
      }
      chat_messages: {
        Row: {
          content: string
          created_at: string
          id: string
          is_read: boolean
          sender_role: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          content: string
          created_at?: string
          id?: string
          is_read?: boolean
          sender_role: string
          user_id: string
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          is_read?: boolean
          sender_role?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "chat_messages_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      order_items: {
        Row: {
          id: string
          is_promo: boolean
          order_id: string
          product_id: string | null
          product_name: string
          quantity: number
          size: string | null
          subtotal: number
          unit_price: number
          vitamins: string[]
        }
        ComputedFields: never
        Insert: {
          id?: string
          is_promo?: boolean
          order_id: string
          product_id?: string | null
          product_name: string
          quantity: number
          size?: string | null
          subtotal: number
          unit_price: number
          vitamins?: string[]
        }
        Update: {
          id?: string
          is_promo?: boolean
          order_id?: string
          product_id?: string | null
          product_name?: string
          quantity?: number
          size?: string | null
          subtotal?: number
          unit_price?: number
          vitamins?: string[]
        }
        Relationships: [
          {
            foreignKeyName: "order_items_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      orders: {
        Row: {
          created_at: string
          delivered_at: string | null
          id: string
          payment_method: string
          status: string
          total: number
          truck_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          delivered_at?: string | null
          id?: string
          payment_method: string
          status?: string
          total?: number
          truck_id?: string
          user_id: string
        }
        Update: {
          created_at?: string
          delivered_at?: string | null
          id?: string
          payment_method?: string
          status?: string
          total?: number
          truck_id?: string
          user_id?: string
        }
        Relationships: []
      }
      products: {
        Row: {
          category: string
          has_promo: boolean
          id: string
          image_url: string | null
          is_juice: boolean
          name: string
          price_1: number
          price_2: number | null
          size_1: string | null
          size_2: string | null
          sort_order: number
          stock: number
          vitamins_included: boolean
        }
        ComputedFields: never
        Insert: {
          category: string
          has_promo?: boolean
          id?: string
          image_url?: string | null
          is_juice?: boolean
          name: string
          price_1: number
          price_2?: number | null
          size_1?: string | null
          size_2?: string | null
          sort_order?: number
          stock?: number
          vitamins_included?: boolean
        }
        Update: {
          category?: string
          has_promo?: boolean
          id?: string
          image_url?: string | null
          is_juice?: boolean
          name?: string
          price_1?: number
          price_2?: number | null
          size_1?: string | null
          size_2?: string | null
          sort_order?: number
          stock?: number
          vitamins_included?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "products_category_fkey"
            columns: ["category"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          full_name: string | null
          id: string
          phone: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          full_name?: string | null
          id: string
          phone?: string | null
        }
        Update: {
          created_at?: string
          full_name?: string | null
          id?: string
          phone?: string | null
        }
        Relationships: []
      }
      promo_popups: {
        Row: {
          created_at: string
          cta_text: string
          cta_url: string
          id: string
          image_url: string
          is_active: boolean
          title: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          cta_text?: string
          cta_url?: string
          id?: string
          image_url: string
          is_active?: boolean
          title?: string
        }
        Update: {
          created_at?: string
          cta_text?: string
          cta_url?: string
          id?: string
          image_url?: string
          is_active?: boolean
          title?: string
        }
        Relationships: []
      }
      recharges: {
        Row: {
          amount: number
          created_at: string
          id: string
          reviewed_at: string | null
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          id?: string
          reviewed_at?: string | null
          status?: string
          user_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          id?: string
          reviewed_at?: string | null
          status?: string
          user_id?: string
        }
        Relationships: []
      }
      stamp_counters: {
        Row: {
          count: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          count?: number
          user_id: string
        }
        Update: {
          count?: number
          user_id?: string
        }
        Relationships: []
      }
      store_status: {
        Row: {
          id: number
          is_open: boolean
          reopen_message: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          id?: number
          is_open?: boolean
          reopen_message?: string
          updated_at?: string
        }
        Update: {
          id?: number
          is_open?: boolean
          reopen_message?: string
          updated_at?: string
        }
        Relationships: []
      }
      user_push_tokens: {
        Row: {
          token: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          token: string
          updated_at?: string
          user_id: string
        }
        Update: {
          token?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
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
      vitamins: {
        Row: {
          dose_price: number
          id: string
          name: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          dose_price: number
          id?: string
          name: string
          sort_order?: number
        }
        Update: {
          dose_price?: number
          id?: string
          name?: string
          sort_order?: number
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      _price_order: {
        Args: {
          p_items: Json
          p_order_id: string
          p_stamps: number
          p_uid: string
        }
        Returns: Json
      }
      confirm_order: {
        Args: { p_items: Json; p_payment_method: string; p_truck_id?: string }
        Returns: Json
      }
      get_admin_clients: {
        Args: Record<PropertyKey, never>
        Returns: {
          balance: number
          email: string
          full_name: string
          lifetime_total: number
          phone: string
          stamps: number
          user_id: string
        }[]
      }
      get_admin_recharges: {
        Args: { p_from: string }
        Returns: {
          amount: number
          created_at: string
          email: string
          full_name: string
          id: string
          status: string
          user_id: string
        }[]
      }
      get_balance: { Args: { p_user_id: string }; Returns: number }
      get_push_tokens_for_webhook: {
        Args: { p_secret: string; p_target_role: string; p_user_id?: string }
        Returns: {
          token: string
        }[]
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      mark_chat_read: { Args: { p_user_id: string }; Returns: undefined }
      mark_delivered: { Args: { p_order_id: string }; Returns: undefined }
      quote_order: { Args: { p_items: Json }; Returns: Json }
      review_recharge: {
        Args: { p_approve: boolean; p_recharge_id: string }
        Returns: undefined
      }
    }
    Enums: {
      app_role: "cliente" | "conductor" | "admin"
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
      app_role: ["cliente", "conductor", "admin"],
    },
  },
} as const
