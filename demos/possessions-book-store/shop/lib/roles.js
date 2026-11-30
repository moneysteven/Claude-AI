// Roles, what each one may open, and the sidebar each one sees.
//
// users.role is 'owner' or 'staff' (kept from the first version); a staff member's job
// is users.duty. The owner may open everything. Everyone else sees only their own tools.

const ROLES = [
  { key: 'owner', label: 'Owner', blurb: 'Everything: money, stock, people, settings' },
  { key: 'manager', label: 'Store manager', blurb: 'Daily operations, approvals, staff and stock' },
  { key: 'cashier', label: 'Counter', blurb: 'Online orders, counter sales, pickups and look-ups' },
  { key: 'fulfillment', label: 'Counter (online orders)', blurb: 'The same counter work, starting from the online orders' },
  { key: 'inventory', label: 'Stock', blurb: 'Stock counts, deliveries, reordering and adjustments' },
  { key: 'purchasing', label: 'Purchasing', blurb: 'Suppliers, purchase orders and reordering' },
  { key: 'service', label: 'Customer service', blurb: 'Customers, inquiries and returns' },
  { key: 'finance', label: 'Finance', blurb: 'Sales records, expenses, invoices and reports' },
  { key: 'hr', label: 'HR', blurb: 'Staff directory, schedules, attendance and leave' },
];
const STAFF_ROLES = ROLES.filter((r) => r.key !== 'owner').map((r) => r.key);
const LEGACY = { counter: 'fulfillment', stock: 'inventory' };
const COUNTER = ['cashier', 'fulfillment']; // one counter job, two starting points

// who may do what (the owner may do everything, so the owner is never listed)
const PERMS = {
  checkout: ['manager', ...COUNTER],
  returns: ['manager', ...COUNTER, 'service'], // open Returns and start a return
  'returns.process': ['manager'], // refund straight away / approve requests (or anyone given "Can process returns")
  orders: ['manager', ...COUNTER], // the online orders board: start preparing, ready for pickup
  pickup: ['manager', ...COUNTER],
  find: ['manager', ...COUNTER, 'service', 'inventory', 'finance'],
  lookup: STAFF_ROLES, // look up a book: everyone
  customers: ['manager', 'service', ...COUNTER],
  'customers.edit': ['manager', 'service'],
  cases: ['manager', 'service', ...COUNTER],
  inventory: ['manager', 'inventory', 'purchasing'],
  'stock.edit': ['manager', 'inventory'], // receive deliveries, adjust, count
  'reorder.edit': ['manager', 'inventory', 'purchasing'], // reorder level, order quantity, usual supplier
  'reorder.request': ['manager', 'inventory', 'purchasing'], // the reorder list: add items, send to the owner for approval
  purchasing: ['manager', 'purchasing'],
  'purchasing.approve': ['manager'],
  finance: ['finance'],
  cashup: ['manager', 'finance'],
  people: ['manager', 'hr'], // team, directory, schedule, attendance, leave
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
// the four kinds of Home: counter, stock, the owner's (owner and manager) and the office roles
const homeKind = (user) => { const r = roleOf(user); return COUNTER.includes(r) ? 'counter' : r === 'inventory' ? 'stock' : r; };
function can(user, perm) {
  if (!user) return false;
  const role = roleOf(user);
  if (role === 'owner') return true;
  if (perm === 'returns.process' && user.can_return === 1) return true;
  return (PERMS[perm] || []).includes(role);
}

// everyone starts on their own Home
const landing = () => '/staff/home';

// every place in the app, once; menus and More pick from these
const PLACES = {
  today: { href: '/staff/home', icon: 'home', label: 'Today' },
  home: { href: '/staff/home', icon: 'home', label: 'Home' },
  orders: { href: '/staff', icon: 'bag', label: 'Orders', perm: 'orders', match: ['/staff/orders', '/staff/find'] },
  counterOrders: { href: '/staff/home', icon: 'bag', label: 'Orders', perm: 'orders', match: ['/staff/orders', '/staff/find'], key: 'orders' },
  sell: { href: '/staff/checkout', icon: 'cart', label: 'Sell', perm: 'checkout' },
  lookup: { href: '/staff/lookup', icon: 'search', label: 'Look up', perm: 'lookup' },
  shift: { href: '/staff/shift', icon: 'clock', label: 'My shift' },
  stock: { href: '/staff/stock', icon: 'box', label: 'Stock', perm: 'inventory', match: ['/staff/inventory/adjust', '/staff/inventory/losses', '/staff/inventory/item', '/staff/inventory'] },
  receive: { href: '/staff/inventory/receive', icon: 'truck', label: 'Receive', perm: 'stock.edit' },
  reorder: { href: '/staff/inventory/reorder', icon: 'list', label: 'Reorder', perm: 'reorder.request' },
  team: { href: '/staff/team', icon: 'users', label: 'Team', perm: 'people', match: ['/staff/people'] },
  pos: { href: '/staff/purchasing', icon: 'truck', label: 'Purchase orders', perm: 'purchasing', match: ['/staff/purchasing'] },
  poReorder: { href: '/staff/purchasing/reorder', icon: 'list', label: 'Reorder', perm: 'purchasing' },
  suppliers: { href: '/staff/purchasing/suppliers', icon: 'id', label: 'Suppliers', perm: 'purchasing' },
  inquiries: { href: '/staff/inquiries', icon: 'inbox', label: 'Inquiries', perm: 'cases' },
  customers: { href: '/staff/customers', icon: 'user', label: 'Customers', perm: 'customers' },
  returns: { href: '/staff/returns', icon: 'undo', label: 'Returns', perm: 'returns' },
  money: { href: '/staff/finance', icon: 'coins', label: 'Money', perm: 'finance', match: ['/staff/finance', '/owner/orders'] },
  invoices: { href: '/staff/finance/invoices', icon: 'file', label: 'Invoices', perm: 'finance' },
  cashup: { href: '/staff/finance/cash', icon: 'wallet', label: 'Cash-up', perm: 'cashup' },
  reports: { href: '/staff/finance/reports', icon: 'activity', label: 'Reports', perm: 'finance' },
  schedule: { href: '/staff/people/schedule', icon: 'calendar', label: 'Schedule', perm: 'people' },
  timeoff: { href: '/staff/people/leave', icon: 'calendar', label: 'Time off', perm: 'people' },
  // under More only
  pickup: { href: '/staff/pickup', icon: 'hand', label: 'Hand over by pickup code', perm: 'pickup' },
  find: { href: '/staff/find', icon: 'search', label: 'Find an order', perm: 'find' },
  items: { href: '/staff/inventory', icon: 'box', label: 'All items and stock history', perm: 'inventory' },
  adjust: { href: '/staff/inventory/adjust', icon: 'edit', label: 'Adjust stock (damaged, missing, found)', perm: 'stock.edit' },
  finance: { href: '/staff/finance', icon: 'coins', label: 'Finance', perm: 'finance' },
  transactions: { href: '/staff/finance/transactions', icon: 'list', label: 'Transactions', perm: 'finance' },
  expenses: { href: '/staff/finance/expenses', icon: 'wallet', label: 'Expenses', perm: 'finance' },
  purchasing: { href: '/staff/purchasing', icon: 'truck', label: 'Purchasing', perm: 'purchasing' },
  directory: { href: '/staff/people', icon: 'id', label: 'Staff directory', perm: 'people' },
  attendance: { href: '/staff/people/attendance', icon: 'clock', label: 'Attendance and timesheets', perm: 'people' },
  announcements: { href: '/staff/announcements', icon: 'megaphone', label: 'Announcements' },
  products: { href: '/owner/products', icon: 'tag', label: 'Products & prices', perm: 'products' },
  accounts: { href: '/owner/staff', icon: 'key', label: 'Staff accounts', perm: 'accounts' },
  activity: { href: '/owner/activity', icon: 'activity', label: 'Activity log', perm: 'activity' },
  account: { href: '/staff/account', icon: 'user', label: 'My account' },
};

// each role's main menu (at most 5) and what sits under More, in the order the work happens
const MENUS = {
  owner: { menu: ['today', 'orders', 'stock', 'team'], more: ['finance', 'purchasing', 'customers', 'inquiries', 'returns', 'products', 'accounts', 'activity', 'announcements', 'lookup', 'sell', 'pickup', 'find', 'reorder', 'shift'] },
  manager: { menu: ['today', 'orders', 'sell', 'stock', 'team'], more: ['returns', 'customers', 'inquiries', 'purchasing', 'reorder', 'cashup', 'pickup', 'find', 'lookup', 'activity', 'announcements', 'shift'] },
  counter: { menu: ['counterOrders', 'sell', 'lookup', 'shift'], more: ['returns', 'customers', 'inquiries', 'announcements', 'pickup', 'find'] },
  stock: { menu: ['stock', 'receive', 'reorder', 'lookup', 'shift'], more: ['home', 'items', 'adjust', 'find', 'announcements'] },
  purchasing: { menu: ['home', 'pos', 'poReorder', 'suppliers', 'lookup'], more: ['items', 'reorder', 'announcements', 'shift'] },
  service: { menu: ['home', 'inquiries', 'customers', 'returns', 'lookup'], more: ['find', 'announcements', 'shift'] },
  finance: { menu: ['home', 'money', 'invoices', 'cashup', 'reports'], more: ['transactions', 'expenses', 'find', 'lookup', 'announcements', 'shift'] },
  hr: { menu: ['home', 'team', 'schedule', 'timeoff', 'shift'], more: ['directory', 'attendance', 'announcements', 'lookup'] },
};
const menuOf = (user) => MENUS[homeKind(user)] || MENUS.counter;
const place = (key) => ({ key: PLACES[key].key || key, ...PLACES[key] });
const allowed = (user) => (it) => (it.perm ? can(user, it.perm) : true);

function navFor(user) {
  if (!user) return [];
  return menuOf(user).menu.map(place).filter(allowed(user));
}
function moreFor(user) {
  if (!user) return [];
  const inMenu = new Set(navFor(user).map((it) => it.href));
  return [...menuOf(user).more.map(place), place('account')].filter(allowed(user)).filter((it) => !inMenu.has(it.href) || it.key === 'home');
}

// which menu item a path belongs to (the longest match wins; anything else is under More)
function navKeyFor(path, user) {
  const items = user ? navFor(user) : [];
  let best = '', len = -1;
  for (const it of items) {
    const prefixes = [it.href, ...(it.match || [])];
    for (const p of prefixes) {
      const hit = p === '/staff' ? path === '/staff' : path === p || path.startsWith(p + '/');
      if (hit && p.length > len) { best = it.key; len = p.length; }
    }
  }
  if (!best && user && path !== '/staff/home') return 'more';
  return best;
}

// the phone bar: up to 4 places, then More
const tabsFor = (user) => navFor(user).slice(0, 4);

// the search dialog's quick actions: one letter each, never N, P, R, J or K (those are the Orders keys)
const QUICK = {
  owner: [['L', 'Look up a book', '/staff/lookup', 'lookup'], ['W', 'Write an announcement', '/staff/team#announce', 'people'], ['F', 'Open reports', '/staff/finance/reports', 'finance']],
  manager: [['S', 'Sell', '/staff/checkout', 'checkout'], ['L', 'Look up a book', '/staff/lookup', 'lookup'], ['H', 'Hand over an order', '/staff/pickup', 'pickup']],
  counter: [['S', 'Sell', '/staff/checkout', 'checkout'], ['L', 'Look up a book', '/staff/lookup', 'lookup'], ['H', 'Hand over an order', '/staff/pickup', 'pickup']],
  stock: [['D', 'Receive a delivery', '/staff/inventory/receive', 'stock.edit'], ['C', 'Count stock', '/staff/stock', 'stock.edit'], ['L', 'Look up a book', '/staff/lookup', 'lookup']],
  purchasing: [['O', 'New purchase order', '/staff/purchasing/new', 'purchasing'], ['U', 'Suppliers', '/staff/purchasing/suppliers', 'purchasing'], ['L', 'Look up a book', '/staff/lookup', 'lookup']],
  service: [['I', 'New inquiry', '/staff/inquiries/new', 'cases'], ['C', 'Find a customer', '/staff/customers', 'customers'], ['L', 'Look up a book', '/staff/lookup', 'lookup']],
  finance: [['E', 'Add an expense', '/staff/finance/expenses/new', 'finance'], ['C', 'Cash-up', '/staff/finance/cash', 'cashup'], ['F', 'Open reports', '/staff/finance/reports', 'finance']],
  hr: [['T', 'Time-off requests', '/staff/people/leave', 'people'], ['W', 'Write an announcement', '/staff/team#announce', 'people'], ['L', 'Look up a book', '/staff/lookup', 'lookup']],
};
const quickFor = (user) => (QUICK[homeKind(user)] || []).filter((q) => can(user, q[3])).map(([key, label, href]) => ({ key, label, href }));

// kept for older code: the departments, flat
const NAV = [{ group: '', items: Object.keys(PLACES).map(place) }];

module.exports = { ROLES, STAFF_ROLES, LEGACY, COUNTER, PERMS, roleOf, roleLabel, homeKind, can, landing, NAV, PLACES, MENUS, navFor, moreFor, navKeyFor, tabsFor, quickFor };
