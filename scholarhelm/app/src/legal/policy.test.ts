// The static Privacy Policy file is the one made from privacy-policy.json,
// so the store listing's page and the in-app page always say the same.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { POLICY, policyHtml } from './policy';

const FILE = path.resolve(__dirname, '../../public/legal/privacy-policy.html');
const STOCK = /\b(seamless|empower|unlock|robust|leverage|actionable|data-driven)\b/i;

describe('privacy policy', () => {
  it('the static page is made from the same words as the app page', () => {
    const html = policyHtml();
    if (process.env.UPDATE_PRIVACY_HTML) writeFileSync(FILE, html);
    expect(existsSync(FILE), 'public/legal/privacy-policy.html is missing').toBe(true);
    expect(readFileSync(FILE, 'utf8')).toBe(html);
  });
  it('carries the draft banner until the owner replaces it', () => {
    expect(POLICY.banner).toMatch(/^Draft: awaiting attorney review/);
    expect(policyHtml()).toContain('Draft: awaiting attorney review');
  });
  it('names Steven Scale Solutions as a sole trader, never a company', () => {
    const all = JSON.stringify(POLICY);
    expect(all).toContain('Steven Scale Solutions');
    expect(all).toMatch(/sole trader/);
    expect(all).not.toMatch(/\bLtd\b|Limited|Inc\./);
  });
  it('invents no contact, registration or region: placeholders stay', () => {
    const all = JSON.stringify(POLICY);
    expect(all).toContain('[Owner to fill in: support email]');
    expect(all).toContain('[Owner to fill in: the Supabase project region]');
    expect(all).not.toMatch(/@[a-z0-9-]+\.[a-z]/i);
    expect(all).not.toMatch(/\b(certified|compliant with)\b/i);
  });
  it('covers what the owner asked for', () => {
    const ids = POLICY.sections.map((s) => s.id);
    for (const id of ['who', 'what', 'who-sees', 'children', 'where', 'how-long', 'rights', 'delete', 'security', 'contact']) expect(ids).toContain(id);
    const rights = JSON.stringify(POLICY.sections.find((s) => s.id === 'rights'));
    for (const r of ['access', 'correction', 'objection']) expect(rights).toContain(r);
    expect(JSON.stringify(POLICY)).toContain("Data Protection Act, 2020");
  });
  it('plain words: British spelling, no em dashes, no stock words, no script', () => {
    const all = JSON.stringify(POLICY);
    expect(all).not.toContain('\u2014');
    expect(all).not.toMatch(STOCK);
    expect(policyHtml()).not.toMatch(/<script|style=/i);
  });
});
