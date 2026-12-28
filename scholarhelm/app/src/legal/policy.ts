// The Privacy Policy (Checkpoint 7, owner, 28 December 2026: "Add a hosted
// Privacy Policy page/route and link it in the app and store listing").
// One source, privacy-policy.json, for both the in-app page (/privacy-policy,
// screens/legal/PrivacyPolicy.tsx) and the static file the store listings
// link to (public/legal/privacy-policy.html, readable without JavaScript).
// policy.test.ts fails if the static file is not the one made from the JSON;
// to make it again: UPDATE_PRIVACY_HTML=1 npx vitest run src/legal
//
// Draft: awaiting attorney review. Every "[Owner to fill in]" and
// "[Awaiting attorney]" stays until the owner replaces it.
import data from './privacy-policy.json';

export interface PolicySection { id: string; heading: string; paragraphs?: string[]; list?: string[]; after?: string[] }
export interface Policy {
  title: string; app: string; banner: string; draftDate: string; effective: string; path: string; staticPath: string;
  sections: PolicySection[];
}

export const POLICY: Policy = data;

/** A static file next to the page, not an app screen. */
const STYLESHEET = '/legal/privacy-policy.css';

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** The static page: plain HTML and one stylesheet, no script (the app's security policy allows no inline style). */
export function policyHtml(p: Policy = POLICY): string {
  const out: string[] = [];
  const para = (t: string) => out.push(`      <p>${esc(t)}</p>`);
  for (const s of p.sections) {
    out.push(`    <section id="${esc(s.id)}">`, `      <h2>${esc(s.heading)}</h2>`);
    (s.paragraphs ?? []).forEach(para);
    if (s.list?.length) out.push('      <ul>', ...s.list.map((t) => `        <li>${esc(t)}</li>`), '      </ul>');
    (s.after ?? []).forEach(para);
    out.push('    </section>');
  }
  return `<!doctype html>
<html lang="en-JM">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <meta name="robots" content="noindex">
  <title>${esc(p.title)} - ${esc(p.app)}</title>
  <link rel="stylesheet" href="${STYLESHEET}">
</head>
<body>
  <main class="pp">
    <p class="pp-banner" role="note"><strong>${esc(p.banner)}</strong></p>
    <h1>${esc(p.app)} ${esc(p.title)}</h1>
    <p class="pp-dates">${esc(p.draftDate)}. ${esc(p.effective)}.</p>
${out.join('\n')}
    <p class="pp-foot"><a href="/sign-in">Open ${esc(p.app)}</a></p>
  </main>
</body>
</html>
`;
}
