// Default AuthVerifier: verifies the sign-in provider's access token with WebCrypto only
// (docs/DESIGN.md section 7.2).
//   verify(authorizationHeader) -> { userId, aal, sessionId, authTime }   or throws AuthError
// Checks: Bearer format and size, alg allow-list per mode (no "none", no HS/RS confusion), signature,
// iss exact, aud contains, exp/nbf/iat with 30 s skew, exp - iat <= 1 h, sub is a UUID,
// role is "authenticated" (a Supabase anon key is itself a JWT with role "anon": it never passes), and
// the user is not a Supabase anonymous user (is_anonymous: true carries role "authenticated" too).
// sessionId (Supabase's session_id) lets the app check that the session was not signed out or revoked;
// authTime is when the user last really signed in (from amr), for the fresh sign-in money routes need.

import { base64UrlToBytes, utf8 } from "../crypto.js";
import { UUID_RE } from "../validate.js";

export class AuthError extends Error {
  constructor(reason) {
    super(reason);
    this.name = "AuthError";
    this.reason = reason;
  }
}

const MAX_TOKEN = 8192;
const SKEW_S = 30;
// Supabase's default access-token lifetime. A stolen token is useful for at most this long.
const MAX_LIFETIME_S = 3600;
// amr methods that are not a sign-in by the person (a refresh, or an anonymous identity).
const NOT_A_SIGN_IN = new Set(["token_refresh", "anonymous"]);
const JWKS_TTL_MS = 10 * 60 * 1000;
const JWKS_REFETCH_MIN_MS = 60 * 1000;
const JWKS_MAX_KEYS = 10;
const JWKS_MAX_BYTES = 64 * 1024;

const TOKEN_RE = /^Bearer ([A-Za-z0-9_-]{2,4096}\.[A-Za-z0-9_-]{2,4096}\.[A-Za-z0-9_-]{2,4096})$/;

/**
 * When the person last really signed in, in seconds: the newest amr entry that is a sign-in (Supabase
 * lists each method with its timestamp), else the OIDC auth_time claim, else null. A time in the future
 * (beyond the skew) is ignored.
 */
function authTimeOf(claims, now) {
  let best = null;
  if (Array.isArray(claims.amr)) {
    for (const entry of claims.amr.slice(0, 20)) {
      if (!entry || typeof entry !== "object" || typeof entry.method !== "string" || NOT_A_SIGN_IN.has(entry.method)) continue;
      const t = entry.timestamp;
      if (typeof t === "number" && Number.isFinite(t) && t <= now + SKEW_S && (best === null || t > best)) best = t;
    }
  }
  if (best === null && typeof claims.auth_time === "number" && Number.isFinite(claims.auth_time) && claims.auth_time <= now + SKEW_S) {
    best = claims.auth_time;
  }
  return best;
}

function decodeJsonPart(part) {
  const bytes = base64UrlToBytes(part);
  if (!bytes) throw new AuthError("malformed");
  try {
    const value = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
    if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error();
    return value;
  } catch {
    throw new AuthError("malformed");
  }
}

const ALGS = {
  ES256: {
    kty: "EC",
    import: (jwk) =>
      crypto.subtle.importKey("jwk", { kty: "EC", crv: "P-256", x: jwk.x, y: jwk.y, ext: true }, { name: "ECDSA", namedCurve: "P-256" }, false, ["verify"]),
    verify: (key, sig, data) => crypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, key, sig, data),
    sigLength: 64,
  },
  RS256: {
    kty: "RSA",
    import: (jwk) =>
      crypto.subtle.importKey("jwk", { kty: "RSA", n: jwk.n, e: jwk.e, ext: true }, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]),
    verify: (key, sig, data) => crypto.subtle.verify({ name: "RSASSA-PKCS1-v1_5" }, key, sig, data),
  },
};

/**
 * @param {{
 *   mode: "jwks"|"hs256", issuer: string, audience: string, jwksUrl?: string, jwtSecret?: string,
 *   clock: { now(): number }, fetchFn?: typeof fetch, logger?: any
 * }} opts
 */
export function createJwtVerifier(opts) {
  const { mode, issuer, audience, jwksUrl, jwtSecret, clock, logger } = opts;
  const fetchFn = opts.fetchFn || ((...a) => fetch(...a));
  if (mode !== "jwks" && mode !== "hs256") throw new Error("auth mode");

  let hmacKeyPromise = null;
  const hmacKey = () => {
    if (!hmacKeyPromise) {
      hmacKeyPromise = crypto.subtle.importKey("raw", utf8(jwtSecret), { name: "HMAC", hash: "SHA-256" }, false, ["verify"]);
    }
    return hmacKeyPromise;
  };

  // JWKS cache: kid -> { alg, key }
  let jwks = { keys: new Map(), fetchedAt: -Infinity };
  let lastFetchAttempt = -Infinity;
  let inflight = null;

  async function fetchJwks() {
    const u = new URL(jwksUrl);
    if (u.protocol !== "https:" || u.host !== new URL(issuer).host) throw new AuthError("jwks_url");
    const res = await fetchFn(u.href, {
      method: "GET",
      headers: { Accept: "application/json" },
      redirect: "manual",
      signal: AbortSignal.timeout(3000),
    });
    if (res.status !== 200) throw new AuthError("jwks_unavailable");
    const text = await res.text();
    if (text.length > JWKS_MAX_BYTES) throw new AuthError("jwks_too_large");
    const doc = JSON.parse(text);
    const keys = new Map();
    for (const jwk of Array.isArray(doc.keys) ? doc.keys.slice(0, JWKS_MAX_KEYS) : []) {
      if (!jwk || typeof jwk.kid !== "string" || jwk.kid.length > 256) continue;
      if (jwk.use !== undefined && jwk.use !== "sig") continue;
      const alg = jwk.alg || (jwk.kty === "EC" && jwk.crv === "P-256" ? "ES256" : jwk.kty === "RSA" ? "RS256" : null);
      const spec = ALGS[alg];
      if (!spec || spec.kty !== jwk.kty) continue;
      if (alg === "ES256" && jwk.crv !== "P-256") continue;
      if (alg === "RS256") {
        const n = base64UrlToBytes(jwk.n || "");
        if (!n || n.length < 256) continue; // RSA keys under 2048 bits are refused
      }
      try {
        keys.set(jwk.kid, { alg, key: await spec.import(jwk) });
      } catch {
        // skip unusable keys
      }
    }
    jwks = { keys, fetchedAt: clock.now() };
  }

  let lastFetchFailed = false;

  async function keyFor(kid, alg) {
    const now = clock.now();
    const fresh = now - jwks.fetchedAt < JWKS_TTL_MS;
    // Refetch when the kid is unknown or the set is stale, but at most once a minute, so a down
    // provider (or a flood of unknown kids) cannot turn every request into an outbound call.
    if ((!fresh || !jwks.keys.has(kid)) && now - lastFetchAttempt >= JWKS_REFETCH_MIN_MS) {
      lastFetchAttempt = now;
      if (!inflight) inflight = fetchJwks().finally(() => (inflight = null));
      try {
        await inflight;
        lastFetchFailed = false;
      } catch (err) {
        lastFetchFailed = true;
        if (logger) logger.warn("auth.jwks_fetch_failed", { err });
      }
    }
    // While the provider is unreachable, the last good key set keeps serving.
    const entry = jwks.keys.get(kid);
    if (!entry) throw new AuthError(lastFetchFailed && jwks.keys.size === 0 ? "jwks_unavailable" : "unknown_kid");
    if (entry.alg !== alg) throw new AuthError("alg_mismatch");
    return entry.key;
  }

  return {
    async verify(authorization) {
      if (typeof authorization !== "string" || authorization.length > MAX_TOKEN + 7) throw new AuthError("missing");
      const m = TOKEN_RE.exec(authorization);
      if (!m) throw new AuthError("missing");
      const token = m[1];
      const [h, p, s] = token.split(".");
      const header = decodeJsonPart(h);
      const alg = header.alg;
      if (typeof alg !== "string" || alg.toLowerCase() === "none") throw new AuthError("alg");
      if (header.crit !== undefined) throw new AuthError("crit");
      if (header.typ !== undefined && String(header.typ).toUpperCase() !== "JWT") throw new AuthError("typ");
      const sig = base64UrlToBytes(s);
      if (!sig || sig.length === 0) throw new AuthError("malformed");
      const data = utf8(`${h}.${p}`);

      let ok = false;
      if (mode === "hs256") {
        if (alg !== "HS256") throw new AuthError("alg");
        ok = await crypto.subtle.verify("HMAC", await hmacKey(), sig, data);
      } else {
        if (alg !== "ES256" && alg !== "RS256") throw new AuthError("alg");
        if (typeof header.kid !== "string" || header.kid.length === 0 || header.kid.length > 256) throw new AuthError("kid");
        if (alg === "ES256" && sig.length !== 64) throw new AuthError("bad_signature");
        const key = await keyFor(header.kid, alg);
        ok = await ALGS[alg].verify(key, sig, data);
      }
      if (!ok) throw new AuthError("bad_signature");

      const claims = decodeJsonPart(p);
      const now = Math.floor(clock.now() / 1000);
      if (claims.iss !== issuer) throw new AuthError("iss");
      const aud = claims.aud;
      const audOk = typeof aud === "string" ? aud === audience : Array.isArray(aud) && aud.includes(audience);
      if (!audOk) throw new AuthError("aud");
      if (typeof claims.exp !== "number" || !Number.isFinite(claims.exp)) throw new AuthError("exp");
      if (claims.exp <= now - SKEW_S) throw new AuthError("expired");
      if (claims.nbf !== undefined && (typeof claims.nbf !== "number" || claims.nbf > now + SKEW_S)) throw new AuthError("nbf");
      if (typeof claims.iat !== "number" || claims.iat > now + SKEW_S) throw new AuthError("iat");
      if (claims.exp - claims.iat > MAX_LIFETIME_S) throw new AuthError("lifetime");
      if (typeof claims.sub !== "string" || !UUID_RE.test(claims.sub)) throw new AuthError("sub");
      if (claims.role !== "authenticated") throw new AuthError("role");
      // Anonymous users can be minted by anyone with one unauthenticated call: never accepted. Any value
      // other than absent or false (a string "true", say) is refused too.
      if (claims.is_anonymous !== undefined && claims.is_anonymous !== false) throw new AuthError("anonymous");
      let sessionId = null;
      if (claims.session_id !== undefined) {
        if (typeof claims.session_id !== "string" || !UUID_RE.test(claims.session_id)) throw new AuthError("session");
        sessionId = claims.session_id.toLowerCase();
      }
      const aal = claims.aal === "aal2" ? "aal2" : "aal1";
      return { userId: claims.sub, aal, sessionId, authTime: authTimeOf(claims, now) };
    },
  };
}
