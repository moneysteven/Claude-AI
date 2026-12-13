// Chooses the file store from the configuration. Disk for development and tests; the S3-compatible adapter arrives
// with the logo pipeline (build step 5).
import { createDiskStore } from './disk.js';

export function createStore(config, overrides = {}) {
  if (overrides.store) return overrides.store;
  if (config.fileStore === 'disk') return createDiskStore({ dir: config.fileStoreDir });
  throw new Error(`file store "${config.fileStore}" is not built yet`);
}
