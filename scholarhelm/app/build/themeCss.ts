// Master fix Checkpoint 3 (Saturday 2 January 2027): Settings > Appearance (Auto, Light, Dark).
//
// The Night styles are written once, as `@media (prefers-color-scheme: dark) { ... }` blocks in
// src/styles.css. This build step makes each block follow the owner's Appearance choice as well as the
// phone, with no copied styles in the source:
//   - Auto (no data-theme on <html>): the block applies when the phone is in dark mode, as before.
//   - Dark (data-theme="dark"): the block always applies.
//   - Light (data-theme="light"): the block never applies.
// Every selector in those blocks starts with :root or html (checked here; anything else fails the build).
import postcss, { type AtRule, type ChildNode, type Container, type Rule } from 'postcss';

const DARK = /^\(\s*prefers-color-scheme\s*:\s*dark\s*\)$/;

function scoped(sel: string, extra: string): string {
  const s = sel.trim();
  const m = /^(:root|html)(?![\w-])/.exec(s);
  if (!m) throw new Error(`themeCss: a Night selector must start with :root or html, got "${s}"`);
  return m[1]! + extra + s.slice(m[1]!.length);
}

function scopeRules(node: Container, extra: string): void {
  node.walkRules((r: Rule) => {
    const parent = r.parent as AtRule | undefined;
    if (parent?.type === 'atrule' && /keyframes$/i.test(parent.name)) return;
    r.selectors = r.selectors.map((s) => scoped(s, extra));
  });
}

/** Rewrites the Night blocks of one stylesheet so they follow data-theme on <html> as well as the phone. */
export function themeCss(css: string): string {
  const root = postcss.parse(css);
  root.walkAtRules('media', (at) => {
    if (!DARK.test(at.params.trim()) || (at as AtRule & { _sh?: boolean })._sh) return;
    const forced = postcss.root();
    at.each((child: ChildNode) => { forced.append(child.clone()); });
    scopeRules(at, ':not([data-theme="light"])');
    scopeRules(forced, '[data-theme="dark"]');
    (at as AtRule & { _sh?: boolean })._sh = true;
    at.after(forced.nodes);
  });
  return root.toString();
}
