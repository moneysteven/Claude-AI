// The address QuickBooks Web Connector calls (/qbwc). It speaks Intuit's
// small SOAP protocol:
//
//   serverVersion, clientVersion   hello
//   authenticate                   user name + password -> a session ticket
//   sendRequestXML                 "what should I ask QuickBooks?"
//   receiveResponseXML             "here is QuickBooks' answer"
//   getLastError, connectionError, closeConnection
//
// It's outside the CRM's sign-in (Web Connector has no browser session), so it
// checks its own long random password, locks out after repeated wrong ones,
// and never shows CRM pages. Only one Web Connector session runs at a time.

const crypto = require("crypto");
const express = require("express");
const audit = require("../audit");
const desktop = require("./state");
const { Run, hasWork } = require("./run");
const x = require("./qbxml");

const router = express.Router();
const NS = "http://developer.intuit.com/";
const SESSION_IDLE_MS = 30 * 60 * 1000;
const LOCK_AFTER = 10;
const LOCK_MS = 15 * 60 * 1000;

const sessions = new Map(); // ticket -> { run, lastAt }
const failures = { count: 0, firstAt: 0, lockedUntil: 0, loggedAt: 0 };
const CONNECTOR = { id: "", name: "QuickBooks Web Connector", role: "" };

function tidy() {
  const now = Date.now();
  for (const [ticket, s] of sessions) if (now - s.lastAt > SESSION_IDLE_MS) sessions.delete(ticket);
}

function envelope(method, inner) {
  return `<?xml version="1.0" encoding="utf-8"?><soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xmlns:xsd="http://www.w3.org/2001/XMLSchema"><soap:Body><${method}Response xmlns="${NS}"><${method}Result>${inner}</${method}Result></${method}Response></soap:Body></soap:Envelope>`;
}

function fault(message) {
  return `<?xml version="1.0" encoding="utf-8"?><soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/"><soap:Body><soap:Fault><faultcode>soap:Client</faultcode><faultstring>${x.esc(message)}</faultstring></soap:Fault></soap:Body></soap:Envelope>`;
}

const text = (v) => (v === undefined || v === null ? "" : typeof v === "object" ? String(v["#text"] ?? "") : String(v));

function authenticate(req, args) {
  const now = Date.now();
  if (failures.lockedUntil > now) return ["", "nvu"];
  if (!desktop.enabled()) return ["", "nvu"];
  if (!desktop.checkLogin(text(args.strUserName), text(args.strPassword))) {
    if (now - failures.firstAt > LOCK_MS) Object.assign(failures, { count: 0, firstAt: now });
    failures.count++;
    if (failures.count >= LOCK_AFTER) failures.lockedUntil = now + LOCK_MS;
    // Web Connector retries on its schedule: log at most once an hour.
    if (now - failures.loggedAt > 3600 * 1000) {
      failures.loggedAt = now;
      audit.log(req, "qbd.auth_failed", null, "Wrong Web Connector user name or password", { as: CONNECTOR });
    }
    return ["", "nvu"];
  }
  Object.assign(failures, { count: 0, firstAt: 0, lockedUntil: 0 });
  desktop.save({ lastContactAt: new Date().toISOString() });
  tidy();
  const ticket = crypto.randomBytes(24).toString("hex");
  if (!hasWork()) return [ticket, "none"];
  sessions.clear(); // a new visit replaces any half-finished one
  sessions.set(ticket, { run: new Run(), lastAt: now });
  // "" = use the company file that's open (or the one Web Connector is tied to).
  return [ticket, ""];
}

function session(args) {
  const s = sessions.get(text(args.ticket));
  if (s) s.lastAt = Date.now();
  return s || null;
}

const METHODS = {
  serverVersion: () => x.esc("1.0"),
  clientVersion: () => "",
  authenticate(req, args) {
    const [ticket, status] = authenticate(req, args);
    return `<string>${x.esc(ticket)}</string><string>${x.esc(status)}</string>`;
  },
  async sendRequestXML(req, args) {
    const s = session(args);
    if (!s) return "";
    const run = s.run;
    if (!run.begun) {
      run.begun = true;
      const ok = run.begin({ hcp: text(args.strHCPResponse), companyFile: text(args.strCompanyFileName), country: text(args.qbXMLCountry), major: text(args.qbXMLMajorVers), minor: text(args.qbXMLMinorVers) });
      if (!ok) return "";
    }
    if (run.error) return "";
    const xml = await run.next();
    if (!xml && !run.error) run.error = "The CRM had nothing more to ask QuickBooks.";
    return x.esc(xml);
  },
  async receiveResponseXML(req, args) {
    const s = session(args);
    if (!s) return "-1";
    const run = s.run;
    try {
      const hresult = text(args.hresult).trim();
      const pct = hresult ? await run.fail(`${text(args.message)} (${hresult})`) : await run.receive(text(args.response));
      return String(pct);
    } catch (err) {
      console.error("[qbd] receive:", err);
      run.error = `The CRM couldn't use QuickBooks' answer: ${err.message}`;
      return "-1";
    }
  },
  getLastError(req, args) {
    const s = session(args);
    return x.esc((s && s.run.error) || "The CRM's QuickBooks session has ended. Web Connector will try again at its next update.");
  },
  connectionError(req, args) {
    const message = text(args.message) || "Web Connector couldn't open QuickBooks.";
    desktop.save({ lastError: `Web Connector couldn't open QuickBooks: ${message}`, lastErrorAt: new Date().toISOString(), lastContactAt: new Date().toISOString() });
    const s = session(args);
    if (s) {
      s.run.error = message;
      sessions.delete(text(args.ticket));
    }
    return "done";
  },
  closeConnection(req, args) {
    const s = session(args);
    if (!s) return x.esc("OK");
    sessions.delete(text(args.ticket));
    return x.esc(s.run.finish());
  },
};

router.post(
  "/",
  express.text({ type: () => true, limit: "20mb" }),
  async (req, res) => {
    res.set("Content-Type", "text/xml; charset=utf-8");
    let method;
    let args;
    try {
      const doc = x.parse(String(req.body || ""));
      const body = (doc.Envelope && doc.Envelope.Body) || {};
      method = Object.keys(body).find((k) => !k.startsWith("@_"));
      args = (method && body[method]) || {};
      if (typeof args !== "object") args = {};
    } catch {
      return res.status(400).send(fault("The request wasn't valid SOAP."));
    }
    const handler = METHODS[method];
    if (!handler) return res.status(500).send(fault(`Unknown method ${method || ""}.`));
    try {
      const inner = await handler(req, args);
      res.send(envelope(method, inner));
    } catch (err) {
      console.error("[qbd]", method, err);
      res.status(500).send(fault("The CRM hit an error."));
    }
  }
);

// Web Connector's "support" link and a plain answer for anyone who opens the
// address in a browser. Nothing about the business is shown.
function info(req, res) {
  res.type("text/plain").send("This is the CRM's QuickBooks Web Connector address. It is used by QuickBooks Web Connector only. For help, contact whoever runs your CRM.");
}
router.get("/", info);
router.get("/support", info);

module.exports = router;
module.exports._sessions = sessions; // for tests
module.exports._failures = failures;
