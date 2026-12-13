// Business slugs and sign-in links (PHASE-1-BRIEF.md §3). The slug is the name in lower-case letters, digits and
// dashes (at most 40 characters); the sign-in link adds a dash and 10 random Crockford base32 characters, which is
// what makes it unguessable (50 bits). Both match the database CHECKs on crm.tenants.
import { crockford } from '../ports/ids.js';

export const SLUG = /^(?=.{1,40}$)[a-z0-9]+(-[a-z0-9]+)*$/;   // the database CHECK on crm.tenants.slug
export const SIGNIN_LINK = /^[a-z0-9-]{1,40}-[0-9a-hjkmnp-tv-z]{10}$/;

export function slugify(name) {
  const s = String(name ?? '')
    .normalize('NFKD').replace(/[̀-ͯ]/g, '')   // é → e
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40)
    .replace(/-+$/g, '');
  return s || 'business';
}

export function newSigninLink(slug, random = crockford) {
  if (!SLUG.test(slug)) throw new Error('bad slug');
  const link = `${slug}-${random(10)}`;
  if (!SIGNIN_LINK.test(link)) throw new Error('bad sign-in link');
  return link;
}
