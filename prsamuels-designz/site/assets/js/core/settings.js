/* Owner settings: site.config.js, with dashboard changes on top. */
import { config, isFilled, missingItems } from '../../../site.config.js';
import { read, write } from './storage.js';

const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);
const merge = (base, over) => {
  if (!isObj(base) || !isObj(over)) return over === undefined ? base : over;
  const out = { ...base };
  for (const k of Object.keys(over)) out[k] = merge(base[k], over[k]);
  return out;
};

export const getSettings = () => merge(config, read('settings', {}));
export const saveSettings = (changes) => write('settings', merge(read('settings', {}), changes));
export const getMissing = () => missingItems(getSettings());

/* The value when the owner has provided it, otherwise null. */
export const known = (v) => (isFilled(v) ? v : null);
