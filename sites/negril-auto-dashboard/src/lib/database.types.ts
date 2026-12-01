// Generated from the live Negril Auto schema (public). Regenerate after any migration.
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  __InternalSupabase: { PostgrestVersion: "12" }
  public: {
    Tables: {
      audit_log: {
        Row: {
          action: string
          actor_id: string | null
          created_at: string
          id: number
          new_data: Json | null
          old_data: Json | null
          record_id: string | null
          table_name: string
        }
        Insert: {
          action: string
          actor_id?: string | null
          created_at?: string
          id?: never
          new_data?: Json | null
          old_data?: Json | null
          record_id?: string | null
          table_name: string
        }
        Update: {
          action?: string
          actor_id?: string | null
          created_at?: string
          id?: never
          new_data?: Json | null
          old_data?: Json | null
          record_id?: string | null
          table_name?: string
        }
        Relationships: [
        ]
      }
      cash_drawer_sessions: {
        Row: {
          closed_at: string | null
          closed_by: string | null
          counted_cash: number | null
          created_at: string
          difference: number | null
          expected_cash: number | null
          id: string
          notes: string | null
          opened_at: string
          opened_by: string
          opening_float: number
          updated_at: string
        }
        Insert: {
          closed_at?: string | null
          closed_by?: string | null
          counted_cash?: number | null
          created_at?: string
          difference?: never
          expected_cash?: number | null
          id?: string
          notes?: string | null
          opened_at?: string
          opened_by: string
          opening_float: number
          updated_at?: string
        }
        Update: {
          closed_at?: string | null
          closed_by?: string | null
          counted_cash?: number | null
          created_at?: string
          difference?: never
          expected_cash?: number | null
          id?: string
          notes?: string | null
          opened_at?: string
          opened_by?: string
          opening_float?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "cash_drawer_sessions_closed_by_fkey"
            columns: ["closed_by"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cash_drawer_sessions_opened_by_fkey"
            columns: ["opened_by"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
        ]
      }
      customers: {
        Row: {
          created_at: string
          email: string | null
          first_seen: string
          id: string
          is_sample: boolean
          last_seen: string
          name: string | null
          notes: string | null
          phone: string | null
          updated_at: string
        }
        Insert: {
          created_at?: string
          email?: string | null
          first_seen?: string
          id?: string
          is_sample?: boolean
          last_seen?: string
          name?: string | null
          notes?: string | null
          phone?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          email?: string | null
          first_seen?: string
          id?: string
          is_sample?: boolean
          last_seen?: string
          name?: string | null
          notes?: string | null
          phone?: string | null
          updated_at?: string
        }
        Relationships: [
        ]
      }
      expenses: {
        Row: {
          amount: number
          category: string
          created_at: string
          description: string | null
          id: string
          is_sample: boolean
          payment_method: Database["public"]["Enums"]["payment_method"] | null
          receipt_path: string | null
          spent_on: string
          staff_id: string | null
          supplier_id: string | null
          updated_at: string
        }
        Insert: {
          amount: number
          category: string
          created_at?: string
          description?: string | null
          id?: string
          is_sample?: boolean
          payment_method?: Database["public"]["Enums"]["payment_method"] | null
          receipt_path?: string | null
          spent_on?: string
          staff_id?: string | null
          supplier_id?: string | null
          updated_at?: string
        }
        Update: {
          amount?: number
          category?: string
          created_at?: string
          description?: string | null
          id?: string
          is_sample?: boolean
          payment_method?: Database["public"]["Enums"]["payment_method"] | null
          receipt_path?: string | null
          spent_on?: string
          staff_id?: string | null
          supplier_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "expenses_staff_id_fkey"
            columns: ["staff_id"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "expenses_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
        ]
      }
      part_costs: {
        Row: {
          cost_price: number | null
          part_id: string
          updated_at: string
        }
        Insert: {
          cost_price?: number | null
          part_id: string
          updated_at?: string
        }
        Update: {
          cost_price?: number | null
          part_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "part_costs_part_id_fkey"
            columns: ["part_id"]
            isOneToOne: true
            referencedRelation: "parts"
            referencedColumns: ["id"]
          },
        ]
      }
      parts: {
        Row: {
          active: boolean
          barcode: string | null
          bin_location: string | null
          created_at: string
          department: Database["public"]["Enums"]["part_department"]
          description: string | null
          fits: string[]
          id: string
          is_sample: boolean
          name: string
          photos: string[]
          price_on_website: boolean
          reorder_level: number
          sell_price: number | null
          show_on_website: boolean
          sku: string | null
          stock_qty: number
          updated_at: string
        }
        Insert: {
          active?: boolean
          barcode?: string | null
          bin_location?: string | null
          created_at?: string
          department: Database["public"]["Enums"]["part_department"]
          description?: string | null
          fits?: string[]
          id?: string
          is_sample?: boolean
          name: string
          photos?: string[]
          price_on_website?: boolean
          reorder_level?: number
          sell_price?: number | null
          show_on_website?: boolean
          sku?: string | null
          stock_qty?: number
          updated_at?: string
        }
        Update: {
          active?: boolean
          barcode?: string | null
          bin_location?: string | null
          created_at?: string
          department?: Database["public"]["Enums"]["part_department"]
          description?: string | null
          fits?: string[]
          id?: string
          is_sample?: boolean
          name?: string
          photos?: string[]
          price_on_website?: boolean
          reorder_level?: number
          sell_price?: number | null
          show_on_website?: boolean
          sku?: string | null
          stock_qty?: number
          updated_at?: string
        }
        Relationships: [
        ]
      }
      payments: {
        Row: {
          amount: number
          cash_drawer_session_id: string | null
          change_given: number
          created_at: string
          id: string
          method: Database["public"]["Enums"]["payment_method"]
          received_by: string | null
          reference: string | null
          sale_id: string
          tendered: number | null
        }
        Insert: {
          amount: number
          cash_drawer_session_id?: string | null
          change_given?: number
          created_at?: string
          id?: string
          method: Database["public"]["Enums"]["payment_method"]
          received_by?: string | null
          reference?: string | null
          sale_id: string
          tendered?: number | null
        }
        Update: {
          amount?: number
          cash_drawer_session_id?: string | null
          change_given?: number
          created_at?: string
          id?: string
          method?: Database["public"]["Enums"]["payment_method"]
          received_by?: string | null
          reference?: string | null
          sale_id?: string
          tendered?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "payments_cash_drawer_session_id_fkey"
            columns: ["cash_drawer_session_id"]
            isOneToOne: false
            referencedRelation: "cash_drawer_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payments_received_by_fkey"
            columns: ["received_by"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payments_sale_id_fkey"
            columns: ["sale_id"]
            isOneToOne: false
            referencedRelation: "sales"
            referencedColumns: ["id"]
          },
        ]
      }
      purchase_order_items: {
        Row: {
          created_at: string
          id: string
          part_id: string
          purchase_order_id: string
          qty_ordered: number
          qty_received: number
          unit_cost: number | null
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          part_id: string
          purchase_order_id: string
          qty_ordered: number
          qty_received?: number
          unit_cost?: number | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          part_id?: string
          purchase_order_id?: string
          qty_ordered?: number
          qty_received?: number
          unit_cost?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "purchase_order_items_part_id_fkey"
            columns: ["part_id"]
            isOneToOne: false
            referencedRelation: "parts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchase_order_items_purchase_order_id_fkey"
            columns: ["purchase_order_id"]
            isOneToOne: false
            referencedRelation: "purchase_orders"
            referencedColumns: ["id"]
          },
        ]
      }
      purchase_orders: {
        Row: {
          created_at: string
          created_by: string | null
          expected_at: string | null
          id: string
          notes: string | null
          ordered_at: string | null
          po_no: number
          status: Database["public"]["Enums"]["po_status"]
          supplier_id: string | null
          updated_at: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          expected_at?: string | null
          id?: string
          notes?: string | null
          ordered_at?: string | null
          po_no?: never
          status?: Database["public"]["Enums"]["po_status"]
          supplier_id?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          expected_at?: string | null
          id?: string
          notes?: string | null
          ordered_at?: string | null
          po_no?: never
          status?: Database["public"]["Enums"]["po_status"]
          supplier_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "purchase_orders_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchase_orders_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
        ]
      }
      quotes: {
        Row: {
          assigned_to: string | null
          closed_at: string | null
          created_at: string
          customer_id: string | null
          customer_name: string
          email: string | null
          id: string
          is_sample: boolean
          lost_reason: string | null
          make_model: string
          notes: string | null
          part_requested: string
          phone: string
          photo_path: string | null
          preferred_contact: Database["public"]["Enums"]["contact_method"]
          quoted_amount: number | null
          quoted_at: string | null
          source: Database["public"]["Enums"]["quote_source"]
          status: Database["public"]["Enums"]["quote_status"]
          status_changed_at: string
          updated_at: string
          year: number | null
        }
        Insert: {
          assigned_to?: string | null
          closed_at?: string | null
          created_at?: string
          customer_id?: string | null
          customer_name: string
          email?: string | null
          id?: string
          is_sample?: boolean
          lost_reason?: string | null
          make_model: string
          notes?: string | null
          part_requested: string
          phone: string
          photo_path?: string | null
          preferred_contact?: Database["public"]["Enums"]["contact_method"]
          quoted_amount?: number | null
          quoted_at?: string | null
          source?: Database["public"]["Enums"]["quote_source"]
          status?: Database["public"]["Enums"]["quote_status"]
          status_changed_at?: string
          updated_at?: string
          year?: number | null
        }
        Update: {
          assigned_to?: string | null
          closed_at?: string | null
          created_at?: string
          customer_id?: string | null
          customer_name?: string
          email?: string | null
          id?: string
          is_sample?: boolean
          lost_reason?: string | null
          make_model?: string
          notes?: string | null
          part_requested?: string
          phone?: string
          photo_path?: string | null
          preferred_contact?: Database["public"]["Enums"]["contact_method"]
          quoted_amount?: number | null
          quoted_at?: string | null
          source?: Database["public"]["Enums"]["quote_source"]
          status?: Database["public"]["Enums"]["quote_status"]
          status_changed_at?: string
          updated_at?: string
          year?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "quotes_assigned_to_fkey"
            columns: ["assigned_to"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quotes_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
        ]
      }
      refund_items: {
        Row: {
          amount: number
          id: string
          qty: number
          refund_id: string
          sale_item_id: string
        }
        Insert: {
          amount: number
          id?: string
          qty: number
          refund_id: string
          sale_item_id: string
        }
        Update: {
          amount?: number
          id?: string
          qty?: number
          refund_id?: string
          sale_item_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "refund_items_refund_id_fkey"
            columns: ["refund_id"]
            isOneToOne: false
            referencedRelation: "refunds"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "refund_items_sale_item_id_fkey"
            columns: ["sale_item_id"]
            isOneToOne: false
            referencedRelation: "sale_items"
            referencedColumns: ["id"]
          },
        ]
      }
      refunds: {
        Row: {
          amount: number
          cash_drawer_session_id: string | null
          client_id: string
          created_at: string
          id: string
          method: Database["public"]["Enums"]["payment_method"]
          reason: string
          restocked: boolean
          sale_id: string
          staff_id: string
        }
        Insert: {
          amount: number
          cash_drawer_session_id?: string | null
          client_id: string
          created_at?: string
          id?: string
          method: Database["public"]["Enums"]["payment_method"]
          reason: string
          restocked?: boolean
          sale_id: string
          staff_id: string
        }
        Update: {
          amount?: number
          cash_drawer_session_id?: string | null
          client_id?: string
          created_at?: string
          id?: string
          method?: Database["public"]["Enums"]["payment_method"]
          reason?: string
          restocked?: boolean
          sale_id?: string
          staff_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "refunds_cash_drawer_session_id_fkey"
            columns: ["cash_drawer_session_id"]
            isOneToOne: false
            referencedRelation: "cash_drawer_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "refunds_sale_id_fkey"
            columns: ["sale_id"]
            isOneToOne: false
            referencedRelation: "sales"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "refunds_staff_id_fkey"
            columns: ["staff_id"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
        ]
      }
      reservation_items: {
        Row: {
          created_at: string
          id: string
          part_id: string
          qty: number
          reservation_id: string
          unit_price: number
        }
        Insert: {
          created_at?: string
          id?: string
          part_id: string
          qty: number
          reservation_id: string
          unit_price: number
        }
        Update: {
          created_at?: string
          id?: string
          part_id?: string
          qty?: number
          reservation_id?: string
          unit_price?: number
        }
        Relationships: [
          {
            foreignKeyName: "reservation_items_part_id_fkey"
            columns: ["part_id"]
            isOneToOne: false
            referencedRelation: "parts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reservation_items_reservation_id_fkey"
            columns: ["reservation_id"]
            isOneToOne: false
            referencedRelation: "reservations"
            referencedColumns: ["id"]
          },
        ]
      }
      reservations: {
        Row: {
          created_at: string
          customer_id: string | null
          customer_name: string
          id: string
          is_sample: boolean
          note: string | null
          phone: string
          reservation_no: number
          status: Database["public"]["Enums"]["reservation_status"]
          updated_at: string
        }
        Insert: {
          created_at?: string
          customer_id?: string | null
          customer_name: string
          id?: string
          is_sample?: boolean
          note?: string | null
          phone: string
          reservation_no?: never
          status?: Database["public"]["Enums"]["reservation_status"]
          updated_at?: string
        }
        Update: {
          created_at?: string
          customer_id?: string | null
          customer_name?: string
          id?: string
          is_sample?: boolean
          note?: string | null
          phone?: string
          reservation_no?: never
          status?: Database["public"]["Enums"]["reservation_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "reservations_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
        ]
      }
      sale_item_costs: {
        Row: {
          sale_item_id: string
          unit_cost: number | null
        }
        Insert: {
          sale_item_id: string
          unit_cost?: number | null
        }
        Update: {
          sale_item_id?: string
          unit_cost?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "sale_item_costs_sale_item_id_fkey"
            columns: ["sale_item_id"]
            isOneToOne: true
            referencedRelation: "sale_items"
            referencedColumns: ["id"]
          },
        ]
      }
      sale_items: {
        Row: {
          created_at: string
          description: string
          id: string
          line_discount: number
          line_total: number
          part_id: string | null
          qty: number
          refunded_qty: number
          sale_id: string
          sku: string | null
          unit_price: number
        }
        Insert: {
          created_at?: string
          description: string
          id?: string
          line_discount?: number
          line_total: number
          part_id?: string | null
          qty: number
          refunded_qty?: number
          sale_id: string
          sku?: string | null
          unit_price: number
        }
        Update: {
          created_at?: string
          description?: string
          id?: string
          line_discount?: number
          line_total?: number
          part_id?: string | null
          qty?: number
          refunded_qty?: number
          sale_id?: string
          sku?: string | null
          unit_price?: number
        }
        Relationships: [
          {
            foreignKeyName: "sale_items_part_id_fkey"
            columns: ["part_id"]
            isOneToOne: false
            referencedRelation: "parts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sale_items_sale_id_fkey"
            columns: ["sale_id"]
            isOneToOne: false
            referencedRelation: "sales"
            referencedColumns: ["id"]
          },
        ]
      }
      sales: {
        Row: {
          channel: Database["public"]["Enums"]["sale_channel"]
          client_id: string
          created_at: string
          customer_id: string | null
          discount: number
          gct: number
          gct_rate: number | null
          id: string
          is_sample: boolean
          note: string | null
          payment_method: Database["public"]["Enums"]["payment_method"]
          quote_id: string | null
          receipt_no: number
          reservation_id: string | null
          sold_at: string
          staff_id: string
          status: Database["public"]["Enums"]["sale_status"]
          subtotal: number
          total: number
          updated_at: string
          void_reason: string | null
          voided_at: string | null
          voided_by: string | null
        }
        Insert: {
          channel?: Database["public"]["Enums"]["sale_channel"]
          client_id: string
          created_at?: string
          customer_id?: string | null
          discount?: number
          gct?: number
          gct_rate?: number | null
          id?: string
          is_sample?: boolean
          note?: string | null
          payment_method: Database["public"]["Enums"]["payment_method"]
          quote_id?: string | null
          receipt_no: number
          reservation_id?: string | null
          sold_at?: string
          staff_id: string
          status?: Database["public"]["Enums"]["sale_status"]
          subtotal: number
          total: number
          updated_at?: string
          void_reason?: string | null
          voided_at?: string | null
          voided_by?: string | null
        }
        Update: {
          channel?: Database["public"]["Enums"]["sale_channel"]
          client_id?: string
          created_at?: string
          customer_id?: string | null
          discount?: number
          gct?: number
          gct_rate?: number | null
          id?: string
          is_sample?: boolean
          note?: string | null
          payment_method?: Database["public"]["Enums"]["payment_method"]
          quote_id?: string | null
          receipt_no?: number
          reservation_id?: string | null
          sold_at?: string
          staff_id?: string
          status?: Database["public"]["Enums"]["sale_status"]
          subtotal?: number
          total?: number
          updated_at?: string
          void_reason?: string | null
          voided_at?: string | null
          voided_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "sales_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sales_quote_id_fkey"
            columns: ["quote_id"]
            isOneToOne: false
            referencedRelation: "quotes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sales_reservation_id_fkey"
            columns: ["reservation_id"]
            isOneToOne: false
            referencedRelation: "reservations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sales_staff_id_fkey"
            columns: ["staff_id"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sales_voided_by_fkey"
            columns: ["voided_by"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
        ]
      }
      settings: {
        Row: {
          address_line: string | null
          business_name: string
          cashier_max_discount_pct: number | null
          country: string | null
          currency: string
          email: string | null
          gct_rate: number | null
          gct_registered: boolean | null
          hours: Json
          id: number
          legal_name: string | null
          online_reserve_enabled: boolean
          parish: string | null
          phone: string | null
          prices_include_gct: boolean | null
          receipt_footer: string | null
          sample_data_enabled: boolean
          timezone: string
          town: string | null
          updated_at: string
          whatsapp: string | null
        }
        Insert: {
          address_line?: string | null
          business_name: string
          cashier_max_discount_pct?: number | null
          country?: string | null
          currency?: string
          email?: string | null
          gct_rate?: number | null
          gct_registered?: boolean | null
          hours?: Json
          id?: number
          legal_name?: string | null
          online_reserve_enabled?: boolean
          parish?: string | null
          phone?: string | null
          prices_include_gct?: boolean | null
          receipt_footer?: string | null
          sample_data_enabled?: boolean
          timezone?: string
          town?: string | null
          updated_at?: string
          whatsapp?: string | null
        }
        Update: {
          address_line?: string | null
          business_name?: string
          cashier_max_discount_pct?: number | null
          country?: string | null
          currency?: string
          email?: string | null
          gct_rate?: number | null
          gct_registered?: boolean | null
          hours?: Json
          id?: number
          legal_name?: string | null
          online_reserve_enabled?: boolean
          parish?: string | null
          phone?: string | null
          prices_include_gct?: boolean | null
          receipt_footer?: string | null
          sample_data_enabled?: boolean
          timezone?: string
          town?: string | null
          updated_at?: string
          whatsapp?: string | null
        }
        Relationships: [
        ]
      }
      site_events: {
        Row: {
          created_at: string
          department: Database["public"]["Enums"]["part_department"] | null
          event_type: Database["public"]["Enums"]["site_event_type"]
          id: number
          part_id: string | null
          path: string | null
          search_term: string | null
          session_id: string | null
        }
        Insert: {
          created_at?: string
          department?: Database["public"]["Enums"]["part_department"] | null
          event_type: Database["public"]["Enums"]["site_event_type"]
          id?: never
          part_id?: string | null
          path?: string | null
          search_term?: string | null
          session_id?: string | null
        }
        Update: {
          created_at?: string
          department?: Database["public"]["Enums"]["part_department"] | null
          event_type?: Database["public"]["Enums"]["site_event_type"]
          id?: never
          part_id?: string | null
          path?: string | null
          search_term?: string | null
          session_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "site_events_part_id_fkey"
            columns: ["part_id"]
            isOneToOne: false
            referencedRelation: "parts"
            referencedColumns: ["id"]
          },
        ]
      }
      staff: {
        Row: {
          active: boolean
          created_at: string
          email: string | null
          id: string
          name: string
          role: Database["public"]["Enums"]["staff_role"]
          updated_at: string
        }
        Insert: {
          active?: boolean
          created_at?: string
          email?: string | null
          id: string
          name: string
          role?: Database["public"]["Enums"]["staff_role"]
          updated_at?: string
        }
        Update: {
          active?: boolean
          created_at?: string
          email?: string | null
          id?: string
          name?: string
          role?: Database["public"]["Enums"]["staff_role"]
          updated_at?: string
        }
        Relationships: [
        ]
      }
      stock_movements: {
        Row: {
          created_at: string
          id: number
          note: string | null
          part_id: string
          purchase_order_item_id: string | null
          qty_after: number | null
          qty_change: number
          reason: Database["public"]["Enums"]["stock_reason"]
          refund_id: string | null
          sale_id: string | null
          sale_item_id: string | null
          staff_id: string | null
          unit_cost: number | null
        }
        Insert: {
          created_at?: string
          id?: never
          note?: string | null
          part_id: string
          purchase_order_item_id?: string | null
          qty_after?: number | null
          qty_change: number
          reason: Database["public"]["Enums"]["stock_reason"]
          refund_id?: string | null
          sale_id?: string | null
          sale_item_id?: string | null
          staff_id?: string | null
          unit_cost?: number | null
        }
        Update: {
          created_at?: string
          id?: never
          note?: string | null
          part_id?: string
          purchase_order_item_id?: string | null
          qty_after?: number | null
          qty_change?: number
          reason?: Database["public"]["Enums"]["stock_reason"]
          refund_id?: string | null
          sale_id?: string | null
          sale_item_id?: string | null
          staff_id?: string | null
          unit_cost?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "stock_movements_part_id_fkey"
            columns: ["part_id"]
            isOneToOne: false
            referencedRelation: "parts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_movements_purchase_order_item_id_fkey"
            columns: ["purchase_order_item_id"]
            isOneToOne: false
            referencedRelation: "purchase_order_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_movements_refund_id_fkey"
            columns: ["refund_id"]
            isOneToOne: false
            referencedRelation: "refunds"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_movements_sale_id_fkey"
            columns: ["sale_id"]
            isOneToOne: false
            referencedRelation: "sales"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_movements_sale_item_id_fkey"
            columns: ["sale_item_id"]
            isOneToOne: false
            referencedRelation: "sale_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_movements_staff_id_fkey"
            columns: ["staff_id"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
        ]
      }
      suppliers: {
        Row: {
          contact_name: string | null
          created_at: string
          email: string | null
          id: string
          is_sample: boolean
          name: string
          notes: string | null
          phone: string | null
          updated_at: string
        }
        Insert: {
          contact_name?: string | null
          created_at?: string
          email?: string | null
          id?: string
          is_sample?: boolean
          name: string
          notes?: string | null
          phone?: string | null
          updated_at?: string
        }
        Update: {
          contact_name?: string | null
          created_at?: string
          email?: string | null
          id?: string
          is_sample?: boolean
          name?: string
          notes?: string | null
          phone?: string | null
          updated_at?: string
        }
        Relationships: [
        ]
      }
      vehicles: {
        Row: {
          created_at: string
          customer_id: string
          engine: string | null
          id: string
          make: string
          model: string | null
          notes: string | null
          plate: string | null
          updated_at: string
          year: number | null
        }
        Insert: {
          created_at?: string
          customer_id: string
          engine?: string | null
          id?: string
          make: string
          model?: string | null
          notes?: string | null
          plate?: string | null
          updated_at?: string
          year?: number | null
        }
        Update: {
          created_at?: string
          customer_id?: string
          engine?: string | null
          id?: string
          make?: string
          model?: string | null
          notes?: string | null
          plate?: string | null
          updated_at?: string
          year?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "vehicles_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: { [_ in never]: never }
    Functions: {
      add_staff: {
        Args: {
          p_email: string
          p_name: string
          p_role: string
        }
        Returns: Json | null
      }
      adjust_stock: {
        Args: {
          p_part_id: string
          p_new_qty?: number
          p_delta?: number
          p_reason?: string
          p_note?: string
        }
        Returns: Json | null
      }
      close_cash_drawer: {
        Args: {
          p_counted_cash: number
          p_notes?: string
        }
        Returns: Json | null
      }
      complete_sale: {
        Args: {
          p_client_id: string
          p_items: Json
          p_payments?: Json
          p_customer_id?: string
          p_channel?: string
          p_discount?: number
          p_note?: string
          p_quote_id?: string
          p_reservation_id?: string
          p_sold_at?: string
        }
        Returns: Json | null
      }
      current_staff_role: {
        Args: never
        Returns: Database["public"]["Enums"]["staff_role"] | null
      }
      log_site_event: {
        Args: {
          p_event_type: string
          p_session_id?: string
          p_part_id?: string
          p_department?: string
          p_search_term?: string
          p_path?: string
        }
        Returns: undefined
      }
      my_staff_profile: {
        Args: never
        Returns: Json | null
      }
      normalise_phone: {
        Args: {
          p_phone: string
        }
        Returns: string | null
      }
      open_cash_drawer: {
        Args: {
          p_opening_float: number
        }
        Returns: Json | null
      }
      public_part_departments: {
        Args: never
        Returns: {
          department: string
          part_count: number
        }[]
      }
      public_parts: {
        Args: {
          p_department?: string
          p_search?: string
          p_part_id?: string
          p_limit?: number
          p_offset?: number
        }
        Returns: {
          id: string
          sku: string | null
          name: string
          department: string
          description: string | null
          fits: string[]
          sell_price: number | null
          photos: string[]
          in_stock: boolean
          can_reserve: boolean
          created_at: string
          updated_at: string
        }[]
      }
      public_settings: {
        Args: never
        Returns: Json | null
      }
      receive_stock: {
        Args: {
          p_part_id: string
          p_qty: number
          p_unit_cost?: number
          p_purchase_order_item_id?: string
          p_note?: string
          p_update_cost?: boolean
        }
        Returns: Json | null
      }
      refund_sale: {
        Args: {
          p_client_id: string
          p_sale_id: string
          p_reason: string
          p_lines?: Json
          p_method?: string
          p_restock?: boolean
        }
        Returns: Json | null
      }
      set_my_pin: {
        Args: {
          p_pin: string
        }
        Returns: Json | null
      }
      submit_quote: {
        Args: {
          p_name: string
          p_phone: string
          p_make_model: string
          p_part_requested: string
          p_year?: number
          p_email?: string
          p_preferred_contact?: string
          p_photo_path?: string
          p_website?: string
        }
        Returns: Json | null
      }
      submit_reservation: {
        Args: {
          p_name: string
          p_phone: string
          p_items: Json
          p_note?: string
          p_website?: string
        }
        Returns: Json | null
      }
      update_my_name: {
        Args: {
          p_name: string
        }
        Returns: Json | null
      }
      verify_my_pin: {
        Args: {
          p_pin: string
        }
        Returns: Json | null
      }
      void_sale: {
        Args: {
          p_sale_id: string
          p_reason: string
        }
        Returns: Json | null
      }
    }
    Enums: {
      contact_method: "call" | "whatsapp" | "email"
      part_department: "Accessories" | "Engine" | "Lighting" | "Steering & Suspension" | "Drivetrain" | "Brakes" | "Electrical" | "Oils & Fluids" | "Cooling & Exhaust" | "Body & Exterior"
      payment_method: "cash" | "card_terminal" | "bank_transfer" | "lynk" | "mixed"
      po_status: "draft" | "ordered" | "partially_received" | "received" | "cancelled"
      quote_source: "website" | "phone" | "walk_in" | "whatsapp" | "email"
      quote_status: "new" | "pricing" | "quoted" | "won" | "lost"
      reservation_status: "reserved" | "collected" | "cancelled" | "expired"
      sale_channel: "counter" | "website_reserve" | "phone" | "whatsapp"
      sale_status: "paid" | "partially_refunded" | "refunded" | "void"
      site_event_type: "page_view" | "search" | "part_opened" | "department_filter" | "gallery_opened" | "call_tapped" | "directions_tapped" | "whatsapp_tapped" | "email_tapped" | "quote_opened" | "quote_abandoned" | "quote_sent" | "reserve_started" | "reserve_sent"
      staff_role: "owner" | "manager" | "cashier" | "parts_clerk"
      stock_reason: "opening_stock" | "sale" | "sale_void" | "refund_restock" | "purchase_received" | "adjustment" | "stock_take" | "damaged" | "returned_to_supplier"
    }
    CompositeTypes: { [_ in never]: never }
  }
}

type PublicSchema = Database["public"]
export type Tables<T extends keyof PublicSchema["Tables"]> = PublicSchema["Tables"][T]["Row"]
export type TablesInsert<T extends keyof PublicSchema["Tables"]> = PublicSchema["Tables"][T]["Insert"]
export type TablesUpdate<T extends keyof PublicSchema["Tables"]> = PublicSchema["Tables"][T]["Update"]
export type Enums<T extends keyof PublicSchema["Enums"]> = PublicSchema["Enums"][T]

export const Constants = {
  public: {
    Enums: {
      contact_method: ["call", "whatsapp", "email"],
      part_department: ["Accessories", "Engine", "Lighting", "Steering & Suspension", "Drivetrain", "Brakes", "Electrical", "Oils & Fluids", "Cooling & Exhaust", "Body & Exterior"],
      payment_method: ["cash", "card_terminal", "bank_transfer", "lynk", "mixed"],
      po_status: ["draft", "ordered", "partially_received", "received", "cancelled"],
      quote_source: ["website", "phone", "walk_in", "whatsapp", "email"],
      quote_status: ["new", "pricing", "quoted", "won", "lost"],
      reservation_status: ["reserved", "collected", "cancelled", "expired"],
      sale_channel: ["counter", "website_reserve", "phone", "whatsapp"],
      sale_status: ["paid", "partially_refunded", "refunded", "void"],
      site_event_type: ["page_view", "search", "part_opened", "department_filter", "gallery_opened", "call_tapped", "directions_tapped", "whatsapp_tapped", "email_tapped", "quote_opened", "quote_abandoned", "quote_sent", "reserve_started", "reserve_sent"],
      staff_role: ["owner", "manager", "cashier", "parts_clerk"],
      stock_reason: ["opening_stock", "sale", "sale_void", "refund_restock", "purchase_received", "adjustment", "stock_take", "damaged", "returned_to_supplier"],
    },
  },
} as const
