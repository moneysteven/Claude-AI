
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "graphql_public": {
          Tables: {
            [_ in never]: never
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "graphql":
{ Args: { "extensions"?: Json,"operationName"?: string,"query"?: string,"variables"?: Json }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        },"public": {
          Tables: {
            "audit_log": {
                  Row: {
                    "action": string,"actor": string | null,"actor_role": string | null,"at": string,"changed_fields": (string)[] | null,"id": number,"new_data": Json | null,"old_data": Json | null,"row_id": string | null,"table_name": string
                  }
                  ComputedFields: never
                  Insert: {
                    "action": string,"actor"?: string | null,"actor_role"?: string | null,"at"?: string,"changed_fields"?: (string)[] | null,"id"?: never,"new_data"?: Json | null,"old_data"?: Json | null,"row_id"?: string | null,"table_name": string
                  }
                  Update: {
                    "action"?: string,"actor"?: string | null,"actor_role"?: string | null,"at"?: string,"changed_fields"?: (string)[] | null,"id"?: never,"new_data"?: Json | null,"old_data"?: Json | null,"row_id"?: string | null,"table_name"?: string
                  }
                  Relationships: [
                    
                  ]
                },"branch_counters": {
                  Row: {
                    "branch_id": string,"kind": string,"last_value": number
                  }
                  ComputedFields: never
                  Insert: {
                    "branch_id": string,"kind": string,"last_value"?: number
                  }
                  Update: {
                    "branch_id"?: string,"kind"?: string,"last_value"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "branch_counters_branch_id_fkey"
      columns: ["branch_id"]
isOneToOne: false
      referencedRelation: "branches"
      referencedColumns: ["id"]
    }
                  ]
                },"branches": {
                  Row: {
                    "active": boolean,"address": string,"created_at": string,"email": string | null,"fax": string | null,"hours": Json | null,"id": string,"lat": number | null,"lng": number | null,"location_approximate": boolean,"name": string,"parish": string | null,"phones": (string)[],"slug": string,"sort_order": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"address": string,"created_at"?: string,"email"?: string | null,"fax"?: string | null,"hours"?: Json | null,"id"?: string,"lat"?: number | null,"lng"?: number | null,"location_approximate"?: boolean,"name": string,"parish"?: string | null,"phones"?: (string)[],"slug": string,"sort_order"?: number,"updated_at"?: string
                  }
                  Update: {
                    "active"?: boolean,"address"?: string,"created_at"?: string,"email"?: string | null,"fax"?: string | null,"hours"?: Json | null,"id"?: string,"lat"?: number | null,"lng"?: number | null,"location_approximate"?: boolean,"name"?: string,"parish"?: string | null,"phones"?: (string)[],"slug"?: string,"sort_order"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"cash_drawer_sessions": {
                  Row: {
                    "branch_id": string,"closed_at": string | null,"closed_by": string | null,"counted_cash": number | null,"created_at": string,"expected_cash": number | null,"id": string,"is_sample": boolean,"notes": string | null,"opened_at": string,"opened_by": string | null,"opening_float": number,"updated_at": string,"variance": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "branch_id": string,"closed_at"?: string | null,"closed_by"?: string | null,"counted_cash"?: number | null,"created_at"?: string,"expected_cash"?: number | null,"id"?: string,"is_sample"?: boolean,"notes"?: string | null,"opened_at"?: string,"opened_by"?: string | null,"opening_float"?: number,"updated_at"?: string,"variance"?: never
                  }
                  Update: {
                    "branch_id"?: string,"closed_at"?: string | null,"closed_by"?: string | null,"counted_cash"?: number | null,"created_at"?: string,"expected_cash"?: number | null,"id"?: string,"is_sample"?: boolean,"notes"?: string | null,"opened_at"?: string,"opened_by"?: string | null,"opening_float"?: number,"updated_at"?: string,"variance"?: never
                  }
                  Relationships: [
                    {
      foreignKeyName: "cash_drawer_sessions_branch_id_fkey"
      columns: ["branch_id"]
isOneToOne: false
      referencedRelation: "branches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "cash_drawer_sessions_closed_by_fkey"
      columns: ["closed_by"]
isOneToOne: false
      referencedRelation: "staff"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "cash_drawer_sessions_opened_by_fkey"
      columns: ["opened_by"]
isOneToOne: false
      referencedRelation: "staff"
      referencedColumns: ["id"]
    }
                  ]
                },"customers": {
                  Row: {
                    "branch_id": string | null,"created_at": string,"email": string | null,"id": string,"is_sample": boolean,"name": string,"notes": string | null,"parish": string | null,"phone": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "branch_id"?: string | null,"created_at"?: string,"email"?: string | null,"id"?: string,"is_sample"?: boolean,"name": string,"notes"?: string | null,"parish"?: string | null,"phone": string,"updated_at"?: string
                  }
                  Update: {
                    "branch_id"?: string | null,"created_at"?: string,"email"?: string | null,"id"?: string,"is_sample"?: boolean,"name"?: string,"notes"?: string | null,"parish"?: string | null,"phone"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "customers_branch_id_fkey"
      columns: ["branch_id"]
isOneToOne: false
      referencedRelation: "branches"
      referencedColumns: ["id"]
    }
                  ]
                },"expenses": {
                  Row: {
                    "amount": number,"branch_id": string,"category": string,"created_at": string,"created_by": string | null,"description": string | null,"id": string,"is_sample": boolean,"method": Database["public"]['Enums']["payment_method"] | null,"receipt_path": string | null,"spent_on": string,"supplier_id": string | null,"updated_at": string,"void_reason": string | null,"voided_at": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "amount": number,"branch_id": string,"category": string,"created_at"?: string,"created_by"?: string | null,"description"?: string | null,"id"?: string,"is_sample"?: boolean,"method"?: Database["public"]['Enums']["payment_method"] | null,"receipt_path"?: string | null,"spent_on"?: string,"supplier_id"?: string | null,"updated_at"?: string,"void_reason"?: string | null,"voided_at"?: string | null
                  }
                  Update: {
                    "amount"?: number,"branch_id"?: string,"category"?: string,"created_at"?: string,"created_by"?: string | null,"description"?: string | null,"id"?: string,"is_sample"?: boolean,"method"?: Database["public"]['Enums']["payment_method"] | null,"receipt_path"?: string | null,"spent_on"?: string,"supplier_id"?: string | null,"updated_at"?: string,"void_reason"?: string | null,"voided_at"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "expenses_branch_id_fkey"
      columns: ["branch_id"]
isOneToOne: false
      referencedRelation: "branches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "expenses_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "staff"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "expenses_supplier_id_fkey"
      columns: ["supplier_id"]
isOneToOne: false
      referencedRelation: "suppliers"
      referencedColumns: ["id"]
    }
                  ]
                },"invoices": {
                  Row: {
                    "amount_paid": number,"branch_id": string,"created_at": string,"customer_id": string | null,"discount": number,"due_date": string | null,"gct_amount": number | null,"gct_rate": number | null,"id": string,"is_sample": boolean,"issued_at": string | null,"job_id": string | null,"number": string,"quote_id": string | null,"status": Database["public"]['Enums']["invoice_status"],"subtotal": number | null,"total": number | null,"updated_at": string,"void_reason": string | null,"voided_at": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "amount_paid"?: number,"branch_id": string,"created_at"?: string,"customer_id"?: string | null,"discount"?: number,"due_date"?: string | null,"gct_amount"?: number | null,"gct_rate"?: number | null,"id"?: string,"is_sample"?: boolean,"issued_at"?: string | null,"job_id"?: string | null,"number"?: string,"quote_id"?: string | null,"status"?: Database["public"]['Enums']["invoice_status"],"subtotal"?: number | null,"total"?: number | null,"updated_at"?: string,"void_reason"?: string | null,"voided_at"?: string | null
                  }
                  Update: {
                    "amount_paid"?: number,"branch_id"?: string,"created_at"?: string,"customer_id"?: string | null,"discount"?: number,"due_date"?: string | null,"gct_amount"?: number | null,"gct_rate"?: number | null,"id"?: string,"is_sample"?: boolean,"issued_at"?: string | null,"job_id"?: string | null,"number"?: string,"quote_id"?: string | null,"status"?: Database["public"]['Enums']["invoice_status"],"subtotal"?: number | null,"total"?: number | null,"updated_at"?: string,"void_reason"?: string | null,"voided_at"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "invoices_branch_id_fkey"
      columns: ["branch_id"]
isOneToOne: false
      referencedRelation: "branches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "invoices_customer_id_fkey"
      columns: ["customer_id"]
isOneToOne: false
      referencedRelation: "customers"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "invoices_job_id_fkey"
      columns: ["job_id"]
isOneToOne: false
      referencedRelation: "jobs"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "invoices_quote_id_fkey"
      columns: ["quote_id"]
isOneToOne: false
      referencedRelation: "quotes"
      referencedColumns: ["id"]
    }
                  ]
                },"job_tasks": {
                  Row: {
                    "assigned_to": string | null,"created_at": string,"done_at": string | null,"done_by": string | null,"due_date": string | null,"id": string,"job_id": string,"position": number,"title": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "assigned_to"?: string | null,"created_at"?: string,"done_at"?: string | null,"done_by"?: string | null,"due_date"?: string | null,"id"?: string,"job_id": string,"position"?: number,"title": string,"updated_at"?: string
                  }
                  Update: {
                    "assigned_to"?: string | null,"created_at"?: string,"done_at"?: string | null,"done_by"?: string | null,"due_date"?: string | null,"id"?: string,"job_id"?: string,"position"?: number,"title"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "job_tasks_assigned_to_fkey"
      columns: ["assigned_to"]
isOneToOne: false
      referencedRelation: "staff"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "job_tasks_done_by_fkey"
      columns: ["done_by"]
isOneToOne: false
      referencedRelation: "staff"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "job_tasks_job_id_fkey"
      columns: ["job_id"]
isOneToOne: false
      referencedRelation: "jobs"
      referencedColumns: ["id"]
    }
                  ]
                },"jobs": {
                  Row: {
                    "assigned_installer": string | null,"branch_id": string,"closed_at": string | null,"contract_total": number | null,"created_at": string,"created_by": string | null,"customer_id": string | null,"deposit_due": number | null,"deposit_paid_at": string | null,"id": string,"install_date": string | null,"installed_at": string | null,"is_sample": boolean,"notes": string | null,"number": string,"production_due": string | null,"property_id": string | null,"quote_id": string | null,"ready_at": string | null,"signature_path": string | null,"signed_at": string | null,"signed_by_name": string | null,"stage": Database["public"]['Enums']["job_stage"],"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "assigned_installer"?: string | null,"branch_id": string,"closed_at"?: string | null,"contract_total"?: number | null,"created_at"?: string,"created_by"?: string | null,"customer_id"?: string | null,"deposit_due"?: number | null,"deposit_paid_at"?: string | null,"id"?: string,"install_date"?: string | null,"installed_at"?: string | null,"is_sample"?: boolean,"notes"?: string | null,"number"?: string,"production_due"?: string | null,"property_id"?: string | null,"quote_id"?: string | null,"ready_at"?: string | null,"signature_path"?: string | null,"signed_at"?: string | null,"signed_by_name"?: string | null,"stage"?: Database["public"]['Enums']["job_stage"],"updated_at"?: string
                  }
                  Update: {
                    "assigned_installer"?: string | null,"branch_id"?: string,"closed_at"?: string | null,"contract_total"?: number | null,"created_at"?: string,"created_by"?: string | null,"customer_id"?: string | null,"deposit_due"?: number | null,"deposit_paid_at"?: string | null,"id"?: string,"install_date"?: string | null,"installed_at"?: string | null,"is_sample"?: boolean,"notes"?: string | null,"number"?: string,"production_due"?: string | null,"property_id"?: string | null,"quote_id"?: string | null,"ready_at"?: string | null,"signature_path"?: string | null,"signed_at"?: string | null,"signed_by_name"?: string | null,"stage"?: Database["public"]['Enums']["job_stage"],"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "jobs_assigned_installer_fkey"
      columns: ["assigned_installer"]
isOneToOne: false
      referencedRelation: "staff"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "jobs_branch_id_fkey"
      columns: ["branch_id"]
isOneToOne: false
      referencedRelation: "branches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "jobs_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "staff"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "jobs_customer_id_fkey"
      columns: ["customer_id"]
isOneToOne: false
      referencedRelation: "customers"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "jobs_property_id_fkey"
      columns: ["property_id"]
isOneToOne: false
      referencedRelation: "properties"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "jobs_quote_id_fkey"
      columns: ["quote_id"]
isOneToOne: true
      referencedRelation: "quotes"
      referencedColumns: ["id"]
    }
                  ]
                },"payments": {
                  Row: {
                    "amount": number,"branch_id": string,"change_given": number | null,"client_id": string | null,"created_at": string,"customer_id": string | null,"id": string,"invoice_id": string | null,"is_refund": boolean,"is_sample": boolean,"job_id": string | null,"kind": Database["public"]['Enums']["payment_kind"],"method": Database["public"]['Enums']["payment_method"],"notes": string | null,"quote_id": string | null,"received_at": string,"received_by": string | null,"reference": string | null,"refund_of": string | null,"sale_id": string | null,"tendered": number | null,"void_reason": string | null,"voided_at": string | null,"voided_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "amount": number,"branch_id": string,"change_given"?: number | null,"client_id"?: string | null,"created_at"?: string,"customer_id"?: string | null,"id"?: string,"invoice_id"?: string | null,"is_refund"?: boolean,"is_sample"?: boolean,"job_id"?: string | null,"kind": Database["public"]['Enums']["payment_kind"],"method": Database["public"]['Enums']["payment_method"],"notes"?: string | null,"quote_id"?: string | null,"received_at"?: string,"received_by"?: string | null,"reference"?: string | null,"refund_of"?: string | null,"sale_id"?: string | null,"tendered"?: number | null,"void_reason"?: string | null,"voided_at"?: string | null,"voided_by"?: string | null
                  }
                  Update: {
                    "amount"?: number,"branch_id"?: string,"change_given"?: number | null,"client_id"?: string | null,"created_at"?: string,"customer_id"?: string | null,"id"?: string,"invoice_id"?: string | null,"is_refund"?: boolean,"is_sample"?: boolean,"job_id"?: string | null,"kind"?: Database["public"]['Enums']["payment_kind"],"method"?: Database["public"]['Enums']["payment_method"],"notes"?: string | null,"quote_id"?: string | null,"received_at"?: string,"received_by"?: string | null,"reference"?: string | null,"refund_of"?: string | null,"sale_id"?: string | null,"tendered"?: number | null,"void_reason"?: string | null,"voided_at"?: string | null,"voided_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "payments_branch_id_fkey"
      columns: ["branch_id"]
isOneToOne: false
      referencedRelation: "branches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "payments_customer_id_fkey"
      columns: ["customer_id"]
isOneToOne: false
      referencedRelation: "customers"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "payments_invoice_id_fkey"
      columns: ["invoice_id"]
isOneToOne: false
      referencedRelation: "invoices"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "payments_job_id_fkey"
      columns: ["job_id"]
isOneToOne: false
      referencedRelation: "jobs"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "payments_quote_id_fkey"
      columns: ["quote_id"]
isOneToOne: false
      referencedRelation: "quotes"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "payments_received_by_fkey"
      columns: ["received_by"]
isOneToOne: false
      referencedRelation: "staff"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "payments_refund_of_fkey"
      columns: ["refund_of"]
isOneToOne: false
      referencedRelation: "payments"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "payments_sale_id_fkey"
      columns: ["sale_id"]
isOneToOne: false
      referencedRelation: "sales"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "payments_voided_by_fkey"
      columns: ["voided_by"]
isOneToOne: false
      referencedRelation: "staff"
      referencedColumns: ["id"]
    }
                  ]
                },"price_rules": {
                  Row: {
                    "active": boolean,"category": Database["public"]['Enums']["product_category"] | null,"created_at": string,"finish": string | null,"finish_surcharge_per_sq_ft": number | null,"id": string,"installation_per_opening": number | null,"material": string | null,"notes": string | null,"rate_per_sq_ft": number | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"category"?: Database["public"]['Enums']["product_category"] | null,"created_at"?: string,"finish"?: string | null,"finish_surcharge_per_sq_ft"?: number | null,"id"?: string,"installation_per_opening"?: number | null,"material"?: string | null,"notes"?: string | null,"rate_per_sq_ft"?: number | null,"updated_at"?: string
                  }
                  Update: {
                    "active"?: boolean,"category"?: Database["public"]['Enums']["product_category"] | null,"created_at"?: string,"finish"?: string | null,"finish_surcharge_per_sq_ft"?: number | null,"id"?: string,"installation_per_opening"?: number | null,"material"?: string | null,"notes"?: string | null,"rate_per_sq_ft"?: number | null,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"product_costs": {
                  Row: {
                    "cost_note": string | null,"product_id": string,"unit_cost": number | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "cost_note"?: string | null,"product_id": string,"unit_cost"?: number | null,"updated_at"?: string
                  }
                  Update: {
                    "cost_note"?: string | null,"product_id"?: string,"unit_cost"?: number | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "product_costs_product_id_fkey"
      columns: ["product_id"]
isOneToOne: true
      referencedRelation: "products"
      referencedColumns: ["id"]
    }
                  ]
                },"products": {
                  Row: {
                    "active": boolean,"category": Database["public"]['Enums']["product_category"],"created_at": string,"finish_kind": string | null,"finishes_allowed": (string)[],"fixed_height_in": number | null,"fixed_width_in": number | null,"id": string,"image_path": string | null,"material": string | null,"name": string,"price_source_note": string | null,"sell_price": number | null,"show_on_website": boolean,"size_mode": Database["public"]['Enums']["size_mode"],"slug": string,"sort_order": number,"spec": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"category": Database["public"]['Enums']["product_category"],"created_at"?: string,"finish_kind"?: string | null,"finishes_allowed"?: (string)[],"fixed_height_in"?: number | null,"fixed_width_in"?: number | null,"id"?: string,"image_path"?: string | null,"material"?: string | null,"name": string,"price_source_note"?: string | null,"sell_price"?: number | null,"show_on_website"?: boolean,"size_mode"?: Database["public"]['Enums']["size_mode"],"slug": string,"sort_order"?: number,"spec"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "active"?: boolean,"category"?: Database["public"]['Enums']["product_category"],"created_at"?: string,"finish_kind"?: string | null,"finishes_allowed"?: (string)[],"fixed_height_in"?: number | null,"fixed_width_in"?: number | null,"id"?: string,"image_path"?: string | null,"material"?: string | null,"name"?: string,"price_source_note"?: string | null,"sell_price"?: number | null,"show_on_website"?: boolean,"size_mode"?: Database["public"]['Enums']["size_mode"],"slug"?: string,"sort_order"?: number,"spec"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"properties": {
                  Row: {
                    "address": string,"created_at": string,"customer_id": string,"id": string,"is_sample": boolean,"lat": number | null,"lng": number | null,"notes": string | null,"parish": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "address": string,"created_at"?: string,"customer_id": string,"id"?: string,"is_sample"?: boolean,"lat"?: number | null,"lng"?: number | null,"notes"?: string | null,"parish"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "address"?: string,"created_at"?: string,"customer_id"?: string,"id"?: string,"is_sample"?: boolean,"lat"?: number | null,"lng"?: number | null,"notes"?: string | null,"parish"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "properties_customer_id_fkey"
      columns: ["customer_id"]
isOneToOne: false
      referencedRelation: "customers"
      referencedColumns: ["id"]
    }
                  ]
                },"purchase_order_lines": {
                  Row: {
                    "description": string,"id": string,"line_total": number | null,"purchase_order_id": string,"quantity": number,"quantity_received": number,"stock_item_id": string | null,"unit_cost": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "description": string,"id"?: string,"line_total"?: never,"purchase_order_id": string,"quantity": number,"quantity_received"?: number,"stock_item_id"?: string | null,"unit_cost"?: number | null
                  }
                  Update: {
                    "description"?: string,"id"?: string,"line_total"?: never,"purchase_order_id"?: string,"quantity"?: number,"quantity_received"?: number,"stock_item_id"?: string | null,"unit_cost"?: number | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "purchase_order_lines_purchase_order_id_fkey"
      columns: ["purchase_order_id"]
isOneToOne: false
      referencedRelation: "purchase_orders"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "purchase_order_lines_stock_item_id_fkey"
      columns: ["stock_item_id"]
isOneToOne: false
      referencedRelation: "stock_items"
      referencedColumns: ["id"]
    }
                  ]
                },"purchase_orders": {
                  Row: {
                    "branch_id": string,"created_at": string,"created_by": string | null,"expected_date": string | null,"id": string,"is_sample": boolean,"notes": string | null,"number": string,"ordered_at": string | null,"status": Database["public"]['Enums']["po_status"],"supplier_id": string | null,"total": number | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "branch_id": string,"created_at"?: string,"created_by"?: string | null,"expected_date"?: string | null,"id"?: string,"is_sample"?: boolean,"notes"?: string | null,"number"?: string,"ordered_at"?: string | null,"status"?: Database["public"]['Enums']["po_status"],"supplier_id"?: string | null,"total"?: number | null,"updated_at"?: string
                  }
                  Update: {
                    "branch_id"?: string,"created_at"?: string,"created_by"?: string | null,"expected_date"?: string | null,"id"?: string,"is_sample"?: boolean,"notes"?: string | null,"number"?: string,"ordered_at"?: string | null,"status"?: Database["public"]['Enums']["po_status"],"supplier_id"?: string | null,"total"?: number | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "purchase_orders_branch_id_fkey"
      columns: ["branch_id"]
isOneToOne: false
      referencedRelation: "branches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "purchase_orders_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "staff"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "purchase_orders_supplier_id_fkey"
      columns: ["supplier_id"]
isOneToOne: false
      referencedRelation: "suppliers"
      referencedColumns: ["id"]
    }
                  ]
                },"quote_lines": {
                  Row: {
                    "category": Database["public"]['Enums']["product_category"] | null,"created_at": string,"finish": string | null,"height_in": number | null,"id": string,"line_total": number | null,"material": string | null,"model": string | null,"position": number,"price_note": string | null,"product_id": string | null,"product_name": string,"product_slug": string | null,"quantity": number,"quote_id": string,"size_to_confirm": boolean,"unit_price": number | null,"updated_at": string,"visit_measurement_id": string | null,"width_in": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "category"?: Database["public"]['Enums']["product_category"] | null,"created_at"?: string,"finish"?: string | null,"height_in"?: number | null,"id"?: string,"line_total"?: never,"material"?: string | null,"model"?: string | null,"position"?: number,"price_note"?: string | null,"product_id"?: string | null,"product_name": string,"product_slug"?: string | null,"quantity"?: number,"quote_id": string,"size_to_confirm"?: boolean,"unit_price"?: number | null,"updated_at"?: string,"visit_measurement_id"?: string | null,"width_in"?: number | null
                  }
                  Update: {
                    "category"?: Database["public"]['Enums']["product_category"] | null,"created_at"?: string,"finish"?: string | null,"height_in"?: number | null,"id"?: string,"line_total"?: never,"material"?: string | null,"model"?: string | null,"position"?: number,"price_note"?: string | null,"product_id"?: string | null,"product_name"?: string,"product_slug"?: string | null,"quantity"?: number,"quote_id"?: string,"size_to_confirm"?: boolean,"unit_price"?: number | null,"updated_at"?: string,"visit_measurement_id"?: string | null,"width_in"?: number | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "quote_lines_product_id_fkey"
      columns: ["product_id"]
isOneToOne: false
      referencedRelation: "products"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "quote_lines_quote_id_fkey"
      columns: ["quote_id"]
isOneToOne: false
      referencedRelation: "quotes"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "quote_lines_visit_measurement_id_fkey"
      columns: ["visit_measurement_id"]
isOneToOne: false
      referencedRelation: "visit_measurements"
      referencedColumns: ["id"]
    }
                  ]
                },"quote_versions": {
                  Row: {
                    "created_at": string,"created_by": string | null,"id": string,"quote_id": string,"snapshot": NonNullable<Json>,"subtotal": number | null,"total": number | null,"version": number
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"id"?: string,"quote_id": string,"snapshot": NonNullable<Json>,"subtotal"?: number | null,"total"?: number | null,"version": number
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"id"?: string,"quote_id"?: string,"snapshot"?: NonNullable<Json>,"subtotal"?: number | null,"total"?: number | null,"version"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "quote_versions_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "staff"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "quote_versions_quote_id_fkey"
      columns: ["quote_id"]
isOneToOne: false
      referencedRelation: "quotes"
      referencedColumns: ["id"]
    }
                  ]
                },"quotes": {
                  Row: {
                    "accepted_at": string | null,"assigned_to": string | null,"branch_id": string,"bulk_flagged": boolean,"created_at": string,"created_by": string | null,"customer_email": string | null,"customer_id": string | null,"customer_name": string | null,"customer_phone": string | null,"discount": number,"first_response_at": string | null,"gct_amount": number | null,"gct_rate": number | null,"id": string,"is_sample": boolean,"lost_at": string | null,"lost_reason": string | null,"notes": string | null,"number": string,"photo_path": string | null,"property_id": string | null,"sent_at": string | null,"source": Database["public"]['Enums']["quote_source"],"status": Database["public"]['Enums']["quote_status"],"subtotal": number | null,"total": number | null,"updated_at": string,"valid_until": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "accepted_at"?: string | null,"assigned_to"?: string | null,"branch_id": string,"bulk_flagged"?: boolean,"created_at"?: string,"created_by"?: string | null,"customer_email"?: string | null,"customer_id"?: string | null,"customer_name"?: string | null,"customer_phone"?: string | null,"discount"?: number,"first_response_at"?: string | null,"gct_amount"?: number | null,"gct_rate"?: number | null,"id"?: string,"is_sample"?: boolean,"lost_at"?: string | null,"lost_reason"?: string | null,"notes"?: string | null,"number"?: string,"photo_path"?: string | null,"property_id"?: string | null,"sent_at"?: string | null,"source"?: Database["public"]['Enums']["quote_source"],"status"?: Database["public"]['Enums']["quote_status"],"subtotal"?: number | null,"total"?: number | null,"updated_at"?: string,"valid_until"?: string | null
                  }
                  Update: {
                    "accepted_at"?: string | null,"assigned_to"?: string | null,"branch_id"?: string,"bulk_flagged"?: boolean,"created_at"?: string,"created_by"?: string | null,"customer_email"?: string | null,"customer_id"?: string | null,"customer_name"?: string | null,"customer_phone"?: string | null,"discount"?: number,"first_response_at"?: string | null,"gct_amount"?: number | null,"gct_rate"?: number | null,"id"?: string,"is_sample"?: boolean,"lost_at"?: string | null,"lost_reason"?: string | null,"notes"?: string | null,"number"?: string,"photo_path"?: string | null,"property_id"?: string | null,"sent_at"?: string | null,"source"?: Database["public"]['Enums']["quote_source"],"status"?: Database["public"]['Enums']["quote_status"],"subtotal"?: number | null,"total"?: number | null,"updated_at"?: string,"valid_until"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "quotes_assigned_to_fkey"
      columns: ["assigned_to"]
isOneToOne: false
      referencedRelation: "staff"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "quotes_branch_id_fkey"
      columns: ["branch_id"]
isOneToOne: false
      referencedRelation: "branches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "quotes_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "staff"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "quotes_customer_id_fkey"
      columns: ["customer_id"]
isOneToOne: false
      referencedRelation: "customers"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "quotes_property_id_fkey"
      columns: ["property_id"]
isOneToOne: false
      referencedRelation: "properties"
      referencedColumns: ["id"]
    }
                  ]
                },"sale_items": {
                  Row: {
                    "created_at": string,"description": string,"id": string,"line_total": number | null,"quantity": number,"sale_id": string,"sku": string | null,"stock_item_id": string | null,"unit_price": number
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"description": string,"id"?: string,"line_total"?: never,"quantity": number,"sale_id": string,"sku"?: string | null,"stock_item_id"?: string | null,"unit_price": number
                  }
                  Update: {
                    "created_at"?: string,"description"?: string,"id"?: string,"line_total"?: never,"quantity"?: number,"sale_id"?: string,"sku"?: string | null,"stock_item_id"?: string | null,"unit_price"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "sale_items_sale_id_fkey"
      columns: ["sale_id"]
isOneToOne: false
      referencedRelation: "sales"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "sale_items_stock_item_id_fkey"
      columns: ["stock_item_id"]
isOneToOne: false
      referencedRelation: "stock_items"
      referencedColumns: ["id"]
    }
                  ]
                },"sales": {
                  Row: {
                    "branch_id": string,"client_id": string,"created_at": string,"customer_id": string | null,"customer_name": string | null,"customer_phone": string | null,"discount": number,"gct_amount": number,"id": string,"is_sample": boolean,"notes": string | null,"receipt_no": number,"sold_at": string,"sold_by": string | null,"status": Database["public"]['Enums']["sale_status"],"subtotal": number,"total": number,"void_reason": string | null,"voided_at": string | null,"voided_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "branch_id": string,"client_id"?: string,"created_at"?: string,"customer_id"?: string | null,"customer_name"?: string | null,"customer_phone"?: string | null,"discount"?: number,"gct_amount"?: number,"id"?: string,"is_sample"?: boolean,"notes"?: string | null,"receipt_no": number,"sold_at"?: string,"sold_by"?: string | null,"status"?: Database["public"]['Enums']["sale_status"],"subtotal"?: number,"total"?: number,"void_reason"?: string | null,"voided_at"?: string | null,"voided_by"?: string | null
                  }
                  Update: {
                    "branch_id"?: string,"client_id"?: string,"created_at"?: string,"customer_id"?: string | null,"customer_name"?: string | null,"customer_phone"?: string | null,"discount"?: number,"gct_amount"?: number,"id"?: string,"is_sample"?: boolean,"notes"?: string | null,"receipt_no"?: number,"sold_at"?: string,"sold_by"?: string | null,"status"?: Database["public"]['Enums']["sale_status"],"subtotal"?: number,"total"?: number,"void_reason"?: string | null,"voided_at"?: string | null,"voided_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "sales_branch_id_fkey"
      columns: ["branch_id"]
isOneToOne: false
      referencedRelation: "branches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "sales_customer_id_fkey"
      columns: ["customer_id"]
isOneToOne: false
      referencedRelation: "customers"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "sales_sold_by_fkey"
      columns: ["sold_by"]
isOneToOne: false
      referencedRelation: "staff"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "sales_voided_by_fkey"
      columns: ["voided_by"]
isOneToOne: false
      referencedRelation: "staff"
      referencedColumns: ["id"]
    }
                  ]
                },"settings": {
                  Row: {
                    "also_stocks": (string)[],"business_name": string,"currency": string,"delivery_rate": number | null,"delivery_rate_note": string | null,"email": string | null,"facebook_url": string | null,"findyello_url": string | null,"finishes": Json | null,"founded_year": number | null,"gct_number": string | null,"gct_rate": number | null,"gct_registered": boolean | null,"hours": NonNullable<Json>,"id": number,"instagram_url": string | null,"installation_rate_per_opening": number | null,"legal_name": string | null,"mission": string | null,"price_source": string | null,"quote_terms": string | null,"quote_validity_days": number | null,"receipt_footer": string | null,"reviews_permission": boolean | null,"sales_rep_max_discount_pct": number | null,"sample_data_enabled": boolean,"strapline": string | null,"tagline": string | null,"timezone": string,"updated_at": string,"vision": string | null,"whatsapp": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "also_stocks"?: (string)[],"business_name": string,"currency"?: string,"delivery_rate"?: number | null,"delivery_rate_note"?: string | null,"email"?: string | null,"facebook_url"?: string | null,"findyello_url"?: string | null,"finishes"?: Json | null,"founded_year"?: number | null,"gct_number"?: string | null,"gct_rate"?: number | null,"gct_registered"?: boolean | null,"hours": NonNullable<Json>,"id"?: number,"instagram_url"?: string | null,"installation_rate_per_opening"?: number | null,"legal_name"?: string | null,"mission"?: string | null,"price_source"?: string | null,"quote_terms"?: string | null,"quote_validity_days"?: number | null,"receipt_footer"?: string | null,"reviews_permission"?: boolean | null,"sales_rep_max_discount_pct"?: number | null,"sample_data_enabled"?: boolean,"strapline"?: string | null,"tagline"?: string | null,"timezone"?: string,"updated_at"?: string,"vision"?: string | null,"whatsapp"?: string | null
                  }
                  Update: {
                    "also_stocks"?: (string)[],"business_name"?: string,"currency"?: string,"delivery_rate"?: number | null,"delivery_rate_note"?: string | null,"email"?: string | null,"facebook_url"?: string | null,"findyello_url"?: string | null,"finishes"?: Json | null,"founded_year"?: number | null,"gct_number"?: string | null,"gct_rate"?: number | null,"gct_registered"?: boolean | null,"hours"?: NonNullable<Json>,"id"?: number,"instagram_url"?: string | null,"installation_rate_per_opening"?: number | null,"legal_name"?: string | null,"mission"?: string | null,"price_source"?: string | null,"quote_terms"?: string | null,"quote_validity_days"?: number | null,"receipt_footer"?: string | null,"reviews_permission"?: boolean | null,"sales_rep_max_discount_pct"?: number | null,"sample_data_enabled"?: boolean,"strapline"?: string | null,"tagline"?: string | null,"timezone"?: string,"updated_at"?: string,"vision"?: string | null,"whatsapp"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"site_event_daily": {
                  Row: {
                    "branch_slug": string,"day": string,"detail": string,"events": number,"name": string,"sessions": number
                  }
                  ComputedFields: never
                  Insert: {
                    "branch_slug"?: string,"day": string,"detail"?: string,"events": number,"name": string,"sessions": number
                  }
                  Update: {
                    "branch_slug"?: string,"day"?: string,"detail"?: string,"events"?: number,"name"?: string,"sessions"?: number
                  }
                  Relationships: [
                    
                  ]
                },"site_events": {
                  Row: {
                    "branch_slug": string | null,"created_at": string,"id": number,"is_sample": boolean,"name": string,"props": NonNullable<Json>,"session_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "branch_slug"?: string | null,"created_at"?: string,"id"?: never,"is_sample"?: boolean,"name": string,"props"?: NonNullable<Json>,"session_id"?: string | null
                  }
                  Update: {
                    "branch_slug"?: string | null,"created_at"?: string,"id"?: never,"is_sample"?: boolean,"name"?: string,"props"?: NonNullable<Json>,"session_id"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"site_visit_requests": {
                  Row: {
                    "branch_id": string,"bulk_flagged": boolean,"created_at": string,"customer_id": string | null,"first_response_at": string | null,"handled_by": string | null,"id": string,"is_sample": boolean,"name": string,"needs": (string)[],"notes": string | null,"phone": string,"preferred_date": string,"slot": Database["public"]['Enums']["visit_slot"],"source": Database["public"]['Enums']["quote_source"],"status": Database["public"]['Enums']["visit_request_status"],"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "branch_id": string,"bulk_flagged"?: boolean,"created_at"?: string,"customer_id"?: string | null,"first_response_at"?: string | null,"handled_by"?: string | null,"id"?: string,"is_sample"?: boolean,"name": string,"needs"?: (string)[],"notes"?: string | null,"phone": string,"preferred_date": string,"slot": Database["public"]['Enums']["visit_slot"],"source"?: Database["public"]['Enums']["quote_source"],"status"?: Database["public"]['Enums']["visit_request_status"],"updated_at"?: string
                  }
                  Update: {
                    "branch_id"?: string,"bulk_flagged"?: boolean,"created_at"?: string,"customer_id"?: string | null,"first_response_at"?: string | null,"handled_by"?: string | null,"id"?: string,"is_sample"?: boolean,"name"?: string,"needs"?: (string)[],"notes"?: string | null,"phone"?: string,"preferred_date"?: string,"slot"?: Database["public"]['Enums']["visit_slot"],"source"?: Database["public"]['Enums']["quote_source"],"status"?: Database["public"]['Enums']["visit_request_status"],"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "site_visit_requests_branch_id_fkey"
      columns: ["branch_id"]
isOneToOne: false
      referencedRelation: "branches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "site_visit_requests_customer_id_fkey"
      columns: ["customer_id"]
isOneToOne: false
      referencedRelation: "customers"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "site_visit_requests_handled_by_fkey"
      columns: ["handled_by"]
isOneToOne: false
      referencedRelation: "staff"
      referencedColumns: ["id"]
    }
                  ]
                },"site_visits": {
                  Row: {
                    "address": string | null,"assigned_to": string | null,"branch_id": string,"completed_at": string | null,"created_at": string,"created_by": string | null,"customer_id": string | null,"id": string,"is_sample": boolean,"notes": string | null,"property_id": string | null,"quote_id": string | null,"request_id": string | null,"scheduled_date": string,"slot": Database["public"]['Enums']["visit_slot"],"status": Database["public"]['Enums']["site_visit_status"],"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "address"?: string | null,"assigned_to"?: string | null,"branch_id": string,"completed_at"?: string | null,"created_at"?: string,"created_by"?: string | null,"customer_id"?: string | null,"id"?: string,"is_sample"?: boolean,"notes"?: string | null,"property_id"?: string | null,"quote_id"?: string | null,"request_id"?: string | null,"scheduled_date": string,"slot": Database["public"]['Enums']["visit_slot"],"status"?: Database["public"]['Enums']["site_visit_status"],"updated_at"?: string
                  }
                  Update: {
                    "address"?: string | null,"assigned_to"?: string | null,"branch_id"?: string,"completed_at"?: string | null,"created_at"?: string,"created_by"?: string | null,"customer_id"?: string | null,"id"?: string,"is_sample"?: boolean,"notes"?: string | null,"property_id"?: string | null,"quote_id"?: string | null,"request_id"?: string | null,"scheduled_date"?: string,"slot"?: Database["public"]['Enums']["visit_slot"],"status"?: Database["public"]['Enums']["site_visit_status"],"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "site_visits_assigned_to_fkey"
      columns: ["assigned_to"]
isOneToOne: false
      referencedRelation: "staff"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "site_visits_branch_id_fkey"
      columns: ["branch_id"]
isOneToOne: false
      referencedRelation: "branches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "site_visits_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "staff"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "site_visits_customer_id_fkey"
      columns: ["customer_id"]
isOneToOne: false
      referencedRelation: "customers"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "site_visits_property_id_fkey"
      columns: ["property_id"]
isOneToOne: false
      referencedRelation: "properties"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "site_visits_quote_id_fkey"
      columns: ["quote_id"]
isOneToOne: false
      referencedRelation: "quotes"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "site_visits_request_id_fkey"
      columns: ["request_id"]
isOneToOne: false
      referencedRelation: "site_visit_requests"
      referencedColumns: ["id"]
    }
                  ]
                },"staff": {
                  Row: {
                    "activated_at": string | null,"active": boolean,"branch_id": string | null,"created_at": string,"email": string | null,"id": string,"name": string | null,"phone": string | null,"role": Database["public"]['Enums']["staff_role"] | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "activated_at"?: string | null,"active"?: boolean,"branch_id"?: string | null,"created_at"?: string,"email"?: string | null,"id": string,"name"?: string | null,"phone"?: string | null,"role"?: Database["public"]['Enums']["staff_role"] | null,"updated_at"?: string
                  }
                  Update: {
                    "activated_at"?: string | null,"active"?: boolean,"branch_id"?: string | null,"created_at"?: string,"email"?: string | null,"id"?: string,"name"?: string | null,"phone"?: string | null,"role"?: Database["public"]['Enums']["staff_role"] | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "staff_branch_id_fkey"
      columns: ["branch_id"]
isOneToOne: false
      referencedRelation: "branches"
      referencedColumns: ["id"]
    }
                  ]
                },"staff_pins": {
                  Row: {
                    "failed_attempts": number,"locked_until": string | null,"pin_hash": string,"staff_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "failed_attempts"?: number,"locked_until"?: string | null,"pin_hash": string,"staff_id": string,"updated_at"?: string
                  }
                  Update: {
                    "failed_attempts"?: number,"locked_until"?: string | null,"pin_hash"?: string,"staff_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "staff_pins_staff_id_fkey"
      columns: ["staff_id"]
isOneToOne: true
      referencedRelation: "staff"
      referencedColumns: ["id"]
    }
                  ]
                },"stock_item_costs": {
                  Row: {
                    "stock_item_id": string,"unit_cost": number | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "stock_item_id": string,"unit_cost"?: number | null,"updated_at"?: string
                  }
                  Update: {
                    "stock_item_id"?: string,"unit_cost"?: number | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "stock_item_costs_stock_item_id_fkey"
      columns: ["stock_item_id"]
isOneToOne: true
      referencedRelation: "stock_items"
      referencedColumns: ["id"]
    }
                  ]
                },"stock_items": {
                  Row: {
                    "active": boolean,"barcode": string | null,"category": Database["public"]['Enums']["stock_category"],"created_at": string,"id": string,"is_sample": boolean,"name": string,"sell_price": number | null,"sku": string,"supplier_id": string | null,"unit": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"barcode"?: string | null,"category": Database["public"]['Enums']["stock_category"],"created_at"?: string,"id"?: string,"is_sample"?: boolean,"name": string,"sell_price"?: number | null,"sku": string,"supplier_id"?: string | null,"unit"?: string,"updated_at"?: string
                  }
                  Update: {
                    "active"?: boolean,"barcode"?: string | null,"category"?: Database["public"]['Enums']["stock_category"],"created_at"?: string,"id"?: string,"is_sample"?: boolean,"name"?: string,"sell_price"?: number | null,"sku"?: string,"supplier_id"?: string | null,"unit"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "stock_items_supplier_id_fkey"
      columns: ["supplier_id"]
isOneToOne: false
      referencedRelation: "suppliers"
      referencedColumns: ["id"]
    }
                  ]
                },"stock_levels": {
                  Row: {
                    "branch_id": string,"qty": number,"reorder_level": number | null,"stock_item_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "branch_id": string,"qty"?: number,"reorder_level"?: number | null,"stock_item_id": string,"updated_at"?: string
                  }
                  Update: {
                    "branch_id"?: string,"qty"?: number,"reorder_level"?: number | null,"stock_item_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "stock_levels_branch_id_fkey"
      columns: ["branch_id"]
isOneToOne: false
      referencedRelation: "branches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "stock_levels_stock_item_id_fkey"
      columns: ["stock_item_id"]
isOneToOne: false
      referencedRelation: "stock_items"
      referencedColumns: ["id"]
    }
                  ]
                },"stock_movements": {
                  Row: {
                    "branch_id": string,"created_at": string,"created_by": string | null,"delta": number,"id": string,"note": string | null,"purchase_order_id": string | null,"reason": Database["public"]['Enums']["stock_reason"],"sale_item_id": string | null,"stock_item_id": string,"transfer_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "branch_id": string,"created_at"?: string,"created_by"?: string | null,"delta": number,"id"?: string,"note"?: string | null,"purchase_order_id"?: string | null,"reason": Database["public"]['Enums']["stock_reason"],"sale_item_id"?: string | null,"stock_item_id": string,"transfer_id"?: string | null
                  }
                  Update: {
                    "branch_id"?: string,"created_at"?: string,"created_by"?: string | null,"delta"?: number,"id"?: string,"note"?: string | null,"purchase_order_id"?: string | null,"reason"?: Database["public"]['Enums']["stock_reason"],"sale_item_id"?: string | null,"stock_item_id"?: string,"transfer_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "stock_movements_branch_id_fkey"
      columns: ["branch_id"]
isOneToOne: false
      referencedRelation: "branches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "stock_movements_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "staff"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "stock_movements_purchase_order_id_fkey"
      columns: ["purchase_order_id"]
isOneToOne: false
      referencedRelation: "purchase_orders"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "stock_movements_sale_item_id_fkey"
      columns: ["sale_item_id"]
isOneToOne: false
      referencedRelation: "sale_items"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "stock_movements_stock_item_id_fkey"
      columns: ["stock_item_id"]
isOneToOne: false
      referencedRelation: "stock_items"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "stock_movements_transfer_id_fkey"
      columns: ["transfer_id"]
isOneToOne: false
      referencedRelation: "stock_transfers"
      referencedColumns: ["id"]
    }
                  ]
                },"stock_transfer_lines": {
                  Row: {
                    "id": string,"quantity": number,"stock_item_id": string,"transfer_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "id"?: string,"quantity": number,"stock_item_id": string,"transfer_id": string
                  }
                  Update: {
                    "id"?: string,"quantity"?: number,"stock_item_id"?: string,"transfer_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "stock_transfer_lines_stock_item_id_fkey"
      columns: ["stock_item_id"]
isOneToOne: false
      referencedRelation: "stock_items"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "stock_transfer_lines_transfer_id_fkey"
      columns: ["transfer_id"]
isOneToOne: false
      referencedRelation: "stock_transfers"
      referencedColumns: ["id"]
    }
                  ]
                },"stock_transfers": {
                  Row: {
                    "created_at": string,"created_by": string | null,"from_branch_id": string,"id": string,"is_sample": boolean,"notes": string | null,"number": string,"received_at": string | null,"received_by": string | null,"sent_at": string | null,"status": Database["public"]['Enums']["transfer_status"],"to_branch_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"from_branch_id": string,"id"?: string,"is_sample"?: boolean,"notes"?: string | null,"number"?: string,"received_at"?: string | null,"received_by"?: string | null,"sent_at"?: string | null,"status"?: Database["public"]['Enums']["transfer_status"],"to_branch_id": string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"from_branch_id"?: string,"id"?: string,"is_sample"?: boolean,"notes"?: string | null,"number"?: string,"received_at"?: string | null,"received_by"?: string | null,"sent_at"?: string | null,"status"?: Database["public"]['Enums']["transfer_status"],"to_branch_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "stock_transfers_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "staff"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "stock_transfers_from_branch_id_fkey"
      columns: ["from_branch_id"]
isOneToOne: false
      referencedRelation: "branches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "stock_transfers_received_by_fkey"
      columns: ["received_by"]
isOneToOne: false
      referencedRelation: "staff"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "stock_transfers_to_branch_id_fkey"
      columns: ["to_branch_id"]
isOneToOne: false
      referencedRelation: "branches"
      referencedColumns: ["id"]
    }
                  ]
                },"suppliers": {
                  Row: {
                    "active": boolean,"address": string | null,"created_at": string,"email": string | null,"id": string,"is_sample": boolean,"name": string,"notes": string | null,"phone": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"address"?: string | null,"created_at"?: string,"email"?: string | null,"id"?: string,"is_sample"?: boolean,"name": string,"notes"?: string | null,"phone"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "active"?: boolean,"address"?: string | null,"created_at"?: string,"email"?: string | null,"id"?: string,"is_sample"?: boolean,"name"?: string,"notes"?: string | null,"phone"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"visit_measurements": {
                  Row: {
                    "created_at": string,"created_by": string | null,"finish": string | null,"height_in": number | null,"id": string,"label": string,"notes": string | null,"position": number,"product_id": string | null,"quantity": number,"site_visit_id": string,"updated_at": string,"width_in": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"finish"?: string | null,"height_in"?: number | null,"id"?: string,"label": string,"notes"?: string | null,"position"?: number,"product_id"?: string | null,"quantity"?: number,"site_visit_id": string,"updated_at"?: string,"width_in"?: number | null
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"finish"?: string | null,"height_in"?: number | null,"id"?: string,"label"?: string,"notes"?: string | null,"position"?: number,"product_id"?: string | null,"quantity"?: number,"site_visit_id"?: string,"updated_at"?: string,"width_in"?: number | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "visit_measurements_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "staff"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "visit_measurements_product_id_fkey"
      columns: ["product_id"]
isOneToOne: false
      referencedRelation: "products"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "visit_measurements_site_visit_id_fkey"
      columns: ["site_visit_id"]
isOneToOne: false
      referencedRelation: "site_visits"
      referencedColumns: ["id"]
    }
                  ]
                },"visit_photos": {
                  Row: {
                    "caption": string | null,"created_at": string,"created_by": string | null,"id": string,"measurement_id": string | null,"site_visit_id": string,"storage_path": string
                  }
                  ComputedFields: never
                  Insert: {
                    "caption"?: string | null,"created_at"?: string,"created_by"?: string | null,"id"?: string,"measurement_id"?: string | null,"site_visit_id": string,"storage_path": string
                  }
                  Update: {
                    "caption"?: string | null,"created_at"?: string,"created_by"?: string | null,"id"?: string,"measurement_id"?: string | null,"site_visit_id"?: string,"storage_path"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "visit_photos_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "staff"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "visit_photos_measurement_id_fkey"
      columns: ["measurement_id"]
isOneToOne: false
      referencedRelation: "visit_measurements"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "visit_photos_site_visit_id_fkey"
      columns: ["site_visit_id"]
isOneToOne: false
      referencedRelation: "site_visits"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "adjust_stock":
{ Args: { "p_branch_id": string,"p_delta": number,"p_note"?: string,"p_reason"?: Database["public"]['Enums']["stock_reason"],"p_stock_item_id": string }; Returns: {
              "branch_id": string,
"created_at": string,
"created_by": string | null,
"delta": number,
"id": string,
"note": string | null,
"purchase_order_id": string | null,
"reason": Database["public"]['Enums']["stock_reason"],
"sale_item_id": string | null,
"stock_item_id": string,
"transfer_id": string | null
            }
                          SetofOptions: {
        from: "*"
        to: "stock_movements"
        isOneToOne: true
        isSetofReturn: false
      } },
"book_visit_for_caller":
{ Args: { "p_address"?: string,"p_assigned_to"?: string,"p_branch_id": string,"p_customer_id"?: string,"p_date": string,"p_name": string,"p_needs"?: (string)[],"p_notes"?: string,"p_phone": string,"p_slot": Database["public"]['Enums']["visit_slot"],"p_source"?: Database["public"]['Enums']["quote_source"] }; Returns: {
              "address": string | null,
"assigned_to": string | null,
"branch_id": string,
"completed_at": string | null,
"created_at": string,
"created_by": string | null,
"customer_id": string | null,
"id": string,
"is_sample": boolean,
"notes": string | null,
"property_id": string | null,
"quote_id": string | null,
"request_id": string | null,
"scheduled_date": string,
"slot": Database["public"]['Enums']["visit_slot"],
"status": Database["public"]['Enums']["site_visit_status"],
"updated_at": string
            }
                          SetofOptions: {
        from: "*"
        to: "site_visits"
        isOneToOne: true
        isSetofReturn: false
      } },
"clear_sample_data":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"close_cash_drawer":
{ Args: { "p_counted_cash": number,"p_notes"?: string,"p_session_id": string }; Returns: {
              "branch_id": string,
"closed_at": string | null,
"closed_by": string | null,
"counted_cash": number | null,
"created_at": string,
"expected_cash": number | null,
"id": string,
"is_sample": boolean,
"notes": string | null,
"opened_at": string,
"opened_by": string | null,
"opening_float": number,
"updated_at": string,
"variance": number | null
            }
                          SetofOptions: {
        from: "*"
        to: "cash_drawer_sessions"
        isOneToOne: true
        isSetofReturn: false
      } },
"convert_quote_to_job":
{ Args: { "p_assigned_installer"?: string,"p_install_date"?: string,"p_quote_id": string }; Returns: Json
                           },
"create_purchase_order":
{ Args: { "p_payload": Json }; Returns: {
              "branch_id": string,
"created_at": string,
"created_by": string | null,
"expected_date": string | null,
"id": string,
"is_sample": boolean,
"notes": string | null,
"number": string,
"ordered_at": string | null,
"status": Database["public"]['Enums']["po_status"],
"supplier_id": string | null,
"total": number | null,
"updated_at": string
            }
                          SetofOptions: {
        from: "*"
        to: "purchase_orders"
        isOneToOne: true
        isSetofReturn: false
      } },
"create_stock_transfer":
{ Args: { "p_payload": Json }; Returns: {
              "created_at": string,
"created_by": string | null,
"from_branch_id": string,
"id": string,
"is_sample": boolean,
"notes": string | null,
"number": string,
"received_at": string | null,
"received_by": string | null,
"sent_at": string | null,
"status": Database["public"]['Enums']["transfer_status"],
"to_branch_id": string,
"updated_at": string
            }
                          SetofOptions: {
        from: "*"
        to: "stock_transfers"
        isOneToOne: true
        isSetofReturn: false
      } },
"expire_quotes":
{ Args: Record<PropertyKey, never>; Returns: number
                           },
"load_sample_data":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"log_site_event":
{ Args: { "name": string,"props"?: Json }; Returns: boolean
                           },
"log_site_events":
{ Args: { "events": Json }; Returns: number
                           },
"measurements_to_quote":
{ Args: { "p_site_visit_id": string }; Returns: Json
                           },
"open_cash_drawer":
{ Args: { "p_branch_id": string,"p_notes"?: string,"p_opening_float": number }; Returns: {
              "branch_id": string,
"closed_at": string | null,
"closed_by": string | null,
"counted_cash": number | null,
"created_at": string,
"expected_cash": number | null,
"id": string,
"is_sample": boolean,
"notes": string | null,
"opened_at": string,
"opened_by": string | null,
"opening_float": number,
"updated_at": string,
"variance": number | null
            }
                          SetofOptions: {
        from: "*"
        to: "cash_drawer_sessions"
        isOneToOne: true
        isSetofReturn: false
      } },
"price_quote":
{ Args: { "p_payload": Json,"p_quote_id": string }; Returns: Json
                           },
"public_branches":
{ Args: Record<PropertyKey, never>; Returns: {
              "address": string,"email": string,"fax": string,"hours": Json,"lat": number,"lng": number,"location_approximate": boolean,"name": string,"parish": string,"phones": (string)[],"slug": string,"sort_order": number
            }[]
                           },
"public_products":
{ Args: Record<PropertyKey, never>; Returns: {
              "category": Database["public"]['Enums']["product_category"],"finish_kind": string,"finishes_allowed": (string)[],"fixed_height_in": number,"fixed_width_in": number,"image_path": string,"material": string,"name": string,"price_source_note": string,"sell_price": number,"size_mode": Database["public"]['Enums']["size_mode"],"slug": string,"sort_order": number,"spec": string
            }[]
                           },
"public_settings":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"receive_purchase_order":
{ Args: { "p_lines": Json,"p_po_id": string }; Returns: {
              "branch_id": string,
"created_at": string,
"created_by": string | null,
"expected_date": string | null,
"id": string,
"is_sample": boolean,
"notes": string | null,
"number": string,
"ordered_at": string | null,
"status": Database["public"]['Enums']["po_status"],
"supplier_id": string | null,
"total": number | null,
"updated_at": string
            }
                          SetofOptions: {
        from: "*"
        to: "purchase_orders"
        isOneToOne: true
        isSetofReturn: false
      } },
"record_counter_sale":
{ Args: { "p_payload": Json }; Returns: Json
                           },
"record_payment":
{ Args: { "p_payload": Json }; Returns: Json
                           },
"refund_payment":
{ Args: { "p_amount": number,"p_method"?: Database["public"]['Enums']["payment_method"],"p_payment_id": string,"p_reason": string }; Returns: Json
                           },
"report_day_close":
{ Args: { "p_branch"?: string,"p_day"?: string }; Returns: Json
                           },
"report_summary":
{ Args: { "p_branch"?: string,"p_from": string,"p_to": string }; Returns: Json
                           },
"reset_staff_pin":
{ Args: { "p_staff_id": string }; Returns: boolean
                           },
"schedule_visit_request":
{ Args: { "p_address"?: string,"p_assigned_to"?: string,"p_date": string,"p_notes"?: string,"p_request_id": string,"p_slot": Database["public"]['Enums']["visit_slot"] }; Returns: {
              "address": string | null,
"assigned_to": string | null,
"branch_id": string,
"completed_at": string | null,
"created_at": string,
"created_by": string | null,
"customer_id": string | null,
"id": string,
"is_sample": boolean,
"notes": string | null,
"property_id": string | null,
"quote_id": string | null,
"request_id": string | null,
"scheduled_date": string,
"slot": Database["public"]['Enums']["visit_slot"],
"status": Database["public"]['Enums']["site_visit_status"],
"updated_at": string
            }
                          SetofOptions: {
        from: "*"
        to: "site_visits"
        isOneToOne: true
        isSetofReturn: false
      } },
"send_visit_measurements":
{ Args: { "p_site_visit_id": string }; Returns: Json
                           },
"set_my_pin":
{ Args: { "p_pin": string }; Returns: boolean
                           },
"stock_take":
{ Args: { "p_branch_id": string,"p_counts": Json,"p_note"?: string }; Returns: number
                           },
"submit_quote":
{ Args: { "payload": Json }; Returns: Json
                           },
"submit_site_visit":
{ Args: { "payload": Json }; Returns: Json
                           },
"today_activity":
{ Args: { "p_branch"?: string,"p_limit"?: number }; Returns: {
              "amount": number,"at": string,"branch_id": string,"detail": Json,"id": string,"is_sample": boolean,"kind": string,"line_count": number,"lines": Json,"ref": string,"ref_id": string,"source": string,"status": string,"who": string
            }[]
                           },
"today_summary":
{ Args: { "p_branch"?: string }; Returns: Json
                           },
"verify_my_pin":
{ Args: { "p_pin": string }; Returns: Json
                           },
"visit_contacts":
{ Args: { "p_ids": (string)[] }; Returns: {
              "address": string,"lat": number,"lng": number,"name": string,"needs": (string)[],"phone": string,"request_notes": string,"site_visit_id": string
            }[]
                           },
"void_invoice":
{ Args: { "p_invoice_id": string,"p_reason": string }; Returns: Json
                           },
"void_payment":
{ Args: { "p_payment_id": string,"p_reason": string }; Returns: Json
                           },
"void_sale":
{ Args: { "p_reason": string,"p_sale_id": string }; Returns: Json
                           },
"whoami":
{ Args: Record<PropertyKey, never>; Returns: Json
                           }
          }
          Enums: {
            "invoice_status": "draft"|"issued"|"paid"|"void","job_stage": "deposit"|"production"|"ready"|"install_scheduled"|"installed"|"snagging"|"closed","payment_kind": "deposit"|"balance"|"counter","payment_method": "cash"|"card_terminal"|"bank_transfer"|"lynk"|"cheque","po_status": "draft"|"ordered"|"partly_received"|"received"|"cancelled","product_category": "windows"|"doors"|"showers"|"railings"|"blinds"|"commercial","quote_source": "website"|"phone"|"walk_in"|"whatsapp"|"email","quote_status": "new"|"measuring"|"pricing"|"sent"|"accepted"|"lost"|"expired","sale_status": "completed"|"voided","site_visit_status": "requested"|"confirmed"|"done"|"no_show"|"cancelled","size_mode": "fixed"|"made_to_measure","staff_role": "owner"|"manager"|"branch_manager"|"sales_rep"|"installer","stock_category": "tiles"|"bathroom_fixtures"|"kitchen_supplies"|"hardware"|"glass"|"profiles","stock_reason": "opening"|"receive"|"sale"|"sale_void"|"transfer_out"|"transfer_in"|"adjustment"|"stock_take"|"return"|"damage","transfer_status": "draft"|"sent"|"received"|"cancelled","visit_request_status": "new"|"contacted"|"scheduled"|"cancelled","visit_slot": "morning"|"afternoon"
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "graphql_public": {
          Enums: {
            
          }
        },"public": {
          Enums: {
            "invoice_status": ["draft", "issued", "paid", "void"],"job_stage": ["deposit", "production", "ready", "install_scheduled", "installed", "snagging", "closed"],"payment_kind": ["deposit", "balance", "counter"],"payment_method": ["cash", "card_terminal", "bank_transfer", "lynk", "cheque"],"po_status": ["draft", "ordered", "partly_received", "received", "cancelled"],"product_category": ["windows", "doors", "showers", "railings", "blinds", "commercial"],"quote_source": ["website", "phone", "walk_in", "whatsapp", "email"],"quote_status": ["new", "measuring", "pricing", "sent", "accepted", "lost", "expired"],"sale_status": ["completed", "voided"],"site_visit_status": ["requested", "confirmed", "done", "no_show", "cancelled"],"size_mode": ["fixed", "made_to_measure"],"staff_role": ["owner", "manager", "branch_manager", "sales_rep", "installer"],"stock_category": ["tiles", "bathroom_fixtures", "kitchen_supplies", "hardware", "glass", "profiles"],"stock_reason": ["opening", "receive", "sale", "sale_void", "transfer_out", "transfer_in", "adjustment", "stock_take", "return", "damage"],"transfer_status": ["draft", "sent", "received", "cancelled"],"visit_request_status": ["new", "contacted", "scheduled", "cancelled"],"visit_slot": ["morning", "afternoon"]
          }
        }
} as const
