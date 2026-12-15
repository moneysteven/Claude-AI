// What the AI assistant uses each month, so the owners can see roughly what
// the AI account will cost before the bill arrives, and a record of the AI
// account running out of credit, so they know when it needs topping up.
//
// The cost here is an estimate from the CRM's own count of tokens (the
// pieces of text and images Claude reads and writes). The Claude Console's
// billing page shows the real figure.

const db = require("../db");
const time = require("../time");

// US dollars per million tokens, from Anthropic's price list (December 2026).
// cacheWrite is the 5-minute cache, 1.25 times the input price.
const PRICES = {
  "claude-opus-5-5": { input: 4, output: 20, cacheRead: 0.2, cacheWrite: 5 },
  "claude-sonnet-5-5": { input: 2, output: 10, cacheRead: 0.1, cacheWrite: 2.5 },
};
const DEFAULT_PRICE = PRICES["claude-opus-5-5"];
const KEEP_MONTHS = 13;

function priceFor(model) {
  const name = String(model || "");
  const key = Object.keys(PRICES).find((k) => name.startsWith(k));
  return key ? PRICES[key] : DEFAULT_PRICE;
}

function costOf(u, model) {
  const p = priceFor(model);
  const cost =
    ((Number(u.input_tokens) || 0) * p.input +
      (Number(u.output_tokens) || 0) * p.output +
      (Number(u.cache_read_input_tokens) || 0) * p.cacheRead +
      (Number(u.cache_creation_input_tokens) || 0) * p.cacheWrite) /
    1e6;
  return Math.round(cost * 1e6) / 1e6;
}

function months() {
  return db.meta.get("aiSpend") || {};
}

function save(all) {
  const keys = Object.keys(all).sort();
  for (const k of keys.slice(0, Math.max(0, keys.length - KEEP_MONTHS))) delete all[k];
  db.meta.set("aiSpend", all);
}

function bump(fields) {
  const all = months();
  const key = time.monthKey(time.today());
  const m = all[key] || { questions: 0, photos: 0, calls: 0, input: 0, output: 0, cacheRead: 0, cacheWrite: 0, cost: 0 };
  for (const [k, v] of Object.entries(fields)) m[k] = Math.round(((m[k] || 0) + v) * 1e6) / 1e6;
  all[key] = m;
  save(all);
}

// Everything spent since the CRM started counting, in US dollars. Kept
// apart from the monthly figures (which only go back 13 months) so the
// prepaid credit tracker on Services & billing can subtract from it.
function totalSpent() {
  return Number(db.meta.get("aiSpendTotal")) || 0;
}

// A person sent a message (with this many photos or PDFs attached).
function question(files) {
  bump({ questions: 1, photos: Number(files) || 0 });
}

// One reply from Claude: its usage block, as the API returns it.
function reply(response) {
  const u = (response && response.usage) || {};
  const cost = costOf(u, response && response.model);
  bump({
    calls: 1,
    input: Number(u.input_tokens) || 0,
    output: Number(u.output_tokens) || 0,
    cacheRead: Number(u.cache_read_input_tokens) || 0,
    cacheWrite: Number(u.cache_creation_input_tokens) || 0,
    cost,
  });
  db.meta.set("aiSpendTotal", Math.round((totalSpent() + cost) * 1e6) / 1e6);
  if (problem()) clearProblem();
}

function month(key) {
  return months()[key] || null;
}

// ---------- running out of credit ----------

// The API answers 402 (billing_error) when the account has no credit left
// or has hit the spend limit set in the Console; older accounts can see a
// 400 that says the credit balance is too low.
function isBillingError(err) {
  if (!err) return false;
  if (err.status === 402) return true;
  const type = err.type || (err.error && err.error.error && err.error.error.type) || "";
  if (type === "billing_error") return true;
  return /credit balance|billing|spend(ing)? limit|usage limit/i.test(String(err.message || ""));
}

function problem() {
  return db.meta.get("aiBillingProblem") || null;
}

function clearProblem() {
  db.meta.set("aiBillingProblem", null);
}

// Remembers the problem and emails the owners, at most once a day.
function noteBillingError(err) {
  const p = problem();
  const now = new Date().toISOString();
  const emailDue = !p || !p.emailedAt || Date.now() - Date.parse(p.emailedAt) > 24 * 3600 * 1000;
  db.meta.set("aiBillingProblem", { since: (p && p.since) || now, lastAt: now, emailedAt: emailDue ? now : p.emailedAt, message: String(err && err.message ? err.message : "").slice(0, 300) });
  if (!emailDue) return;
  const { notifyOwners } = require("../reminders");
  notifyOwners(
    "The AI assistant needs its account topped up",
    "The AI assistant (questions and reading photos) has stopped because the company's AI account is out of credit or has reached its monthly spend limit. Everything else in the CRM works as normal.\n\nTo fix it, an owner signs in to the Claude Console (platform.claude.com), opens Settings → Billing and buys more credit, or raises the limit under Settings → Limits. The assistant starts working again straight away.",
    { path: "/billing", label: "Services & billing" }
  ).catch(() => {});
}

module.exports = { question, reply, month, months, totalSpent, costOf, priceFor, isBillingError, noteBillingError, problem, clearProblem, PRICES };
