// Rebuilds docs/INDUSTRIES.md from docs/industries.json. Run: node tools/build-industries-md.cjs
"use strict";
const fs = require("fs");
const DOCS = require("path").join(__dirname, "..", "docs");
const c = JSON.parse(fs.readFileSync(DOCS + "/industries.json", "utf8"));

// ---------- helpers
const used = new Map();
const slug = (s) => s.toLowerCase().replace(/[^\p{L}\p{N}\s_-]/gu, "").replace(/\s/g, "-");
const anchorOf = new Map(); // heading text -> anchor (first use)
function H(level, text) {
  let a = slug(text);
  const n = used.get(a) || 0;
  used.set(a, n + 1);
  if (n) a = `${a}-${n}`;
  if (!anchorOf.has(text)) anchorOf.set(text, a);
  return `${"#".repeat(level)} ${text}`;
}
const A = (text) => "#" + slug(text); // links are checked after the build
const link = (text) => `[${text}](${A(text)})`;
const dot = (s) => (/[.!?)]$/.test(s) ? s : s + ".");
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const fmt = (n) => n.toLocaleString("en-GB");

const sectorName = Object.fromEntries(c.sectors.map((s) => [s.id, s.name]));
const moduleById = Object.fromEntries(c.modules.map((m) => [m.id, m]));
const indById = Object.fromEntries(c.industries.map((i) => [i.id, i]));
const extraById = Object.fromEntries(c.extras.map((x) => [x.id, x]));
const WHEN_ORDER = ["step2", "step3", "step4", "step5", "step6", "step7", "later"];
const whenLabel = { step2: "step 2", step3: "step 3", step4: "step 4", step5: "step 5", step6: "step 6", step7: "step 7", later: "later" };
const extraWhen = {
  brand: "built in step 1",
  whatsapp: "step 2",
  followups: "step 2",
  photo: "step 6",
  ask: "step 6",
  retention: "step 4",
  quickbooks: "step 5",
  team: "step 3",
  security: "step 3",
  salesman: "in Meet Conroy",
  country: "step 1 and Meet Conroy",
  accounts: "in Meet Conroy",
  digital: "in Meet Conroy",
  sellonline: "in Meet Conroy",
};
const extraWhenLong = {
  brand: "Built (CRM step 1)",
  whatsapp: "CRM step 2",
  followups: "CRM step 2",
  photo: "CRM step 6",
  ask: "CRM step 6",
  retention: "CRM step 4",
  quickbooks: "CRM step 5",
  team: "CRM step 3 (a \"View as\" preview is in Meet Conroy now)",
  security: "CRM step 3",
  salesman: "In the Meet Conroy app (ready in preview); not in the CRM web app",
  country: "Currency and time zone are built (CRM step 1); registration and tax guidance is in the Meet Conroy preview",
  accounts: "In the Meet Conroy app's CRM & Accounting preview; the cloud computer is a later add-on",
  digital: "In the Meet Conroy app (ready in preview); not in the CRM web app",
  sellonline: "In the Meet Conroy app's Storefront; its server is being finished",
};

// counts
const feats = c.industries.flatMap((i) => i.features.map((f) => ({ ...f, ind: i })));
const byWhen = Object.fromEntries(WHEN_ORDER.map((w) => [w, feats.filter((f) => f.when === w).length]));
const extraCount = {};
for (const i of c.industries) for (const x of i.extras) extraCount[x.id] = (extraCount[x.id] || 0) + 1;
const modStats = c.modules.map((m) => ({ m, inds: m.industries.length, feats: feats.filter((f) => f.module === m.id).length }));
const buildOrder = modStats.slice().sort((a, b) => b.inds - a.inds || b.feats - a.feats || a.m.name.localeCompare(b.m.name));
const later = feats.filter((f) => f.when === "later");
const regulated = c.industries.filter((i) => i.regulated);
const sectorIndustries = (sid) => c.industries.filter((i) => i.sector === sid);

const out = [];
const P = (...lines) => out.push(...lines);

// ---------- title and intro
P(
  "# Conroy CRM: industries, and where each business fits",
  "",
  `Design, 14 December 2026. This page answers the owner's industries request (SPEC.md part C). The list itself is one`,
  `file, [industries.json](industries.json), which both the CRM web app and the Meet Conroy app read; this page explains`,
  `it in plain words and lists every industry. How it is built: [PHASES.md](PHASES.md) (the industry pack in phase 2, and`,
  `phase 7, Industry tools). The screens: [UI.md](UI.md) §21. The decisions behind it, with the defaults:`,
  `[OWNER-DECISIONS.md](OWNER-DECISIONS.md) D17 to D21.`,
  "",
  "Contents:",
  "",
  "1. [What this is](#1-what-this-is)",
  `2. [What "when" means](#2-what-when-means)`,
  "3. [The Conroy extras](#3-the-conroy-extras)",
  "4. [Sectors at a glance](#4-sectors-at-a-glance)",
  "5. [Every sector and industry](#5-every-sector-and-industry)",
  "6. [How the industry choice shapes the CRM](#6-how-the-industry-choice-shapes-the-crm)",
  "7. [Industry tools (step 7)](#7-industry-tools-step-7)",
  "8. [Not in this build](#8-not-in-this-build)",
  "9. [For the builders: the file and its rules](#9-for-the-builders-the-file-and-its-rules)",
  "",
  "---",
  ""
);

// ---------- 1
const caribbean = "villas, car rental, cambios and remittances, credit unions and microfinance, partner (savings) groups, route taxis, hardware stores, higglers, churches, extra lessons, funeral homes, call centres, exporters, agro-processing and carnival bands";
P(
  H(2, "1. What this is"),
  "",
  "The owner asked, word for word (SPEC.md part C):",
  "",
  `> Okay, so in addition to what I already have for the benefits of this, my unique CRM, I want you to add all the`,
  `> industries that uses CRM and their features to this specific CRM, so that when someone clicks CRM only, they can see`,
  `> where they would fall into play. So have all sectors that uses CRM with their feature, with my additional feature as`,
  `> well, making their work easier.`,
  "",
  "How this answers it:",
  "",
  `- **"All sectors that uses CRM."** ${c.industries.length} kinds of business in ${c.sectors.length} sectors: the industries where`,
  `  customer-management software is commonly sold and used around the world, and the ones common in Jamaica and the`,
  `  Caribbean (${caribbean}).`,
  `- **"Their features."** Each industry lists the 6 to 10 things it most relies on, in its own words, and says when each`,
  `  one arrives (§2). ${fmt(feats.length)} features in all.`,
  `- **"With my additional feature as well."** Each industry shows 3 to 5 of the owner's own features, the Conroy extras`,
  `  (§3), each written for that kind of business. No two industries share the same sentence.`,
  `- **"When someone clicks CRM only, they can see where they would fall into play."** Meet Conroy's "I only want the`,
  `  CRM" path gets an industry browser: a search box, sector chips, industry cards and a "Where you fit" page that shows`,
  `  the features and when each arrives (UI.md §21). The CRM web app asks the same question at sign-up and in Settings,`,
  `  and the answer shapes the CRM: what customers and deals are called, the sales stages, the extra details kept on each`,
  `  customer, suggested follow-ups and the sample data (§6).`,
  `- **"Making their work easier."** What steps 2 to 6 build (customers, leads, sales stages, the call and WhatsApp`,
  `  log, follow-ups, reports, QuickBooks Online, the assistant) will work in each industry's own words from the start.`,
  `  The tools that only some industries need (appointment calendars, renewals, class lists, deposits, job sheets and so`,
  `  on) become a new step 7, Industry tools, after the assistant (§7).`,
  `- **Honest.** Every feature says when it arrives. Nothing is shown as working before it is built, and what this build`,
  `  will not do is listed with the reason (§8).`,
  "",
  "In numbers:",
  "",
  `- ${c.sectors.length} sectors and ${c.industries.length} industries.`,
  `- ${fmt(feats.length)} features: ${byWhen.step2} in step 2, ${byWhen.step3} in step 3, ${byWhen.step4} in step 4, ${byWhen.step5} in step 5, ${byWhen.step6} in step 6, ${byWhen.step7} with Industry tools in`,
  `  step 7, and ${byWhen.later} that wait for later.`,
  `- ${c.modules.length} Industry tools, each shared by several industries.`,
  `- ${c.extras.length} Conroy extras, shown 3 to 5 at a time for each industry.`,
  `- ${regulated.length} industries carry a "Good to know" line about licences or private details.`,
  "",
  "---",
  ""
);

// ---------- 2
P(
  H(2, `2. What "when" means`),
  "",
  "Every feature carries one of these labels.",
  "",
  "| Label | What it means |",
  "|---|---|",
  "| Step 1 (built) | Sign-up, your logo, name and colour on every screen, and each business kept apart. Done. |",
  "| Step 2 | Customers, leads, sales stages, the call and WhatsApp log, follow-ups and the daily reminder email, products and sales, the dashboard, sample data, spreadsheets, and the industry pack (§6). |",
  "| Step 3 | Team, departments, access levels and security. |",
  "| Step 4 | Reports (sales by week, month, quarter or year and by person, and where leads come from), and who is Active, At risk or Lapsed, and who is due to reorder. |",
  "| Step 5 | QuickBooks Online. |",
  "| Step 6 | The assistant: questions in plain words (including sales by item or by customer, which the step 4 reports do not show), and photo to data. |",
  "| Step 7 | Industry tools (§7): a new step after the assistant. |",
  "| Later | Not planned in this build. §8 says why for each one. |",
  "| In Meet Conroy | Only for some Conroy extras: in the Meet Conroy phone app's preview, not in the CRM web app. |",
  "",
  `On screen, the "Where you fit" page works the label out from what is really built at that moment: "Ready" for a step`,
  `that is live, "Coming in step 4" for one that is not (UI.md §21.3). So the same page stays honest as the steps arrive.`,
  "",
  "---",
  ""
);

// ---------- 3
P(
  H(2, "3. The Conroy extras"),
  "",
  `These are the owner's own features. Each industry's section shows 3 to 5 of them, in that business's words. "Shown for"`,
  "counts the industries that show the extra.",
  "",
  "| Extra | What it does | When it arrives | Shown for |",
  "|---|---|---|---|"
);
for (const x of c.extras) P(`| **${x.name}** (\`${x.id}\`) | ${x.line} | ${extraWhenLong[x.id]} | ${extraCount[x.id] || 0} |`);
P(
  "",
  `Four extras (Conroy the salesperson, Money in one place, Digital first and Sell online through Whop) live in the Meet`,
  `Conroy app, not in the CRM web app. They are labelled "in Meet Conroy" everywhere, and are not promised inside the CRM`,
  `web app (OWNER-DECISIONS.md D21 says how to change that).`,
  "",
  "---",
  ""
);

// ---------- 4
P(H(2, "4. Sectors at a glance"), "");
for (const s of c.sectors) P(`- **${link(s.name)}** (${sectorIndustries(s.id).length}): ${dot(s.line)}`);
P("", "---", "");

// ---------- 5
P(
  H(2, "5. Every sector and industry"),
  "",
  "Each industry has, in this order:",
  "",
  "- who it fits, with examples;",
  "- **Words**: what the CRM calls customers and deals for that business;",
  "- **Sales stages**: the steps a deal goes through; the last two are the won and the lost outcome (§6);",
  "- **Extra details**: the fields kept on each customer (the owner can turn each one off);",
  "- **Suggested follow-ups** and the **Sample business** used for sample data;",
  `- **Good to know**: licences and privacy rules, where they apply;`,
  "- **Features**, each with when it arrives; a step 7 feature names its Industry tool (§7);",
  "- **Conroy extras** for that business, with when each arrives.",
  ""
);
for (const s of c.sectors) {
  const inds = sectorIndustries(s.id);
  P(H(3, s.name), "", dot(s.line), "", "Industries: " + inds.map((i) => link(i.name)).join(" · "), "");
  for (const i of inds) {
    const cw = i.customerWord, dw = i.dealWord;
    const st = i.stages;
    const feats = i.features.slice().sort((a, b) => WHEN_ORDER.indexOf(a.when) - WHEN_ORDER.indexOf(b.when));
    P(H(4, i.name), "", dot(i.who), "", `*Examples:* ${dot(i.examples.join(", "))}`, "");
    P(`- **Words:** ${cw.many} (for customers) and ${dw.many} (for deals).`);
    P(`- **Sales stages:** ${st.slice(0, -2).join(" → ")}; won: **${st[st.length - 2]}**; lost: **${st[st.length - 1]}**.`);
    P(`- **Extra details on each ${cw.one}:** ${i.fields.map((f) => f.name).join(" · ")}.`);
    P(`- **Suggested follow-ups:** ${i.reminders.map((r) => r.replace(/\.$/, "")).join("; ")}.`);
    P(`- **Sample business:** ${i.sampleBusiness}.`);
    if (i.regulated) P(`- **Good to know:** ${dot(i.regulated)}`);
    P("", "Features:", "");
    for (const f of feats) {
      const w = f.when === "step7" ? `step 7, ${moduleById[f.module].name}` : whenLabel[f.when];
      P(`- **${f.name}** (${w}): ${dot(f.line)}`);
    }
    P("", "Conroy extras:", "");
    for (const x of i.extras) P(`- **${extraById[x.id].name}** (${extraWhen[x.id]}): ${dot(x.line)}`);
    P("");
  }
}
P("---", "");

// ---------- 6
const salon = indById["salons-barbers"];
const ex = (id) => indById[id];
P(
  H(2, "6. How the industry choice shapes the CRM"),
  "",
  "The industry pack arrives with step 2 (PHASES.md, phase 2). It changes words, stages, fields, suggestions and sample",
  "data. It never adds a tool that is not built yet, and it never removes anything.",
  "",
  H(3, "6.1 Where the question is asked"),
  "",
  `- **CRM sign-up:** a new step after "Tell us about your business" and the email code, and before "Add your logo":`,
  `  "What kind of business is it?" It can be skipped with **Something else**. Sign-up becomes five short steps.`,
  "- **Settings › Your industry**, for the owner (and anyone allowed to change settings), at any time.",
  `- **Meet Conroy's "I only want the CRM" path:** Meet Conroy's Welcome already guesses one of 16 kinds of business from`,
  `  what the person types. Each guess points to an industry in the catalogue (§9), so the browser opens with that`,
  `  industry suggested: "We think you're: Hair salons and barbershops. **Yes** · **Choose another**".`,
  "",
  H(3, "6.2 What the choice sets"),
  "",
  `1. **The words for customers and deals.** Menus, buttons, headings, empty screens, emails, the guide and the`,
  `   assistant's answers use them. A salon sees ${salon.customerWord.many} and ${salon.dealWord.many}; an insurance broker ${ex("insurance-agents").customerWord.many} and`,
  `   ${ex("insurance-agents").dealWord.many}; a tutor ${ex("tutoring-extra-lessons").customerWord.many} and ${ex("tutoring-extra-lessons").dealWord.many}; a villa ${ex("villas-short-term-rentals").customerWord.many} and ${ex("villas-short-term-rentals").dealWord.many}. Leads stay "leads", with the`,
  `   spec's statuses New, Contacted, Qualified and Lost.`,
  `2. **The default sales stages.** All but the last two of the industry's stages become the columns of the sales`,
  `   board. The last two name the won and the lost outcome: for a salon, "${salon.stages[salon.stages.length - 2]}" and "${salon.stages[salon.stages.length - 1]}". Underneath`,
  `   they are still won and lost, so reports, targets, the win rate and QuickBooks Online work exactly the same. The`,
  `   owner can rename, add, reorder and remove stages as before.`,
  `3. **Extra details on each customer.** 7 to 10 fields per industry, each with a reason (for a salon, "Colour`,
  `   formula: so any stylist can repeat it"). Kinds: text, date, a choice from a list, yes or no, money, number and phone`,
  `   number. The owner can turn any of them off in Settings › Your industry.`,
  `4. **Suggested follow-ups.** Three per industry (for a salon, "${salon.reminders[0]}"). They are`,
  `   offered with one tap, "Add this follow-up", and are never added by themselves. They use step 2's follow-ups: a due`,
  `   date, and weekly or monthly repeats.`,
  `5. **Sample data.** "Try with sample data" builds the industry's sample business (for a salon, ${salon.sampleBusiness}),`,
  `   with customers whose extra details are filled in, deals spread across the industry's stages, and its suggested`,
  `   follow-ups. One tap removes it, as before (UI.md §2.5).`,
  `6. **Help pages that match.** The guide uses the business's own words. "Choosing your industry" explains the choice`,
  `   and how to change it; "Your industry's fields" lists that industry's extra details and why each one helps. Each`,
  `   Industry tool gets its own guide page when it is built.`,
  "",
  H(3, `6.3 "Something else"`),
  "",
  `Anyone whose business is not listed, or who would rather not say, chooses **Something else**. The CRM then uses the`,
  `plain defaults: customers and deals; the stages New, Talking, Quote sent and Negotiating, then Won or Lost`,
  `(OWNER-DECISIONS.md D12); no extra fields; and the general sample data. They can pick an industry later in Settings.`,
  "",
  H(3, "6.4 Changing industry later"),
  "",
  "Changing industry never removes anything:",
  "",
  "- The words change at once, for everyone in the business.",
  `- **Stages:** the owner is asked "Use the stages for your new industry?" If yes, a short matching screen puts each`,
  `  open deal on a new stage (a best guess is filled in), and an old stage that still holds deals stays until it is`,
  `  empty. If no, the stages stay as they are.`,
  "- **Extra details:** fields the new industry uses are added. Fields it does not use are hidden, not dropped: their",
  "  values stay, and switching back shows them again. A field with the same name and kind in both (for example the",
  "  date Birthday) is one field and stays in view.",
  "- Sample data, if it is in the CRM, stays as it was until it is removed.",
  "- The change is written to the security log, like other settings changes.",
  "",
  H(3, "6.5 A worked example: a hair salon"),
  "",
  `1. At sign-up, the owner types "braids" in the search box and picks **${salon.name}**.`,
  `2. The menus now say **${cap(salon.customerWord.many)}** and **${cap(salon.dealWord.many)}**.`,
  `3. The board's columns are ${salon.stages.slice(0, -2).join(", ")}. The won area says "${salon.stages[salon.stages.length - 2]}", the`,
  `   lost area "${salon.stages[salon.stages.length - 1]}".`,
  `4. Each client has ${salon.fields.map((f) => f.name).join(", ")}.`,
  `5. The first follow-up offered: "${salon.reminders[0]}".`,
  `6. **Try with sample data** opens ${salon.sampleBusiness} with its clients and bookings.`,
  `7. "Where you fit" shows the booking calendar, deposits, loyalty rewards and chair rent as "Coming in step 7", and`,
  `   rebook follow-ups and client cards as ready once step 2 is live.`,
  "",
  "---",
  ""
);

// ---------- 7
P(
  H(2, "7. Industry tools (step 7)"),
  "",
  `${c.modules.length} tools cover the ${byWhen.step7} step 7 features. Each tool serves several industries, so one calendar, one renewals list`,
  `or one deposits screen works for many kinds of business, in each one's own words. When step 7 arrives, a business`,
  `has the tools its industry uses switched on; any business can turn any tool on or off in Settings › Industry tools,`,
  `and turning one off hides it without removing what was recorded.`,
  "",
  H(3, "7.1 Build order"),
  "",
  `The tools that serve the most industries come first (when two serve the same number, the one with more features`,
  `goes first). They are built in five batches of five; each batch passes the gate in PHASES.md before the next starts.`,
  "",
  "| Order | Tool | Industries | Features |",
  "|---|---|---|---|"
);
buildOrder.forEach((b, k) => P(`| ${k + 1} (batch ${Math.floor(k / 5) + 1}) | ${link(b.m.name)} | ${b.inds} | ${b.feats} |`));
P(
  "",
  H(3, "7.2 What step 7 sends, and money"),
  "",
  "- **Messages.** Emails go from the CRM's own mail service. WhatsApp messages go one tap at a time from the person's",
  "  phone (a **Next person** button walks through a group). Sending WhatsApp or text messages in bulk needs a paid",
  "  messaging service; that is the owner's choice (OWNER-DECISIONS.md D18).",
  "- **Money.** The tools record deposits, balances and payment plans. Taking a card payment goes through a payment",
  "  provider or a Whop checkout link; card numbers are never kept in the CRM.",
  "- **Online booking pages** are public pages, like the business's sign-in page. They show only open times, never",
  "  another customer's name or details.",
  ""
);
P(H(3, "7.3 The tools"), "");
for (const b of buildOrder) {
  const m = b.m;
  const seen = new Set();
  const examples = feats.filter((f) => f.module === m.id && !seen.has(f.ind.id) && seen.add(f.ind.id)).slice(0, 3);
  P(H(4, m.name), "", dot(m.line), "");
  P(`- **Used by** ${b.inds} industries (${b.feats} features): ${m.industries.map((id) => indById[id].name).join(" · ")}.`);
  P(`- **For example:** ${examples.map((f) => `"${f.name}" (${f.ind.name})`).join("; ")}.`);
  P("");
}
P("---", "");

// ---------- 8
P(
  H(2, "8. Not in this build"),
  "",
  H(3, "8.1 Why some things wait"),
  "",
  `- **Health records.** Clinical notes, results, charts, X-rays and prescriptions need a records system made for them,`,
  `  with consent and safeguards that a sales and follow-up tool does not have. Health businesses can still use the CRM`,
  `  for contact details, bookings, follow-ups and reminders. Anything more waits for a privacy review`,
  `  (OWNER-DECISIONS.md D19).`,
  `- **Card details.** Card numbers and card holds belong with a payment provider. The CRM never keeps them (§7.2).`,
  `- **Licensed systems stay the record.** Bank balances, loan interest, money transfer reports, company registers,`,
  `  school grades and utility bills stay in the licensed system the business already uses. The CRM keeps the people,`,
  `  the conversations and the follow-ups around them.`,
  `- **Connections to outside websites and catalogues** (booking websites' calendars, parts catalogues, an online shop's`,
  `  cart) need agreements and connections that this build does not include.`,
  `- **Bulk WhatsApp and text messages** need a paid messaging service (OWNER-DECISIONS.md D18).`,
  `- **The cloud computer for the tax website** is a later add-on (OWNER-DECISIONS.md D10).`,
  "",
  H(3, `8.2 The "later" features`),
  "",
  `${later.length} features are marked "later". Each line says why.`,
  ""
);
for (const f of later) P(`- **${f.name}** (${link(f.ind.name)}): ${dot(f.line)}`);
P(
  "",
  H(3, "8.3 Licences and private details, by industry"),
  "",
  `${regulated.length} of the ${c.industries.length} industries carry a "Good to know" line. The CRM keeps contact, booking and follow-up`,
  `details; it does not issue licences or permits, and it does not replace a licensed system. These lines are shown on`,
  `each industry's "Where you fit" page so nobody is surprised. They are general guidance, not legal advice.`,
  ""
);
for (const s of c.sectors) {
  const inds = sectorIndustries(s.id).filter((i) => i.regulated);
  if (!inds.length) continue;
  P(`**${s.name}**`, "");
  for (const i of inds) P(`- **${i.name}:** ${dot(i.regulated)}`);
  P("");
}
P("---", "");

// ---------- 9
P(
  H(2, "9. For the builders: the file and its rules"),
  "",
  `[industries.json](industries.json) is the single source of truth for both apps. Version ${c.version}, updated ${c.updated}. Change it`,
  `only through a reviewed change that passes \`industry.catalogue_valid\` (PHASES.md, phase 2).`,
  "",
  H(3, "9.1 What is in it"),
  "",
  `- \`sectors\`: \`id\`, \`name\`, \`line\` (${c.sectors.length}).`,
  `- \`extras\`: the ${c.extras.length} Conroy extras: \`id\`, \`name\`, \`line\`, \`when\` (\`step1\` to \`step6\`, or \`meet-conroy\`), \`whenNote\``,
  "  (a note for builders, never shown: the screens work out each label from what is live, UI.md §21.3).",
  `- \`modules\`: the ${c.modules.length} Industry tools: \`id\`, \`name\`, \`line\`, \`industries\` (ids).`,
  `- \`industries\` (${c.industries.length}): \`id\`, \`name\`, \`sector\`, \`who\`, \`examples\`, \`customerWord\` and \`dealWord\` (\`one\`, \`many\`),`,
  "  `stages` (5 to 7; the last two are the won and the lost outcome), `fields` (`name`, `kind`, `why`), `features`",
  "  (`name`, `line`, `when`, and `module` on step 7 features), `extras` (`id`, `line`), `reminders`, `sampleBusiness`,",
  "  `regulated` (a note, or null) and `sources` (research addresses; never shown in the apps).",
  "- `welcomeMap`: each of Meet Conroy's 16 Welcome guesses (welcome.js) → an industry id.",
  `- \`welcomeKeywords\`: ${c.welcomeKeywords.length} groups of lower-case words that Welcome checks before \`welcomeMap\` (for example "bakery" →`,
  "  Bakeries and cake makers). Used for matching only; never shown.",
  "",
  "Meet Conroy's 16 guesses:",
  "",
  "| Welcome guess | Industry |",
  "|---|---|"
);
for (const [k, v] of Object.entries(c.welcomeMap)) P(`| \`${k}\` | ${link(indById[v].name)} |`);
P(
  "",
  H(3, "9.2 The rules the file follows"),
  "",
  "`industry.catalogue_valid` checks all of these:",
  "",
  "- It parses; `version` is 1; `updated` is a date. 9 to 14 sectors, each with 1 to 14 industries; ids are unique,",
  "  lower-case words joined by hyphens; every industry's sector exists.",
  "- Lengths: industry name ≤ 40 characters; who ≤ 100; feature name ≤ 45; feature line ≤ 110; extra line ≤ 120; stage",
  "  ≤ 22; field name ≤ 30; sector name ≤ 40 and line ≤ 90; tool name ≤ 45 and line ≤ 110.",
  "- 4 or more examples; 5 to 7 stages, none repeated, the last a lost-type stage; field kinds from text, date, choice,",
  "  yesno, money, number, phone.",
  "- 6 to 10 features, names not repeated; `when` is step2 to step7 or later; at least 3 industry-specific features",
  "  (step 7 or later); every step 7 feature names a tool that lists its industry, and no other feature names a tool.",
  "- 3 to 5 extras per industry from the 14 ids, none repeated; no two industries share an extra's sentence.",
  "- Every `welcomeMap` and `welcomeKeywords` entry points to a real industry; all 16 Welcome guesses are there.",
  `- Wording, in everything shown (all but \`sources\`, \`welcomeKeywords\` and the extras' \`whenNote\`): never "free" in any`,
  `  form, "delete", "CRM" (the app shows the business's own name), "pipeline", "sync", "automation", "lead scoring",`,
  `  "omnichannel", "KPI", "ROI" or "360"; no other software product or brand names (QuickBooks and Whop only where they`,
  `  name the real connection or checkout).`,
  "- Honesty: a step 2 feature does not promise yearly or every-term repeats, photos or files; a step 4 feature uses only",
  "  what the step 4 reports show (sales by period and by person, where leads come from, retention and due to reorder),",
  "  and sales by item or by customer are step 6 questions to the assistant; signed forms leave out health questions",
  "  (OWNER-DECISIONS.md D19); an extra's sentence does not promise more than its step builds (for example, photo to",
  "  data reads order forms, invoices, business cards and delivery slips, not IDs or passports; only the owner can \"View",
  "  as\").",
  "",
  H(3, "9.3 To settle before phase 2 starts"),
  "",
  (() => {
    let choice = 0;
    for (const i of c.industries) for (const f of i.fields) if (f.kind === "choice") choice++;
    return `- **Choice fields have no option list yet.** ${choice} fields are of kind \`choice\`; most name their options in \`why\`\n` +
      `  ("Natural, relaxed, locs, braids or short cut"). Add an \`options\` list to each in industries.json before phase 2,\n` +
      `  or show them as a short text box with the business's own list (Settings › Lists) until then.`;
  })(),
  "- **Stable field keys.** Give each field a key made from its name and kind (for example `birthday:date`), so a field",
  "  renamed in the file keeps its values, and a field with the same name and kind in two industries is one field",
  "  (§6.4). 11 names are used with two different kinds (for example Deposit received as yes or no, and as money); the",
  "  key keeps them apart.",
  "- **The stage rule** (§6.2): all but the last two stages are board columns; the last two label Won and Lost.",
  "- **Sample data maker:** one generator for all industries, from the catalogue (the sample business, its words,",
  "  stages, fields and suggested follow-ups), using made-up names and phone numbers that cannot reach a real person.",
  "- **Catalogue version per business:** each business keeps the version it chose from, so an update to the file never",
  "  changes a business's stages or fields without the owner saying so.",
  "- **Wording tests** (`wording.*`) also scan the catalogue's shown text.",
  ""
);

// reflow paragraphs and list items to 120 characters, like the other docs (tables, headings and quotes untouched)
function reflow(text, width = 120) {
  const lines = text.split("\n");
  const res = [];
  let k = 0;
  const special = (l) => /^(#{1,6} |\||> |---$|```)/.test(l);
  const item = (l) => l.match(/^(\s*)([-*]|\d+\.) /);
  while (k < lines.length) {
    const l = lines[k];
    if (!l.trim() || special(l)) { res.push(l); k++; continue; }
    const m = item(l);
    const indent = m ? " ".repeat(m[0].length) : (l.match(/^\s*/)[0]);
    let words = l.trim().split(/ +/);
    const first = m ? m[0] : indent;
    if (m) words = l.slice(m[0].length).trim().split(/ +/);
    k++;
    while (k < lines.length && lines[k].trim() && !special(lines[k]) && !item(lines[k])) { words.push(...lines[k].trim().split(/ +/)); k++; }
    let cur = first;
    let started = false;
    for (const w of words) {
      if (started && (cur + " " + w).length > width) { res.push(cur); cur = indent + w; }
      else { cur = started ? cur + " " + w : cur + w; }
      started = true;
    }
    res.push(cur);
  }
  return res.join("\n");
}
let md = reflow(out.join("\n")).replace(/\n{3,}/g, "\n\n");
if (!md.endsWith("\n")) md += "\n";
fs.writeFileSync(DOCS + "/INDUSTRIES.md", md);
console.log("bytes", Buffer.byteLength(md), "lines", md.split("\n").length);
