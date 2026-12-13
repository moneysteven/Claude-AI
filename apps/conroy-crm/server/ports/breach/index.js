// Chooses the breach check from the configuration: on (Have I Been Pwned), off, or fake (tests only).
import { createHibp } from './hibp.js';
import { createFakeBreach } from './fake.js';

export function createBreachCheck(config, overrides = {}) {
  if (overrides.breach) return overrides.breach;
  if (config.breachCheck === 'fake') {
    if (!config.isTest) throw new Error('the fake breach check is for tests only');
    return createFakeBreach();
  }
  if (config.breachCheck === 'off') return { name: 'off', async check() { return { ok: true, breached: false, count: 0 }; } };
  return createHibp();
}
