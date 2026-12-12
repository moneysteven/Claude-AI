// Client IP handling (docs/DESIGN.md section 9.6). Pure functions, no runtime APIs.
//
// The entry point for each host takes the client IP from a source the host's edge sets itself:
//   - Cloudflare Workers: CF-Connecting-IP (Cloudflare overwrites it on every request).
//   - Supabase Edge Functions: the RIGHT-most public X-Forwarded-For entry, by default. Every proxy APPENDS
//     the address it saw, so the left-most entries are whatever the client wrote and are never trusted.
//     CLIENT_IP_SOURCE and TRUSTED_PROXY_HOPS adjust this once the sandbox check in the README has shown
//     which headers the platform really sets.
//   - Node (local only): the socket address.
// Anything that is not a well-formed IPv4 or IPv6 address becomes "unknown".

const V4_PART = /^(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)$/;

/** Parses an IPv4 address into 4 numbers, or null. Leading zeros are refused (they are ambiguous). */
export function parseIpv4(s) {
  if (typeof s !== "string" || s.length > 15) return null;
  const parts = s.split(".");
  if (parts.length !== 4 || !parts.every((p) => V4_PART.test(p))) return null;
  return parts.map(Number);
}

/** Parses an IPv6 address (with "::" and an optional dotted IPv4 tail) into 8 numbers, or null. */
export function parseIpv6(s) {
  if (typeof s !== "string" || s.length < 2 || s.length > 45 || !/^[0-9A-Fa-f:.]+$/.test(s)) return null;
  let tail = [];
  let head = s;
  const lastColon = s.lastIndexOf(":");
  if (s.includes(".")) {
    const v4 = parseIpv4(s.slice(lastColon + 1));
    if (!v4) return null;
    tail = [(v4[0] << 8) | v4[1], (v4[2] << 8) | v4[3]];
    head = s.slice(0, lastColon + 1);
    // "::ffff:1.2.3.4" keeps its "::"; "64:ff9b:0:0:0:0:1.2.3.4" loses the trailing ":".
    if (!head.endsWith("::")) head = head.slice(0, -1);
  }
  const doubles = head.split("::");
  if (doubles.length > 2) return null;
  const hex = (part) => (part === "" ? [] : part.split(":"));
  const left = hex(doubles[0]);
  const right = doubles.length === 2 ? hex(doubles[1]) : [];
  const groups = [...left, ...right];
  if (!groups.every((g) => /^[0-9A-Fa-f]{1,4}$/.test(g))) return null;
  const total = groups.length + tail.length;
  if (doubles.length === 1 && total !== 8) return null;
  if (doubles.length === 2 && total > 7) return null;
  const fill = 8 - total;
  const nums = [...left.map((g) => parseInt(g, 16)), ...Array(doubles.length === 2 ? fill : 0).fill(0), ...right.map((g) => parseInt(g, 16)), ...tail];
  return nums.length === 8 ? nums : null;
}

/** "a.b.c.d" or the canonical lower-case IPv6 form, or null when the text is not an IP address. */
export function normaliseIp(s) {
  if (typeof s !== "string") return null;
  const t = s.trim();
  const v4 = parseIpv4(t);
  if (v4) return v4.join(".");
  const v6 = parseIpv6(t);
  if (!v6) return null;
  // An IPv4-mapped IPv6 address is the IPv4 address.
  if (v6.slice(0, 5).every((n) => n === 0) && v6[5] === 0xffff) return [v6[6] >> 8, v6[6] & 255, v6[7] >> 8, v6[7] & 255].join(".");
  return v6.map((n) => n.toString(16)).join(":");
}

/** True for addresses a client on the internet cannot have: private, loopback, link-local, CGNAT, ULA, etc. */
export function isInternalIp(ip) {
  const v4 = parseIpv4(ip);
  if (v4) {
    const [a, b] = v4;
    return a === 10 || a === 127 || a === 0 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) ||
      (a === 169 && b === 254) || (a === 100 && b >= 64 && b <= 127) || a >= 224;
  }
  const v6 = parseIpv6(ip);
  if (!v6) return true;
  if (v6.every((n) => n === 0)) return true; // ::
  if (v6.slice(0, 7).every((n) => n === 0) && v6[7] === 1) return true; // ::1
  if ((v6[0] & 0xfe00) === 0xfc00) return true; // fc00::/7 unique local
  if ((v6[0] & 0xffc0) === 0xfe80) return true; // fe80::/10 link-local
  if ((v6[0] & 0xff00) === 0xff00) return true; // multicast
  return false;
}

/**
 * The client IP from an X-Forwarded-For value: the right-most entry that is a public address, after
 * skipping `trustedHops` entries that the operator's own proxies append. Never the left-most entry,
 * which the client can write itself. Returns "unknown" when nothing usable is there.
 */
export function clientIpFromForwardedFor(value, trustedHops = 0) {
  if (typeof value !== "string" || !value || value.length > 2048) return "unknown";
  const entries = value.split(",").map((e) => e.trim()).filter(Boolean).slice(-20);
  let skip = trustedHops;
  for (let i = entries.length - 1; i >= 0; i--) {
    const ip = normaliseIp(entries[i]);
    if (!ip) return "unknown"; // a malformed entry to the right of the client means the header is not trustworthy
    if (skip > 0) {
      skip--;
      continue;
    }
    if (isInternalIp(ip)) continue;
    return ip;
  }
  return "unknown";
}

/**
 * The key per-IP limits count against. IPv6 clients usually hold a whole /64, so they are counted per
 * /64; otherwise rotating through one's own addresses would sidestep every per-IP limit.
 */
export function ipRateKey(ip) {
  const n = normaliseIp(ip);
  if (!n) return "unknown";
  if (n.includes(":")) return `${parseIpv6(n).slice(0, 4).map((x) => x.toString(16)).join(":")}::/64`;
  return n;
}
