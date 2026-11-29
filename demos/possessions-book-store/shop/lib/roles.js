// Roles, what each one may open, and the sidebar each one sees.
//
// users.role is 'owner' or 'staff' (kept from the first version); a staff member's job
// is users.duty. The owner may open everything. Everyone else sees only their own tools.

const ROLES = [
  { key: 'owner', label: 'Owner', blurb: 'Everything: money, stock, people, settings' },
  { key: 'manager', label: 'Store manager', blurb: 'Daily operations, approvals, staff and stock' },
  { key: 'cashier', label: 'Cashier', blurb: 'Checkout, pickups and returns' },
  { key: 'inventory', label: 'Inventory', blurb: 'Stock counts, deliveries and adjustments' },
  { key: 'purchasing', label: 'Purchasing', blurb: 'Suppliers, purchase orders and reordering' },
  { key: 'service', label: 'Customer service', blurb: 'Customers, inquiries and returns' },
  { key: 'fulfillment', label: 'Order fulfillment', blurb: 'Bagging online orders and pickups' },
  { key: 'finance', label: 'Finance', blurb: 'Sales records, expenses, invoices and reports' },
  { key: 'hr', label: 'HR', blurb: 'Staff directory, schedules, attendance and leave' },
];
const STAFF_ROLES = ROLES.filter((r) => r.key !== 'owner').map((r) => r.key);
const LEGACY = { counter: 'fulfillment', stock: 'inventory' };

// who may do what (the owner may do everything, so the owner is never listed)
const PERMS = {
  checkout: ['manager', 'cashier'],
  returns: ['manager', 'cashier', 'service'], // open Returns and start a return
  'returns.process': ['manager'], // refund straight away / approve requests (or anyone given "Can process returns")
  orders: ['manager', 'fulfillment'], // the online orders board
  pickup: ['manager', 'fulfillment', 'cashier'],
  find: ['manager', 'fulfillment', 'cashier', 'service', 'inventory', 'finance'],
  customers: ['manager', 'service', 'cashier'],
  'customers.edit': ['manager', 'service'],
  cases: ['manager', 'service'],
  inventory: ['manager', 'inventory', 'purchasing'],
  'stock.edit': ['manager', 'inventory'], // receive deliveries, adjust, count
  'reorder.edit': ['manager', 'inventory', 'purchasing'], // reorder level, order quantity, usual supplier
  purchasing: ['manager', 'purchasing'],
  'purchasing.approve': ['manager'],
  finance: ['finance'],
  cashup: ['manager', 'finance'],
  people: ['manager', 'hr'], // directory, schedule, attendance, leave
  'people.edit': ['hr'], // contact details
  'schedule.edit': ['manager', 'hr'],
  'leave.approve': ['manager', 'hr'],
  'announce.write': ['manager', 'hr'],
  activity: ['manager'],
  products: [], // prices: owner only
  accounts: [], // logins, roles and PINs: owner only
};

const roleOf = (user) => {
  if (!user) return '';
  if (user.role === 'owner') return 'owner';
  const d = LEGACY[user.duty] || user.duty;
  return STAFF_ROLES.includes(d) ? d : 'fulfillment';
};
const roleLabel = (user) => (ROLES.find((r) => r.key === roleOf(user)) || { label: '' }).label;
function can(user, perm) {
  if (!user) return false;
  const role = roleOf(user);
  if (role === 'owner') return true;
  if (perm === 'returns.process' && user.can_return === 1) return true;
  return (PERMS[perm] || []).includes(role);
}

// the page each role starts on: the tool they spend the day in
function landing(user) {
  const role = roleOf(user);
  if (role === 'cashier') return '/staff/checkout';
  if (role === 'fulfillment') return '/staff';
  return '/staff/home';
}

// the sidebar: groups by department, only what this person may open
const NAV = [
  { group: '', items: [{ key: 'home', href: '/staff/home', icon: 'home', label: 'Home', show: (u) => landing(u) === '/staff/home' }] },
  {
    group: 'Sales',
    items: [
      { key: 'checkout', href: '/staff/checkout', icon: 'cart', label: 'Checkout', perm: 'checkout' },
      { key: 'orders', href: '/staff', icon: 'bag', label: 'Online orders', perm: 'orders' },
      { key: 'pickup', href: '/staff/pickup', icon: 'hand', label: 'Pickup', perm: 'pickup' },
      { key: 'returns', href: '/staff/returns', icon: 'undo', label: 'Returns', perm: 'returns' },
    ],
  },
  {
    group: 'Customers',
    items: [
      { key: 'customers', href: '/staff/customers', icon: 'users', label: 'Customers', perm: 'customers' },
      { key: 'cases', href: '/staff/inquiries', icon: 'inbox', label: 'Inquiries', perm: 'cases' },
    ],
  },
  {
    group: 'Stock',
    items: [
      { key: 'inventory', href: '/staff/inventory', icon: 'box', label: 'Inventory', perm: 'inventory' },
      { key: 'purchasing', href: '/staff/purchasing', icon: 'truck', label: 'Purchasing', perm: 'purchasing' },
    ],
  },
  {
    group: 'Business',
    items: [
      { key: 'finance', href: '/staff/finance', icon: 'coins', label: 'Finance', perm: 'finance' },
      { key: 'people', href: '/staff/people', icon: 'id', label: 'People', perm: 'people' },
    ],
  },
  {
    group: 'Team',
    items: [
      { key: 'announcements', href: '/staff/announcements', icon: 'megaphone', label: 'Announcements' },
      { key: 'shift', href: '/staff/shift', icon: 'clock', label: 'My shift' },
    ],
  },
  {
    group: 'Admin',
    items: [
      { key: 'products', href: '/owner/products', icon: 'tag', label: 'Products & prices', perm: 'products' },
      { key: 'accounts', href: '/owner/staff', icon: 'key', label: 'Staff accounts', perm: 'accounts' },
      { key: 'activity', href: '/owner/activity', icon: 'activity', label: 'Activity log', perm: 'activity' },
    ],
  },
];

// which sidebar item a path belongs to
function navKeyFor(path) {
  if (path === '/staff' || path.startsWith('/staff/orders') || path === '/staff/find') return 'orders';
  if (path.startsWith('/staff/home')) return 'home';
  if (path.startsWith('/owner/products')) return 'products';
  if (path.startsWith('/owner/staff')) return 'accounts';
  if (path.startsWith('/owner/activity')) return 'activity';
  for (const g of NAV) for (const it of g.items) if (it.href !== '/staff' && (path === it.href || path.startsWith(it.href + '/'))) return it.key;
  return '';
}

function navFor(user) {
  if (!user) return [];
  return NAV.map((g) => ({
    group: g.group,
    items: g.items.filter((it) => (it.perm ? can(user, it.perm) : true) && (it.show ? it.show(user) : true)),
  })).filter((g) => g.items.length);
}

// the phone tab bar: the first four places this person uses most
function tabsFor(user) {
  return navFor(user).flatMap((g) => g.items).filter((it) => it.key !== 'announcements' && it.key !== 'shift').slice(0, 4);
}

module.exports = { ROLES, STAFF_ROLES, LEGACY, PERMS, roleOf, roleLabel, can, landing, NAV, navFor, navKeyFor, tabsFor };
