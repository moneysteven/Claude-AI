import { Constants, type Database, type Tables } from './database.types'

export type Part = Tables<'parts'>
export type Quote = Tables<'quotes'>
export type Sale = Tables<'sales'>
export type SaleItem = Tables<'sale_items'>
export type Payment = Tables<'payments'>
export type Customer = Tables<'customers'>
export type Vehicle = Tables<'vehicles'>
export type Staff = Tables<'staff'>
export type Settings = Tables<'settings'>
export type SiteEvent = Tables<'site_events'>
export type Reservation = Tables<'reservations'>
export type CashSession = Tables<'cash_drawer_sessions'>
export type StockMovement = Tables<'stock_movements'>
export type AuditEntry = Tables<'audit_log'>

type E = Database['public']['Enums']
export type Role = E['staff_role']
export type Dept = E['part_department']
export type QuoteStatus = E['quote_status']
export type PayMethod = E['payment_method']
export type ContactMethod = E['contact_method']
export type StockReason = E['stock_reason']
export type SaleChannel = E['sale_channel']

export const DEPTS = Constants.public.Enums.part_department as readonly Dept[]
export const QUOTE_STATUSES = Constants.public.Enums.quote_status as readonly QuoteStatus[]
export const PAY_METHODS = Constants.public.Enums.payment_method as readonly PayMethod[]

export interface StaffProfile { id: string; name: string; role: Role; email: string | null; active: boolean; has_pin: boolean }

export interface CartLine {
  key: string
  part_id: string | null
  description: string
  sku: string | null
  qty: number
  unit_price: number | null   // null = "ASK" part: price must be entered before paying
  line_discount: number
  stock?: number
}

export interface PaymentInput { method: Exclude<PayMethod, 'mixed'>; amount: number; tendered?: number; reference?: string }

export interface SalePayload {
  p_client_id: string
  p_items: { part_id?: string; description?: string; qty: number; unit_price?: number; line_discount?: number }[]
  p_payments: PaymentInput[]
  p_customer_id?: string
  p_channel?: SaleChannel
  p_discount?: number
  p_note?: string
  p_quote_id?: string
  p_sold_at?: string
}

export interface SaleResult {
  sale_id: string | null
  receipt_no: number | null
  subtotal: number | null
  discount: number | null
  gct: number | null
  total: number
  change_given: number
  pending?: boolean        // queued offline, not on the server yet
  raw?: unknown
}

export type LiveEvent = { table: 'quotes' | 'sales' | 'site_events' | 'parts' | 'reservations'; type: 'INSERT' | 'UPDATE' | 'DELETE'; row: Record<string, unknown>; old?: Record<string, unknown> }
