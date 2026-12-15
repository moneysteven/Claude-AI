// @vitest-environment node
// Security v3, feature 3: the security policy allows Cloudflare Turnstile's
// script and frame, and nothing broader, only when a site key is set.
import { describe, expect, it } from 'vitest';
import { contentSecurityPolicy } from '../../vite.config';

describe('robot check (Turnstile) security policy', () => {
  it('the security policy adds challenges.cloudflare.com to scripts and frames only when a site key is set', () => {
    const off = contentSecurityPolicy('https://x.supabase.co', true);
    expect(off).not.toContain('cloudflare');
    const on = contentSecurityPolicy('https://x.supabase.co', true, true, true);
    expect(on).toContain("script-src 'self' https://challenges.cloudflare.com;");
    expect(on).toContain('frame-src https://challenges.cloudflare.com;');
    expect(on.match(/cloudflare/g)).toHaveLength(2);
    expect(on).not.toMatch(/\*|unsafe/);
  });
});
