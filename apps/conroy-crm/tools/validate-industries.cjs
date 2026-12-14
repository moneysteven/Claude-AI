// Validates docs/industries.json against the catalogue rules (INDUSTRIES.md §9.2). Run: node tools/validate-industries.cjs [file]
"use strict";
const fs = require("fs");
const path = require("path");
const file = process.argv[2] ? path.resolve(process.argv[2]) : path.join(__dirname, "..", "docs", "industries.json"); // optional: another file
let c;
const errs = [], warns = [];
try { c = JSON.parse(fs.readFileSync(file, "utf8")); } catch (e) { console.error("DOES NOT PARSE:", e.message); process.exit(1); }
const E = (m) => errs.push(m), W = (m) => warns.push(m);

const EXTRA_IDS = ["brand", "whatsapp", "followups", "photo", "ask", "retention", "quickbooks", "team", "security", "salesman", "country", "accounts", "digital", "sellonline"];
const WHEN = ["step2", "step3", "step4", "step5", "step6", "step7", "later"];
const WELCOME_IDS = ["beauty", "food", "fashion", "crafts", "trades", "auto", "creative", "teach", "fitness", "farming", "tourism", "tech", "events", "cleaning", "pets", "retail"];
const KINDS = ["text", "date", "choice", "yesno", "money", "number", "phone", "file"];
const max = (s, n, where) => { if (typeof s !== "string" || !s.trim()) E(`${where}: empty`); else if (s.length > n) E(`${where}: ${s.length} > ${n} chars: "${s}"`); };

// top level
for (const k of ["version", "updated", "sectors", "extras", "modules", "welcomeMap", "industries"]) if (!(k in c)) E("missing top-level " + k);
if (c.version !== 1) E("version must be 1");
if (!/^\d{4}-\d{2}-\d{2}$/.test(c.updated) || c.updated < "2026-12-13") E("updated must be a date on or after 2026-12-13");

// sectors
const sectorIds = new Set();
if (c.sectors.length < 9 || c.sectors.length > 14) E(`sectors: ${c.sectors.length}, want 9-14`);
for (const s of c.sectors) { if (sectorIds.has(s.id)) E("dup sector " + s.id); sectorIds.add(s.id); max(s.name, 40, `sector ${s.id} name`); max(s.line, 90, `sector ${s.id} line`); }

// extras list
if (c.extras.length !== 14) E("extras list must have 14");
for (const x of c.extras) { if (!EXTRA_IDS.includes(x.id)) E("unknown extra " + x.id); max(x.name, 45, `extra ${x.id} name`); max(x.line, 120, `extra ${x.id} line`); if (!["step1", "step2", "step3", "step4", "step5", "step6", "meet-conroy"].includes(x.when)) E(`extra ${x.id}: bad when ${x.when}`); if (!x.whenNote) E(`extra ${x.id}: whenNote`); }
if (new Set(c.extras.map((x) => x.id)).size !== 14) E("extras ids not unique");

// modules
const moduleIds = new Set();
for (const m of c.modules) { if (moduleIds.has(m.id)) E("dup module " + m.id); moduleIds.add(m.id); max(m.name, 45, `module ${m.id} name`); max(m.line, 110, `module ${m.id} line`); if (!m.industries.length) E("module with no industries " + m.id); }

// industries
const indIds = new Set();
const extraLines = {};
for (const i of c.industries) {
  const w = i.id;
  if (indIds.has(w)) E("dup industry " + w); indIds.add(w);
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(w)) E("bad id " + w);
  if (!sectorIds.has(i.sector)) E(`${w}: sector ${i.sector} does not exist`);
  max(i.name, 40, `${w} name`); max(i.who, 100, `${w} who`);
  if (!Array.isArray(i.examples) || i.examples.length < 4) E(`${w}: needs examples`);
  if (!i.customerWord?.one || !i.customerWord?.many || !i.dealWord?.one || !i.dealWord?.many) E(`${w}: words`);
  if (i.stages.length < 4 || i.stages.length > 7) E(`${w}: ${i.stages.length} stages`);
  i.stages.forEach((s) => max(s, 22, `${w} stage`));
  if (new Set(i.stages).size !== i.stages.length) E(`${w}: repeated stage`);
  const last = i.stages[i.stages.length - 1];
  if (!/lost|did not|didn't|not |cancel|declin|withdr|stopped|no-show|could not|chose elsewhere|dropped|not$/i.test(last)) E(`${w}: last stage not a lost-type: ${last}`);
  i.fields.forEach((f) => { max(f.name, 30, `${w} field`); if (!KINDS.includes(f.kind)) E(`${w}: field kind ${f.kind}`); });
  if (i.features.length < 6 || i.features.length > 10) E(`${w}: ${i.features.length} features`);
  let specific = 0;
  const fnames = new Set();
  for (const f of i.features) {
    max(f.name, 45, `${w} feature name`); max(f.line, 110, `${w} feature line`);
    if (fnames.has(f.name)) E(`${w}: repeated feature ${f.name}`); fnames.add(f.name);
    if (!WHEN.includes(f.when)) E(`${w}: bad when ${f.when} on ${f.name}`);
    if (f.when === "step7") { specific++; if (!f.module) E(`${w}: step7 feature without module: ${f.name}`); else if (!moduleIds.has(f.module)) E(`${w}: module ${f.module} does not exist`); else if (!c.modules.find((m) => m.id === f.module).industries.includes(w)) E(`${w}: not listed in module ${f.module}`); }
    else if (f.module) E(`${w}: module on non-step7 feature ${f.name}`);
    if (f.when === "later") specific++;
    // movedBy: the owner decision that brought an industry-specific feature forward from step 7 (OWNER-DECISIONS
    // D23 yearly and every-N repeats, D24 photos and PDFs on records, D26 View as, D27 report groupings). It still
    // counts as industry-specific; it must name a real decision and no longer sit in step 7.
    if (f.movedBy !== undefined) {
      if (!["D23", "D24", "D26", "D27"].includes(f.movedBy)) E(`${w}: movedBy ${f.movedBy} is not D23, D24, D26 or D27 on ${f.name}`);
      else if (f.when === "step7") E(`${w}: movedBy on a step 7 feature: ${f.name}`);
      else specific++;
    }
  }
  if (specific < 3) E(`${w}: only ${specific} industry-specific features`);
  if (i.features.some((f) => f.when === "later") && /health|medical|clinic|licen|card/i.test(JSON.stringify(i.features.filter((f) => f.when === "later"))) && !i.regulated) W(`${w}: later feature about health/licence/cards but no regulated note`);
  if (i.extras.length < 3 || i.extras.length > 5) E(`${w}: ${i.extras.length} extras`);
  const xs = new Set();
  for (const x of i.extras) {
    if (!EXTRA_IDS.includes(x.id)) E(`${w}: unknown extra ${x.id}`);
    if (xs.has(x.id)) E(`${w}: repeated extra ${x.id}`); xs.add(x.id);
    max(x.line, 120, `${w} extra ${x.id}`);
    (extraLines[x.line] = extraLines[x.line] || []).push(w);
  }
  if (!Array.isArray(i.reminders) || !i.reminders.length) E(`${w}: reminders`);
  if (!i.sampleBusiness) E(`${w}: sampleBusiness`);
  if (!Array.isArray(i.sources)) E(`${w}: sources`);
}
for (const [l, ids] of Object.entries(extraLines)) if (ids.length > 1) E(`same extra line in ${ids.join(", ")}: ${l}`);
for (const m of c.modules) for (const id of m.industries) if (!indIds.has(id)) E(`module ${m.id} lists unknown ${id}`);
for (const s of c.sectors) { const n = c.industries.filter((i) => i.sector === s.id).length; if (!n) E(`sector ${s.id} is empty`); if (n > 14) E(`sector ${s.id} has ${n} industries, want at most 14`); }

// welcome map
for (const k of WELCOME_IDS) if (!c.welcomeMap[k]) E("welcomeMap missing " + k); else if (!indIds.has(c.welcomeMap[k])) E(`welcomeMap ${k} -> unknown ${c.welcomeMap[k]}`);
if (Object.keys(c.welcomeMap).length !== 16) E("welcomeMap must have 16 keys");
// welcomeKeywords (optional): keyword overrides the Welcome checks before welcomeMap. Never shown to people.
if (c.welcomeKeywords) {
  if (!Array.isArray(c.welcomeKeywords)) E("welcomeKeywords must be a list");
  else for (const k of c.welcomeKeywords) { if (!Array.isArray(k.words) || !k.words.length || k.words.some((w) => typeof w !== "string" || w !== w.toLowerCase())) E("welcomeKeywords: words must be lower-case strings: " + JSON.stringify(k)); if (!indIds.has(k.industry)) E("welcomeKeywords -> unknown " + k.industry); }
}

// words: everything except sources
const display = JSON.parse(JSON.stringify(c));
display.industries.forEach((i) => delete i.sources);
delete display.welcomeKeywords; // matching words only, never displayed
const strings = [];
(function walk(o, p) { if (typeof o === "string") strings.push([p, o]); else if (Array.isArray(o)) o.forEach((v, k) => walk(v, `${p}[${k}]`)); else if (o && typeof o === "object") for (const k in o) walk(o[k], `${p}.${k}`); })(display, "");
const BANNED = /\bfree\w*|\bdelet\w*|lead scoring|omnichannel|\bkpis?\b|\broi\b|workflow automation|360-degree|\b360\b|\bpipelines?\b|\bsynci?n?g?\b|\bautomat(?!ic$)\w*/i;
const COMPETITORS = /salesforce|hubspot|zoho|mindbody|\bclio\b|vagaro|\btoast\b|pipedrive|square ?(pos|up)|shopify|airbnb|booking\.com|expedia|monday\.com|freshworks|freshbooks|bitrix|leadsquared|\bkeap\b|mailchimp|calendly|\bxero\b|opentable|\bresy\b|fresha|booksy|glossgenius|planning center|blackbaud|donorperfect|bloomerang|eventbrite|honeybook|dubsado|buildium|appfolio|jobber|housecall|servicetitan|printavo|shopvox|studio ?ninja|\btave\b|17hats|gigwell|\bprism\b|\bodoo\b|insightly|\bbigin\b|kommo|glofox|zenoti|acuity|setmore|simplepractice|jane app|dentrix|cloudbeds|lodgify|guesty|hostaway|rezdy|fareharbor|follow ?up boss|kvcore|wealthbox|redtail|bullhorn|jobadder|ellucian|tithe\.ly|brightwheel|procare|teachworks|thinkific|teachable|kajabi|tripleseat|aisle planner|western union|moneygram|digicel|paypal|\bcanva\b|\bexcel\b|google|facebook|tiktok|youtube|amazon|\bebay\b|etsy|\buber\b|\bvisa card|mastercard|method:crm|corebridge|navitor|planprophet|softwareadvice|capterra|g2\b/i;
const NUMERIC_SAFE = /square (feet|foot|metres|meters|yards)/i;
for (const [p, s] of strings) {
  if (/\bcrm\b/i.test(s) && !/^\.extras\[\d+\]\.whenNote$/.test(p)) E(`"CRM" at ${p}: ${s}`);
  const b = s.match(BANNED); if (b) E(`banned word "${b[0]}" at ${p}: ${s}`);
  const m = s.match(COMPETITORS); if (m && !NUMERIC_SAFE.test(s)) E(`brand "${m[0]}" at ${p}: ${s}`);
}
for (const i of c.industries) for (const u of i.sources) if (/free/i.test(u)) W(`${i.id}: source URL has "free": ${u}`);

// Honesty warnings (critic ST-05): what steps 2-6 cannot do. Step 2 (PHASE-2-BRIEF.md) has follow-ups that repeat
// every N weeks, every N months or yearly (D23) and photos and PDF files on customers, leads and deals (D24); it has no
// school-term repeats, no video or sound files, no signing on screen and no message written for you to send.
const ASK_STEP7 = /licen[cs]e|polic(y|ies)|lease|package|session|visit|contract|promise|\bID\b|renew|owe|late\b|missed|expire|in (St|Clarendon|division)|haven't been in|waiting on|without papers/i;
const PHOTO_BAD = /\bID\b(?! photos are not read)|passport(?! photos are not read)|serial|IMEI|measurement|register\b|sheet|label|bill of lading|payslip|timesheet|transcript|(each|every) (supporter|newcomer|student)/i;
for (const i of c.industries) {
  for (const f of i.features) if (f.when === "step2" && /(every|each) (term|semester)|\bvideos?\b|\baudio\b|voice note|\be-?sign|signature|ready to send|message ready|written for you/i.test(f.name + " " + f.line) && !/dated|set again/i.test(f.line)) W(`${i.id}: step2 feature may promise what step 2 lacks (term repeats, video or sound, signing on screen, messages sent for you): ${f.name} | ${f.line}`);
  for (const f of i.fields) if (f.kind === "file") W(`${i.id}: field "${f.name}" is a file; an extra field is never a file (attach the photo or PDF to the record instead, D24)`);
  for (const x of i.extras) {
    if (x.id === "ask" && ASK_STEP7.test(x.line)) W(`${i.id}: ask extra may need step 7 data: ${x.line}`);
    if (x.id === "photo" && PHOTO_BAD.test(x.line.replace(/;[^;]*not read[^;]*$/i, ""))) W(`${i.id}: photo extra reads more than step 6 does: ${x.line}`);
    if (x.id === "country" && /(US|Jamaican) (or|and) (US|Jamaican) dollars|two currencies/i.test(x.line)) W(`${i.id}: country extra promises two currencies: ${x.line}`);
    if (x.id === "team" && /view as/i.test(x.line) && !/(the|account|you|your) owner can|you can ['"]?view as/i.test(x.line)) W(`${i.id}: team extra gives "View as" to someone other than the owner: ${x.line}`);
    if (x.id === "followups" && /(every|each) (term|semester)|every \d+ days/i.test(x.line) && !/dated|set again/i.test(x.line)) W(`${i.id}: followups extra repeats in a way step 2 does not (weeks, months or yearly only): ${x.line}`);
  }
}

console.log(`industries ${c.industries.length}, sectors ${c.sectors.length}, modules ${c.modules.length}, step7 features ${c.industries.reduce((n, i) => n + i.features.filter((f) => f.when === "step7").length, 0)}`);
warns.forEach((w) => console.log("WARN", w));
errs.forEach((e) => console.log("ERROR", e));
console.log(errs.length ? `${errs.length} errors` : "valid");
process.exit(errs.length ? 1 : 0);
