// Business settings (PHASE-1-BRIEF.md §1.3, §5.2; API.md §2.3; UI.md §14): the country, currency and time zone the
// business chose at sign-up, and the daily reminder choice (stored now, used from phase 2).
//   GET /api/settings/business   settings.business
//   PUT /api/settings/business   settings.business + a fresh code; logs settings.business_changed (old → new)
// The currency can change at any time in phase 1 (no amounts exist yet; the lock arrives with the first amounts in
// phase 2, when currencyLocked becomes true and a change answers 409).
//
// Every query also says which business (tenant_id = $1 / id = $1); row-level security and the guard triggers on
// crm.tenants and crm.tenant_settings (settings.business and a fresh code) are the second and third locks.
//
// Live: the brand trigger announces name, logo and colour changes. Country, currency and time zone are not part of
// the brand (no brand_version bump in schema.sql), so this route announces them itself on the same channel, in the
// same transaction ('settings', ids only): every open page of that business reads its session again, with no reload.
import { HttpError } from '../http/errors.js';
import { audit } from '../audit/log.js';

const trim = (v) => (v == null ? v : String(v).trim());

async function read(c, tenantId) {
  const { rows: [t] } = await c.query('SELECT name, country, currency, time_zone, locale FROM crm.tenants WHERE id = $1', [tenantId]);
  const { rows: [s] } = await c.query('SELECT reminder_hour, reminders_enabled FROM crm.tenant_settings WHERE tenant_id = $1', [tenantId]);
  if (!t || !s) throw new HttpError('not_found');
  return { t, s };
}

function shape({ t, s }) {
  return {
    name: t.name,
    country: trim(t.country),
    currency: trim(t.currency),
    currencyLocked: false,
    timeZone: t.time_zone,
    locale: t.locale,
    reminderHour: s.reminder_hour,
    remindersOn: s.reminders_enabled,
  };
}

// GET /api/settings/business
export async function getSettings(rq) {
  return shape(await read(rq.db, rq.ctx.tenantId));
}

// PUT /api/settings/business
export async function updateSettings(rq) {
  const { db: c, ctx, input } = rq;
  const before = await read(c, ctx.tenantId);
  const b = shape(before);
  const changes = {};
  const tenantSet = {};
  const settingsSet = {};
  if (input.country !== undefined && input.country !== b.country) { tenantSet.country = input.country; changes.country = { from: b.country, to: input.country }; }
  if (input.currency !== undefined && input.currency !== b.currency) {
    if (b.currencyLocked) throw new HttpError('conflict', { message: 'The currency cannot change once amounts have been saved.' });
    tenantSet.currency = input.currency;
    changes.currency = { from: b.currency, to: input.currency };
  }
  if (input.timeZone !== undefined && input.timeZone !== b.timeZone) { tenantSet.time_zone = input.timeZone; changes.timeZone = { from: b.timeZone, to: input.timeZone }; }
  if (input.reminderHour !== undefined && input.reminderHour !== b.reminderHour) { settingsSet.reminder_hour = input.reminderHour; changes.reminderHour = { from: b.reminderHour, to: input.reminderHour }; }
  if (input.remindersOn !== undefined && input.remindersOn !== b.remindersOn) { settingsSet.reminders_enabled = input.remindersOn; changes.remindersOn = { from: b.remindersOn, to: input.remindersOn }; }

  const set = async (table, idCol, cols) => {
    const keys = Object.keys(cols);
    if (!keys.length) return;
    const { rowCount } = await c.query(`UPDATE crm.${table} SET ${keys.map((k, i) => `${k} = $${i + 2}`).join(', ')} WHERE ${idCol} = $1`,
      [ctx.tenantId, ...keys.map((k) => cols[k])]);
    if (rowCount !== 1) throw new HttpError('not_found');
  };
  await set('tenants', 'id', tenantSet);
  await set('tenant_settings', 'tenant_id', settingsSet);
  if (Object.keys(changes).length) {
    await audit(c, ctx, 'settings.business_changed', { type: 'business', id: ctx.tenantId }, { detail: changes });
    await c.query("SELECT pg_notify('crm_events', json_build_object('t', $1::uuid, 'e', 'settings')::text)", [ctx.tenantId]);
  }
  return { settings: shape(await read(c, ctx.tenantId)) };
}
