// The QuickBooks Desktop connection's settings and progress, kept in the
// data folder (meta "qbd"). See lib/qbd/run.js for how the sync works.
//
//   enabled        an owner has set it up
//   username       the name Web Connector signs in with
//   passwordHash   scrypt hash of the Web Connector password (the password
//                  itself is shown to the owner once and never stored)
//   appUrl         the address Web Connector calls (written into the .qwc file)
//   ownerId,fileId GUIDs Web Connector uses to tie the CRM to one company file
//   companyName, productName, companyFile   what QuickBooks reported last time
//   lastContactAt  Web Connector last checked in (even with nothing to do)
//   lastRunAt, lastRun, lastPullAt, lastFullAt, lastError, lastErrorAt
//   marks          per-list "changed since" points, in QuickBooks' own clock
//   items          the products & services list, for invoice lines
//   jobParents     QuickBooks jobs (sub-customers) -> their parent customer

const crypto = require("crypto");
const db = require("../db");
const config = require("../config");

const USERNAME = "sealand-crm";

function state() {
  return db.meta.get("qbd") || {};
}

function save(changes) {
  const next = { ...state(), ...changes };
  db.meta.set("qbd", next);
  return next;
}

function enabled() {
  return Boolean(state().enabled);
}

function guid() {
  const h = crypto.randomBytes(16).toString("hex").toUpperCase();
  return `{${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}}`;
}

// Long and random, so it can't be guessed; typed once into Web Connector.
// No look-alike characters (0/O, 1/l/I), in groups of six.
const ALPHABET = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function makePassword() {
  let out = "";
  for (let i = 0; i < 24; i++) out += ALPHABET[crypto.randomInt(ALPHABET.length)];
  return out.match(/.{6}/g).join("-");
}

function hash(password, salt) {
  return crypto.scryptSync(String(password), salt, 32).toString("hex");
}

function setPassword() {
  const password = makePassword();
  const salt = crypto.randomBytes(16).toString("hex");
  save({ passwordSalt: salt, passwordHash: hash(password, salt), passwordSetAt: new Date().toISOString() });
  return password;
}

function checkLogin(username, password) {
  const s = state();
  if (!s.enabled || !s.passwordHash || !s.passwordSalt) return false;
  const given = Buffer.from(hash(password, s.passwordSalt), "hex");
  const stored = Buffer.from(s.passwordHash, "hex");
  const nameOk = String(username || "").trim().toLowerCase() === String(s.username || USERNAME).toLowerCase();
  return crypto.timingSafeEqual(given, stored) && nameOk;
}

// Where Web Connector may call: https anywhere, or plain http only on this
// same computer (Web Connector refuses anything else).
function checkAppUrl(value) {
  let url;
  try {
    url = new URL(String(value || "").trim());
  } catch {
    return { error: "That isn't a web address. It should look like https://crm.example.com/qbwc or http://localhost:4000/qbwc." };
  }
  const local = ["localhost", "127.0.0.1"].includes(url.hostname);
  if (url.protocol !== "https:" && !(url.protocol === "http:" && local)) {
    return { error: "Web Connector only accepts an https:// address, or http://localhost when it runs on the same computer as the CRM." };
  }
  if (url.username || url.password || url.search || url.hash) return { error: "Leave out any user name, ? or # in the address." };
  url.pathname = "/qbwc";
  return { url: url.toString() };
}

function setUp({ appUrl, by }) {
  const s = state();
  save({
    enabled: true,
    username: s.username || USERNAME,
    appUrl,
    ownerId: s.ownerId || guid(),
    fileId: s.fileId || guid(),
    setUpAt: new Date().toISOString(),
    setUpBy: by || "",
    lastError: "",
  });
  return setPassword();
}

function turnOff() {
  save({ enabled: false, passwordHash: "", passwordSalt: "" });
}

function appName() {
  const short = config.COMPANY_NAME.replace(/,?\s+(international|co\.?|company|ltd\.?|limited|inc\.?)(\s.*)?$/i, "").trim();
  return `${short || "Sealand"} CRM`;
}

function esc(value) {
  return String(value).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" })[c]);
}

// The file the owner adds to Web Connector ("Add an application").
function qwc() {
  const s = state();
  const support = String(s.appUrl || "").replace(/\/qbwc$/, "/qbwc/support");
  return `<?xml version="1.0"?>
<QBWCXML>
  <AppName>${esc(appName())}</AppName>
  <AppID></AppID>
  <AppURL>${esc(s.appUrl || "")}</AppURL>
  <AppDescription>Keeps the ${esc(appName())} and QuickBooks in step: customers, won deals and sales go to QuickBooks; invoices, sales receipts and payments come back.</AppDescription>
  <AppSupport>${esc(support)}</AppSupport>
  <UserName>${esc(s.username || USERNAME)}</UserName>
  <OwnerID>${esc(s.ownerId || "")}</OwnerID>
  <FileID>${esc(s.fileId || "")}</FileID>
  <QBType>QBFS</QBType>
  <Scheduler>
    <RunEveryNMinutes>5</RunEveryNMinutes>
  </Scheduler>
  <IsReadOnly>false</IsReadOnly>
</QBWCXML>
`;
}

module.exports = { state, save, enabled, setUp, setPassword, checkLogin, checkAppUrl, turnOff, qwc, appName, USERNAME };
