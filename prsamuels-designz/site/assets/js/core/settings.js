/* Settings and website words: site.config.js, with the shop's changes on top. */
import { config, isFilled } from '../../../site.config.js';
import { connected } from './backend.js';
import { read, write } from './storage.js';

const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);
export const merge = (base, over) => {
  if (!isObj(base) || !isObj(over)) return over === undefined ? base : over;
  const out = { ...base };
  for (const k of Object.keys(over)) out[k] = merge(base[k], over[k]);
  return out;
};

let stored = null; // the shop's changes, from Supabase
export const useSettings = (changes) => { stored = changes || {}; };
export const changedSettings = () => (connected ? stored || {} : read('settings', {}));
export const getSettings = () => merge(config, changedSettings());
/* Demo mode only. With Supabase, the saving is done there. */
export const saveSettings = (changes) => write('settings', merge(read('settings', {}), changes));

/* The value when the shop has provided it, otherwise null. */
export const known = (v) => (isFilled(v) ? v : null);
/* For amounts, where 0 is a real answer (free). */
export const amount = (v) => (isFilled(v) && Number.isFinite(Number(v)) ? Number(v) : null);
export const methodFee = (id) => amount(getSettings().delivery.methods.find((m) => m.id === id)?.fee);
/* Which ways to pay are on: 'both', 'bank' or 'person'. */
export const payWays = () => { const { payments } = getSettings(); return payments.bank === false ? 'person' : payments.person === false ? 'bank' : 'both'; };
/* How long it takes, for each way to pay that is on. */
export const timing = () => {
  const { delivery } = getSettings(), ways = payWays(), names = ways === 'both';
  return [ways !== 'person' && `${names ? 'Bank transfer: delivery' : 'Delivery'} within ${delivery.window}`, ways !== 'bank' && `${names ? 'Pay in person: pickup' : 'Pickup'} time agreed with you`].filter(Boolean);
};
/* Said wherever a total is shown before payment, when GCT comes on top of the prices. */
export const gctNote = () => (getSettings().legal.gct === 'extra' ? 'GCT will be added to these prices and confirmed by PRSamuels Designz before payment.' : '');

/* The policies change in two ways: the text in the site files, and the details
   saved under Legal. Each has its own version. A customer accepts both together,
   written as "site+saved", and the later of the two is the "Last updated" date. */
const ownTerms = () => changedSettings().legal?.version || '';
export const termsVersion = () => [config.legal.version, ownTerms()].filter(Boolean).join('+');
export const termsDate = () => [config.legal.version, ownTerms()].map((v) => String(v).slice(0, 10)).sort().at(-1);

export const paused = () => { const o = getSettings().orders; return o.paused ? o.message || 'New orders are paused for now. Please check back soon.' : ''; };
