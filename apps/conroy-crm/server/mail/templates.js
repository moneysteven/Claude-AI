// The phase-1 emails (PHASE-1-BRIEF.md §3, §7.11; UI.md §2.1, §3.6, §3.7). Plain words; each one carries the
// business's name and accent colour (and, from build step 5, its logo as an inline attachment); the product name
// appears only in the footer (render.js). Templates are rendered by the mail sender at send time, inside a job
// context for that business, so the branding is always the current one.
//
// Each template: { kind, subject(ctx), heading(ctx), blocks(ctx) } where ctx = { brand, person, params, origin, timeZone }.
//   kind is the email_outbox kind; params are what the caller queued (sealed in the outbox row).
import { renderEmail, cleanHeader, fromAddress, encodeHeader, wireFrom } from './render.js';

const biz = (ctx) => ctx.brand?.name || 'your business';
const hello = (ctx) => ({ p: ctx.person?.fullName ? `Hello ${ctx.person.fullName},` : 'Hello,' });
const link = (ctx, path) => `${ctx.origin}${path}`;

// a•••@ocean.test: enough to recognise your own address, not enough to learn someone else's.
export function maskEmail(email) {
  const s = String(email || '');
  const at = s.lastIndexOf('@');
  if (at < 1) return '•••';
  return `${s[0]}•••${s.slice(at)}`;
}

export function when(iso, timeZone) {
  try {
    return new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'short', timeZone: timeZone || 'UTC' }).format(new Date(iso));
  } catch {
    return new Date(iso).toUTCString();
  }
}

export const TEMPLATES = Object.freeze({
  email_code: {
    kind: 'email_code',
    // Confirming an address names no business: until then its name is only what the sign-up form was given.
    subject: (ctx) => (ctx.params.purpose === 'verify_email' ? 'Confirm your email address'
      : ctx.brand?.name ? `Your code for ${ctx.brand.name}` : 'Your 6-digit code'),
    heading: () => 'Your 6-digit code',
    blocks: (ctx) => [
      hello(ctx),
      { p: ctx.params.purpose === 'verify_email' ? 'Type this code to confirm your email address:' : 'Type this code to carry on:' },
      { code: ctx.params.code },
      { p: 'It works for 10 minutes. Only the newest code works.' },
      { small: "If you didn't ask for this, you can ignore this email. Nobody can get into the account with this code alone." },
    ],
  },
  password_reset: {
    kind: 'password_reset',
    subject: (ctx) => `Choose a new password for ${biz(ctx)}`,
    heading: () => 'Choose a new password',
    blocks: (ctx) => [
      hello(ctx),
      { p: `Someone asked to change the password for your ${biz(ctx)} account. If it was you, tap the button to choose a new password.` },
      { button: { text: 'Choose a new password', url: link(ctx, `/reset#t=${ctx.params.token}`) } },
      { p: 'The link works once, for 30 minutes.' },
      { small: "If it wasn't you, you can ignore this email. Your password stays the same." },
    ],
  },
  signup_attempt: {
    kind: 'signup_attempt',
    subject: () => 'Someone tried to start a business with your email',
    heading: () => 'Someone tried to start a business with your email',
    blocks: (ctx) => [
      hello(ctx),
      { p: 'Someone tried to start a business with this email. If it was you, sign in, or use Open another account.' },
      { button: { text: 'Sign in', url: link(ctx, ctx.brand?.signinLink ? `/s/${ctx.brand.signinLink}` : '/sign-in') } },
      { p: `This email already belongs to your ${biz(ctx)} account. To start another business, use Open another account with a different email.` },
      { p: `Forgot your password? Choose a new one here: ${link(ctx, '/reset')}` },
      { small: "If it wasn't you, you can ignore this email. Nothing was changed." },
    ],
  },
  new_device: {
    kind: 'security_notice',
    subject: (ctx) => `New sign-in to your ${biz(ctx)} account`,
    heading: () => 'New sign-in',
    blocks: (ctx) => [
      hello(ctx),
      { p: `Someone signed in to your ${biz(ctx)} account from ${ctx.params.device || 'a new device'} on ${when(ctx.params.at, ctx.timeZone)}.` },
      { p: "If it was you, there's nothing to do." },
      { p: "If it wasn't you, choose a new password now. That signs everyone else out." },
      { button: { text: 'Choose a new password', url: link(ctx, '/reset') } },
    ],
  },
  password_changed: {
    kind: 'security_notice',
    subject: (ctx) => `Your ${biz(ctx)} password was changed`,
    heading: () => 'Your password was changed',
    blocks: (ctx) => [
      hello(ctx),
      { p: `The password for your ${biz(ctx)} account was changed on ${when(ctx.params.at, ctx.timeZone)}. You've been signed out on your other devices.` },
      { p: "If it wasn't you, choose a new password now and tell your business's owner." },
      { button: { text: 'Choose a new password', url: link(ctx, '/reset') } },
    ],
  },
  email_change_requested: {
    kind: 'security_notice',
    subject: (ctx) => `Your ${biz(ctx)} email is being changed`,
    heading: () => 'Your email is being changed',
    blocks: (ctx) => [
      hello(ctx),
      { p: `Someone asked to change the email for your ${biz(ctx)} account to ${ctx.params.newEmailMasked}. If it was you, open the link we sent to the new address. It works for 30 minutes.` },
      { p: "If it wasn't you, choose a new password now and tell your business's owner. Until the link is opened, nothing changes." },
      { button: { text: 'Choose a new password', url: link(ctx, '/reset') } },
    ],
  },
  email_change_link: {
    kind: 'security_notice',
    subject: (ctx) => `Confirm your new email for ${biz(ctx)}`,
    heading: () => 'Confirm your new email',
    blocks: (ctx) => [
      hello(ctx),
      { p: `Tap the button to use this address for signing in to your ${biz(ctx)} account.` },
      { button: { text: 'Confirm my new email', url: link(ctx, `/email-change#t=${ctx.params.token}`) } },
      { p: 'The link works once, for 30 minutes. After that, please sign in again with this address.' },
      { small: "If you didn't ask for this, you can ignore this email." },
    ],
  },
  signin_stopped: {
    kind: 'security_notice',
    subject: (ctx) => `Password sign-in is turned off for your ${biz(ctx)} account`,
    heading: () => 'Password sign-in is turned off',
    blocks: (ctx) => [
      hello(ctx),
      { p: `After many wrong passwords, signing in with a password is turned off for your ${biz(ctx)} account, to keep it safe.` },
      { p: 'To turn it back on, choose a new password.' },
      { button: { text: 'Choose a new password', url: link(ctx, '/reset') } },
    ],
  },
  owner_signin_stopped: {
    kind: 'owner_alert',
    subject: (ctx) => `Password sign-in turned off for someone at ${biz(ctx)}`,
    heading: () => 'Password sign-in turned off',
    blocks: (ctx) => [
      hello(ctx),
      { p: `After many wrong passwords, signing in with a password is turned off for ${ctx.params.personName || 'one of your people'}. They can turn it back on by choosing a new password.` },
      { p: 'If they did not expect this, someone may be trying to guess their password.' },
    ],
  },
});

// One email, ready for the mail port: { from, subject, text, html, kind, wire: { from, subject } }. from and subject are
// the readable values (for an adapter that hands them to a mail provider's API, which encodes them); wire holds the
// same two as header values for an adapter that writes the message itself: RFC 2047 encoded when not plain ASCII
// (PHASE-1-BRIEF.md §7.11; finding WEB-09). ctx as above; site: { appName, origin, mailFromDomain }. The mail sender
// calls this at send time; the unit tests call it directly.
export function composeEmail(template, ctx, { appName, origin, mailFromDomain }) {
  const tpl = TEMPLATES[template];
  if (!tpl) throw new Error('unknown template');
  const c = { ...ctx, origin };
  const { text, html } = renderEmail({ brand: c.brand, appName, origin, heading: tpl.heading(c), blocks: tpl.blocks(c) });
  const subject = cleanHeader(tpl.subject(c), 200);
  return {
    from: fromAddress(c.brand?.name, mailFromDomain), subject, text, html, kind: tpl.kind,
    wire: { from: wireFrom(c.brand?.name, mailFromDomain), subject: encodeHeader(subject) },
  };
}
