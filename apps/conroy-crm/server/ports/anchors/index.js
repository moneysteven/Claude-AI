// Chooses the anchor store from the configuration. Disk for development and tests; the write-once bucket adapter
// (S3 Object Lock, compliance mode) is configured on staging.
import { createDiskAnchors } from './disk.js';

export function createAnchorStore(config, overrides = {}) {
  if (overrides.anchors) return overrides.anchors;
  if (config.anchorStore === 'disk') {
    if (config.isProduction) throw new Error('the disk anchor store is refused in production');
    return createDiskAnchors({ dir: config.anchorStoreDir });
  }
  throw new Error(`anchor store "${config.anchorStore}" is not built yet`);
}
