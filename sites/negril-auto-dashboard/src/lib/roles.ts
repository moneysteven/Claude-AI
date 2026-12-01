import type { Role } from './types'

export type Screen = 'today' | 'sell' | 'quotes' | 'inventory' | 'customers' | 'reports' | 'settings'

export const ROLE_LABEL: Record<Role, string> = { owner: 'Owner', manager: 'Manager', cashier: 'Cashier', parts_clerk: 'Parts clerk' }

// Owner sees everything. Manager: everything except Settings (staff and business setup).
// Cashier: POS, customers, quotes. Parts clerk: inventory, receiving, quotes. Today is a shared, profit-free home screen.
const ACCESS: Record<Role, Screen[]> = {
  owner: ['today', 'sell', 'quotes', 'inventory', 'customers', 'reports', 'settings'],
  manager: ['today', 'sell', 'quotes', 'inventory', 'customers', 'reports'],
  cashier: ['today', 'sell', 'quotes', 'customers'],
  parts_clerk: ['today', 'quotes', 'inventory'],
}
export const canSee = (role: Role | null | undefined, s: Screen) => !!role && ACCESS[role].includes(s)
export const screensFor = (role: Role | null | undefined) => (role ? ACCESS[role] : [])

export const perms = (role: Role | null | undefined) => ({
  seeCost: role === 'owner' || role === 'manager',            // cost prices and profit
  editParts: role === 'owner' || role === 'manager' || role === 'parts_clerk',
  receive: role === 'owner' || role === 'manager' || role === 'parts_clerk',
  sell: role === 'owner' || role === 'manager' || role === 'cashier',
  voidRefund: role === 'owner' || role === 'manager',
  settings: role === 'owner',
  staff: role === 'owner',
  reports: role === 'owner' || role === 'manager',
  unlimitedDiscount: role === 'owner' || role === 'manager',
})
