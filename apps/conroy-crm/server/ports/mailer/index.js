// Chooses the mail adapter from the configuration. The outbox is for development and tests (config.js refuses it in
// production); the provider adapter arrives with the mail sender (build step 3).
import { createOutboxMailer } from './outbox.js';

export function createMailAdapter(config, overrides = {}) {
  if (overrides.mailer) return overrides.mailer;
  if (config.mailer === 'outbox') {
    if (config.isProduction) throw new Error('the mail outbox is refused in production');
    return createOutboxMailer({ dir: config.mailOutboxDir });
  }
  throw new Error(`mail adapter "${config.mailer}" is not built yet`);
}
