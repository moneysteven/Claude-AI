// Writing qbXML requests for QuickBooks Desktop and reading its responses.
//
// QuickBooks is strict: elements must come in the order Intuit's schema
// lists them (qbxmlops130), text must be escaped, and most text fields have a
// length limit (a customer name is at most 41 characters, for example).

const { XMLParser } = require("fast-xml-parser");

// The newest version the CRM writes. QuickBooks 2015 (Enterprise 15.0)
// understands 13.0, and every later QuickBooks Desktop does too.
const BEST_VERSION = 13;

function esc(value) {
  return String(value).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" })[c]);
}

// QuickBooks can't take control characters and counts length in characters.
function cut(value, max) {
  return String(value ?? "")
    .replace(/[\u0000-\u001f\u007f]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max)
    .trim();
}

// <Name>value</Name>, or nothing when the value is empty.
function el(name, value, max = 4095) {
  const v = cut(value, max);
  return v ? `<${name}>${esc(v)}</${name}>` : "";
}

function amount(n) {
  return (Math.round(Number(n || 0) * 100) / 100).toFixed(2);
}

// Prices and quantities: up to 5 decimal places, no trailing zeros.
function decimal(n) {
  const s = (Math.round(Number(n || 0) * 100000) / 100000).toFixed(5);
  return s.replace(/0+$/, "").replace(/\.$/, "") || "0";
}

function request(version, name, attrs, body) {
  const attrText = Object.entries(attrs)
    .filter(([, v]) => v !== undefined && v !== null && v !== "")
    .map(([k, v]) => ` ${k}="${esc(v)}"`)
    .join("");
  return `<?xml version="1.0" encoding="utf-8"?><?qbxml version="${version}"?><QBXML><QBXMLMsgsRq onError="stopOnError"><${name}${attrText}>${body}</${name}></QBXMLMsgsRq></QBXML>`;
}

const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: "@_",
  removeNSPrefix: true,
  parseTagValue: false,
  parseAttributeValue: false,
  trimValues: true,
  processEntities: true,
  htmlEntities: false,
  isArray: (name) => /Ret$/.test(name) || name === "SupportedQBXMLVersion",
});

// Refuse DTDs: nothing QuickBooks or Web Connector sends has one, and they
// are how XML parsers get tricked into expanding huge entities.
function parse(xml) {
  const text = String(xml || "");
  if (/<!DOCTYPE|<!ENTITY/i.test(text)) throw new Error("Refused an XML document with a DTD.");
  return parser.parse(text);
}

// The single response in a qbXML reply:
//   { name, code, severity, message, ok, empty, error, remaining, iteratorID, rets }
// rets holds every *Ret list, e.g. rets.CustomerRet = [ {...}, ... ].
function response(xml) {
  const doc = parse(xml);
  const msgs = (doc.QBXML && doc.QBXML.QBXMLMsgsRs) || {};
  const name = Object.keys(msgs).find((k) => /Rs$/.test(k));
  if (!name) throw new Error("QuickBooks sent back a reply the CRM couldn't read.");
  let rs = msgs[name];
  if (Array.isArray(rs)) rs = rs[0];
  const code = Number(rs["@_statusCode"] || 0);
  const severity = String(rs["@_statusSeverity"] || (code === 0 ? "Info" : "Error"));
  const rets = {};
  for (const [k, v] of Object.entries(rs)) if (/Ret$/.test(k)) rets[k] = Array.isArray(v) ? v : [v];
  return {
    name,
    code,
    severity,
    message: String(rs["@_statusMessage"] || ""),
    // 1 = nothing matched (a normal, empty answer); 500 = some matched, some didn't.
    empty: code === 1,
    error: /error/i.test(severity) && code !== 1,
    remaining: Number(rs["@_iteratorRemainingCount"] || 0),
    iteratorID: String(rs["@_iteratorID"] || ""),
    rets,
  };
}

// What Web Connector learned when it opened QuickBooks (first call of a
// session): product, company name, country and the qbXML versions it reads.
function hostInfo(hcpXml) {
  if (!hcpXml) return null;
  let doc;
  try {
    doc = parse(hcpXml);
  } catch {
    return null;
  }
  const msgs = (doc.QBXML && doc.QBXML.QBXMLMsgsRs) || {};
  const host = ((msgs.HostQueryRs && msgs.HostQueryRs.HostRet) || [])[0] || {};
  const company = ((msgs.CompanyQueryRs && msgs.CompanyQueryRs.CompanyRet) || [])[0] || {};
  return {
    productName: String(host.ProductName || ""),
    country: String(host.Country || ""),
    versions: (host.SupportedQBXMLVersion || []).map(String),
    companyName: String(company.CompanyName || ""),
  };
}

// The newest version both sides understand, as "13.0".
function pickVersion(info, major, minor) {
  const listed = ((info && info.versions) || []).map(Number).filter((v) => Number.isFinite(v) && v <= BEST_VERSION);
  let best = listed.length ? Math.max(...listed) : NaN;
  if (!Number.isFinite(best)) {
    const reported = Number(`${Number(major) || 0}.${Number(minor) || 0}`);
    best = reported > 0 ? Math.min(reported, BEST_VERSION) : BEST_VERSION;
  }
  return best.toFixed(1);
}

module.exports = { esc, cut, el, amount, decimal, request, parse, response, hostInfo, pickVersion, BEST_VERSION };
