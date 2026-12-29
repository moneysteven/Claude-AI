/* Settings and website words: site.config.js, with the owner's changes on top. */
import { config, isFilled, missingItems } from '../../../site.config.js';
import { connected } from './backend.js';
import { read, write } from './storage.js';

const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);
export const merge = (base, over) => {
  if (!isObj(base) || !isObj(over)) return over === undefined ? base : over;
  const out = { ...base };
  for (const k of Object.keys(over)) out[k] = merge(base[k], over[k]);
  return out;
};

let stored = null; // the owner's changes, from Supabase
export const useSettings = (changes) => { stored = changes || {}; };
export const changedSettings = () => (connected ? stored || {} : read('settings', {}));
export const getSettings = () => merge(config, changedSettings());
/* Demo mode only. The dashboard writes to Supabase itself. */
export const saveSettings = (changes) => write('settings', merge(read('settings', {}), changes));
export const getMissing = () => missingItems(getSettings());

/* The value when the owner has provided it, otherwise null. */
export const known = (v) => (isFilled(v) ? v : null);
/* For amounts, where 0 is a real answer (free). */
export const amount = (v) => (isFilled(v) && Number.isFinite(Number(v)) ? Number(v) : null);
export const methodFee = (id) => amount(getSettings().delivery.methods.find((m) => m.id === id)?.fee);
export const paused = () => { const o = getSettings().orders; return o.paused ? o.message || 'New orders are paused for now. Please check back soon.' : ''; };
