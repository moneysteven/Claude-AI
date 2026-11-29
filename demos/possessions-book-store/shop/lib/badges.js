// The small counts beside sidebar items: only things waiting for this person to act.
const roles = require('./roles');

function navBadges(db, user, unread) {
  const out = {};
  const n = (sql, ...a) => db.prepare(sql).get(...a).n;
  const can = (p) => roles.can(user, p);
  if (can('orders')) { const k = n("SELECT COUNT(*) AS n FROM orders WHERE status = 'paid'"); if (k) out.orders = { n: k, attn: true, label: `${k} to prepare` }; }
  if (can('pickup')) { const k = n("SELECT COUNT(*) AS n FROM orders WHERE status = 'ready'"); if (k) out.pickup = { n: k, label: `${k} waiting for pickup` }; }
  if (can('returns.process')) { const k = n("SELECT COUNT(*) AS n FROM returns WHERE status = 'requested'"); if (k) out.returns = { n: k, attn: true, label: `${k} waiting for approval` }; }
  if (can('cases')) {
    const k = roles.roleOf(user) === 'service'
      ? n("SELECT COUNT(*) AS n FROM cases WHERE status <> 'resolved' AND (assigned_to IS NULL OR assigned_to = ?)", user.id)
      : n("SELECT COUNT(*) AS n FROM cases WHERE status <> 'resolved'");
    if (k) out.cases = { n: k, label: `${k} open` };
  }
  if (can('purchasing.approve')) { const k = n("SELECT COUNT(*) AS n FROM purchase_orders WHERE status = 'submitted'"); if (k) out.purchasing = { n: k, attn: true, label: `${k} waiting for approval` }; }
  if (can('leave.approve')) { const k = n("SELECT COUNT(*) AS n FROM leave_requests WHERE status = 'pending'"); if (k) out.people = { n: k, attn: true, label: `${k} time-off requests` }; }
  if (unread) out.announcements = { dot: true, label: 'Unread' };
  return out;
}

module.exports = { navBadges };
