// Security headers on every response, errors and 404s included (PHASE-1-BRIEF.md §7.6), and the per-response CSP
// nonce for the HTML shell. No CORS header is ever sent.
import { randomBytes } from 'node:crypto';

// Everything denied except the camera on this site (Take a photo of a logo). clipboard-write is left at the browser's
// default (this site only) so "Copy link" keeps working; clipboard-read is denied. Only features the browsers know are
// named: Chromium writes an error to the console on every page for each name it does not recognise
// (ambient-light-sensor, battery, bluetooth, document-domain and web-share were removed for that reason; a browser
// that does not know a feature cannot offer it anyway).
export const PERMISSIONS_POLICY = [
  'accelerometer=()', 'autoplay=()', 'browsing-topics=()',
  'camera=(self)', 'clipboard-read=()', 'display-capture=()', 'encrypted-media=()',
  'fullscreen=()', 'gamepad=()', 'geolocation=()', 'gyroscope=()', 'hid=()', 'idle-detection=()',
  'interest-cohort=()', 'local-fonts=()', 'magnetometer=()', 'microphone=()', 'midi=()', 'otp-credentials=()',
  'payment=()', 'picture-in-picture=()', 'publickey-credentials-create=()', 'publickey-credentials-get=()',
  'screen-wake-lock=()', 'serial=()', 'speaker-selection=()', 'storage-access=()', 'usb=()',
  'window-management=()', 'xr-spatial-tracking=()',
].join(', ');

export const BASE_HEADERS = Object.freeze({
  'Strict-Transport-Security': 'max-age=63072000; includeSubDomains; preload',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Resource-Policy': 'same-origin',
  'X-Frame-Options': 'DENY',
  'Permissions-Policy': PERMISSIONS_POLICY,
  'X-Permitted-Cross-Domain-Policies': 'none',
  'Origin-Agent-Cluster': '?1',
});

// For anything that is not the HTML shell (JSON, errors, files): nothing may run or load.
export const LOCKED_CSP = "default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'; sandbox";
// Images (logos, icons): the brief's exact policy for files served by the brand routes.
export const IMAGE_CSP = "sandbox; default-src 'none'";

export function newNonce() {
  return randomBytes(18).toString('base64');
}

export function htmlCsp(nonce) {
  return [
    "default-src 'none'",
    `script-src 'nonce-${nonce}' 'strict-dynamic'`,
    "style-src 'self'",
    "img-src 'self' data: blob:",
    "connect-src 'self'",
    "manifest-src 'self'",
    "font-src 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    "base-uri 'none'",
    "object-src 'none'",
    "require-trusted-types-for 'script'",
    "trusted-types 'none'",
    'report-uri /api/csp-report',
  ].join('; ');
}

// Called first for every request, so every response (whatever happens later) carries these.
export function applyBaseHeaders(res) {
  for (const [k, v] of Object.entries(BASE_HEADERS)) res.setHeader(k, v);
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Content-Security-Policy', LOCKED_CSP);
  res.setHeader('X-CRM-Brand-Version', '0');
}

export function applyHtmlHeaders(res, nonce) {
  res.setHeader('Content-Security-Policy', htmlCsp(nonce));
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
}

// Fills the shell template: the nonce on every <script> tag, the build id in every /v/ path. Nothing else: the
// shell carries no data (PHASE-1-BRIEF.md §5.1).
export function renderShell(template, { nonce, build }) {
  return template.replaceAll('{{NONCE}}', nonce).replaceAll('{{BUILD}}', build);
}
