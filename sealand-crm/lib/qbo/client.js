// Connection to QuickBooks Online: signing in to Intuit (OAuth 2.0), keeping
// the access tokens fresh, and calling the QuickBooks Accounting API.
//
// The owner connects once from "QuickBooks & data". Intuit then gives the CRM
// a refresh token (valid about 100 days, renewed on every use) that the CRM
// keeps encrypted in its data folder. Nobody's QuickBooks password is ever
// seen or stored by the CRM.
//
// Setup needs an app on developer.intuit.com (free): its Client ID and
// Client Secret go in .env as QBO_CLIENT_ID and QBO_CLIENT_SECRET.

const crypto = require("crypto");
const db = require("../db");

const MINOR_VERSION = 75;

function env(name, fallback = "") {
  return String(process.env[name] || fallback).trim();
}

function sandbox() {
  return env("QBO_ENVIRONMENT").toLowerCase() === "sandbox";
}

const urls = () => ({
  authorize: env("QBO_AUTH_URL", "https://appcenter.intuit.com/connect/oauth2"),
  token: env("QBO_TOKEN_URL", "https://oauth.platform.intuit.com/oauth2/v1/tokens/bearer"),
  revoke: env("QBO_REVOKE_URL", "https://developer.api.intuit.com/v2/oauth2/tokens/revoke"),
  api: env("QBO_API_BASE", sandbox() ? "https://sandbox-quickbooks.api.intuit.com" : "https://quickbooks.api.intuit.com"),
});

function configured() {
  return Boolean(env("QBO_CLIENT_ID") && env("QBO_CLIENT_SECRET"));
}

// ---------- stored connection (meta "qbo") ----------

function state() {
  return db.meta.get("qbo") || {};
}

function save(changes) {
  const next = { ...state(), ...changes };
  db.meta.set("qbo", next);
  return next;
}

function connected() {
  const s = state();
  return Boolean(configured() && s.realmId && s.tokens && !s.needsReconnect);
}

// Tokens are encrypted with a key from QBO_TOKEN_KEY (or derived from
// SESSION_SECRET), so a copy of the data folder alone can't reach QuickBooks.
function key() {
  const secret = env("QBO_TOKEN_KEY") || `${env("SESSION_SECRET", "dev-only-secret")}:quickbooks-tokens`;
  return crypto.createHash("sha256").update(secret).digest();
}

function seal(obj) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key(), iv);
  const data = Buffer.concat([cipher.update(JSON.stringify(obj), "utf8"), cipher.final()]);
  return { iv: iv.toString("base64"), tag: cipher.getAuthTag().toString("base64"), data: data.toString("base64") };
}

function unseal(box) {
  if (!box || !box.data) return null;
  try {
    const decipher = crypto.createDecipheriv("aes-256-gcm", key(), Buffer.from(box.iv, "base64"));
    decipher.setAuthTag(Buffer.from(box.tag, "base64"));
    const text = Buffer.concat([decipher.update(Buffer.from(box.data, "base64")), decipher.final()]).toString("utf8");
    return JSON.parse(text);
  } catch {
    return null; // key changed: the owner has to connect again
  }
}

// ---------- OAuth ----------

function authorizeUrl(redirectUri, stateToken) {
  const params = new URLSearchParams({
    client_id: env("QBO_CLIENT_ID"),
    response_type: "code",
    scope: "com.intuit.quickbooks.accounting",
    redirect_uri: redirectUri,
    state: stateToken,
  });
  return `${urls().authorize}?${params}`;
}

function basicAuth() {
  return "Basic " + Buffer.from(`${env("QBO_CLIENT_ID")}:${env("QBO_CLIENT_SECRET")}`).toString("base64");
}

async function tokenRequest(form) {
  const res = await fetch(urls().token, {
    method: "POST",
    headers: { Authorization: basicAuth(), Accept: "application/json", "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams(form),
    signal: AbortSignal.timeout(30000),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok || !body.access_token) {
    const err = new Error(body.error_description || body.error || `Intuit sign-in failed (${res.status})`);
    err.code = body.error || `http_${res.status}`;
    throw err;
  }
  return body;
}

function storeTokens(body) {
  const now = Date.now();
  const tokens = {
    access: body.access_token,
    refresh: body.refresh_token,
    accessExpires: now + (Number(body.expires_in) || 3600) * 1000,
    refreshExpires: now + (Number(body.x_refresh_token_expires_in) || 100 * 86400) * 1000,
  };
  save({ tokens: seal(tokens), refreshExpiresAt: new Date(tokens.refreshExpires).toISOString(), needsReconnect: false });
  return tokens;
}

async function exchangeCode(code, redirectUri, realmId) {
  const body = await tokenRequest({ grant_type: "authorization_code", code, redirect_uri: redirectUri });
  save({ realmId: String(realmId), environment: sandbox() ? "sandbox" : "production" });
  storeTokens(body);
}

let refreshing = null;

async function accessToken() {
  const s = state();
  const tokens = unseal(s.tokens);
  if (!tokens) {
    save({ needsReconnect: true, lastError: "The saved QuickBooks connection can't be read any more. Connect QuickBooks again." });
    throw Object.assign(new Error("QuickBooks needs to be connected again."), { reconnect: true });
  }
  if (tokens.accessExpires - Date.now() > 5 * 60 * 1000) return tokens.access;
  // One refresh at a time: Intuit replaces the refresh token on each use.
  if (!refreshing) {
    refreshing = tokenRequest({ grant_type: "refresh_token", refresh_token: tokens.refresh })
      .then((body) => storeTokens(body).access)
      .catch((err) => {
        if (err.code === "invalid_grant") {
          save({ needsReconnect: true, lastError: "QuickBooks ended the connection (it expires after about 100 days without use, or was disconnected in QuickBooks). Connect again." });
          err.reconnect = true;
        }
        throw err;
      })
      .finally(() => {
        refreshing = null;
      });
  }
  return refreshing;
}

async function disconnect() {
  const tokens = unseal(state().tokens);
  if (tokens && configured()) {
    try {
      await fetch(urls().revoke, {
        method: "POST",
        headers: { Authorization: basicAuth(), Accept: "application/json", "Content-Type": "application/json" },
        body: JSON.stringify({ token: tokens.refresh }),
        signal: AbortSignal.timeout(15000),
      });
    } catch (err) {
      console.error("[qbo] Could not tell Intuit about the disconnect:", err.message);
    }
  }
  const s = state();
  db.meta.set("qbo", { items: s.items || [], disconnectedAt: new Date().toISOString(), lastCompanyName: s.companyName || s.lastCompanyName || "" });
}

// ---------- API ----------

class QboError extends Error {
  constructor(message, { status, code, detail, retry } = {}) {
    super(message);
    this.status = status;
    this.code = code;
    this.detail = detail;
    this.retry = retry; // worth trying again later (network, rate limit, Intuit outage)
  }
}

// An access token QuickBooks no longer accepts is replaced once before
// giving up (it can be cut short, for example when Intuit rotates keys).
function forgetAccessToken() {
  const tokens = unseal(state().tokens);
  if (tokens) save({ tokens: seal({ ...tokens, accessExpires: 0 }) });
}

async function request(method, path, opts = {}, retried = false) {
  const { query = {}, body } = opts;
  const { realmId } = state();
  if (!realmId) throw new QboError("QuickBooks isn't connected.", { code: "not_connected" });
  const token = await accessToken();
  const params = new URLSearchParams({ ...query, minorversion: String(MINOR_VERSION) });
  const url = `${urls().api}/v3/company/${encodeURIComponent(realmId)}${path}?${params}`;
  let res;
  try {
    res = await fetch(url, {
      method,
      headers: { Authorization: `Bearer ${token}`, Accept: "application/json", ...(body ? { "Content-Type": "application/json" } : {}) },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(60000),
    });
  } catch (err) {
    throw new QboError(`Couldn't reach QuickBooks (${err.message}).`, { retry: true, code: "network" });
  }
  const data = await res.json().catch(() => ({}));
  if (res.ok && !data.Fault) return data;

  if (res.status === 401 && !retried) {
    forgetAccessToken();
    return request(method, path, opts, true);
  }
  const fault = (data.Fault && data.Fault.Error && data.Fault.Error[0]) || {};
  const message = fault.Message || `QuickBooks answered ${res.status}`;
  if (res.status === 401) {
    save({ needsReconnect: true, lastError: "QuickBooks refused the CRM's access. Connect again." });
    throw new QboError("QuickBooks refused the CRM's access. Connect again.", { status: 401, code: "auth" });
  }
  throw new QboError(fault.Detail ? `${message}: ${fault.Detail}` : message, {
    status: res.status,
    code: String(fault.code || ""),
    detail: fault.Detail || "",
    retry: res.status === 429 || res.status >= 500,
  });
}

// QuickBooks' query language: values in single quotes, quotes escaped.
function quote(value) {
  return `'${String(value).replace(/\\/g, "\\\\").replace(/'/g, "\\'")}'`;
}

async function query(sql) {
  const data = await request("GET", "/query", { query: { query: sql } });
  return data.QueryResponse || {};
}

// Every row of a query, 1000 at a time.
async function queryAll(entity, where = "", max = 20000) {
  const rows = [];
  for (let start = 1; rows.length < max; start += 1000) {
    const res = await query(`select * from ${entity}${where ? ` where ${where}` : ""} startposition ${start} maxresults 1000`);
    const page = res[entity] || [];
    rows.push(...page);
    if (page.length < 1000) break;
  }
  return rows;
}

async function create(entity, body) {
  const data = await request("POST", `/${entity.toLowerCase()}`, { body });
  return data[entity];
}

async function read(entity, id) {
  const data = await request("GET", `/${entity.toLowerCase()}/${encodeURIComponent(id)}`);
  return data[entity];
}

// Changes since a moment (at most 30 days ago), deletions included.
async function changes(entities, since) {
  const data = await request("GET", "/cdc", { query: { entities: entities.join(","), changedSince: since } });
  const out = {};
  for (const block of (data.CDCResponse && data.CDCResponse[0] && data.CDCResponse[0].QueryResponse) || []) {
    for (const [name, rows] of Object.entries(block)) {
      if (Array.isArray(rows)) out[name] = (out[name] || []).concat(rows);
    }
  }
  return out;
}

async function companyName() {
  const { realmId } = state();
  try {
    const info = await read("CompanyInfo", realmId);
    return (info && (info.CompanyName || info.LegalName)) || "";
  } catch {
    return "";
  }
}

module.exports = {
  configured,
  connected,
  state,
  save,
  sandbox,
  authorizeUrl,
  exchangeCode,
  disconnect,
  request,
  query,
  queryAll,
  create,
  read,
  changes,
  quote,
  companyName,
  QboError,
  // for tests
  _seal: seal,
  _unseal: unseal,
};
