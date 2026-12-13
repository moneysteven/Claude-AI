// Freezes what crm.begin_request returned into the request's ctx (ARCHITECTURE.md §2 step 9). Nothing here works out
// a permission or a scope: the database did that and sealed the same context into the transaction. The page's copy
// is only for showing buttons.
export function freezeCtx(row, extra = {}) {
  const permissions = Object.freeze([...(row.permissions || [])].sort());
  const set = new Set(permissions);
  return Object.freeze({
    status: row.status,                       // ok | restricted
    tenantId: row.tenant_id,
    userId: row.user_id,
    level: row.access_level || null,
    isOwner: row.is_owner === true,
    permissions,
    can: (perm) => set.has(perm),
    scope: Object.freeze({ ...(row.scope || { m: 'none' }) }),
    restriction: row.restriction || null,
    settingsFresh: row.settings_fresh === true,
    sessionRef: row.session_ref || null,
    brandVersion: Number(row.brand_version || 0),
    limitedUsersPresent: row.limited_users_present === true,
    requestId: extra.requestId || null,
    ip: extra.ip || null,
    userAgent: extra.userAgent || null,
  });
}

// The context begin_request seals when a session has just ended (timed out, expired, paused business or person):
// it may only append authn.* rows to that business's log.
export function preauthCtx(row, extra = {}) {
  return Object.freeze({
    status: 'preauth', tenantId: row.tenant_id, userId: row.user_id || null, level: null, isOwner: false,
    permissions: Object.freeze([]), can: () => false, scope: Object.freeze({ m: 'none' }), restriction: null,
    settingsFresh: false, sessionRef: row.session_ref || null, brandVersion: 0, limitedUsersPresent: false,
    requestId: extra.requestId || null, ip: extra.ip || null, userAgent: extra.userAgent || null,
  });
}
