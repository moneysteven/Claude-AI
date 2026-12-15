// The help guide: how to do things in the CRM, in plain words. Shown on the
// Help page and given to the AI assistant, so both always say the same thing.
//
// Light formatting: **bold**, [link text](/path), lines starting "- " or
// "1. " for lists, blank lines between paragraphs.

const ARTICLES = [
  {
    id: "start",
    title: "Getting around",
    body: `The menu on the left has every part of the CRM. On a phone, scroll down to it.
- **Search** (top of every page) finds customers, leads and deals by name, phone number or email.
- **New** (top right) adds a customer, lead, deal or follow-up, or scans paperwork from a photo.
- **Dashboard** shows your follow-ups for today, sales against target, and customers who are due to reorder.
- **Help & assistant** answers questions about the CRM and can do work for you from a typed request or a photo.`,
  },
  {
    id: "customers",
    title: "Customers",
    body: `Add one with **New → Customer**, or from [Customers](/customers). Only the business name is required.
- **Looked after by** is the person on the team who looks after the customer. If you ever add sales reps with limited access, they see only their own customers unless an owner allows otherwise.
- On a customer's page: call or WhatsApp buttons, their **communication history**, open deals, follow-ups and sales.
- **Retention status** (Active, At risk, Lapsed) is worked out from when they last bought.
- To record a sale by hand, use the **Sales** card on the customer's page. With QuickBooks connected it also becomes a QuickBooks invoice.
- People with limited access can't delete customers; ask someone with full access.`,
  },
  {
    id: "leads",
    title: "Leads (possible customers)",
    body: `A lead is a business that might buy but hasn't yet. Add one with **New → Lead**.
- Move it along with its **Status**: New, Contacted, Qualified or Not a fit.
- When they're ready to buy, open the lead and press **Convert to customer**. Its history comes along, and you can open a deal at the same time.
- Leads nobody has picked up yet can be taken by anyone with **Assign to me**.`,
  },
  {
    id: "pipeline",
    title: "Sales pipeline and deals",
    body: `A deal is a sale you're working on, like "Weekly shrimp supply for Ocean Grill". See them all on the [Sales pipeline](/pipeline).
- Stages: New opportunity → Qualified → Samples sent → Quote sent → Negotiation → **Won** or **Lost**.
- Change a deal's stage from its card on the pipeline or on the deal's page.
- When you mark a deal **Won**, it can become an estimate or invoice in QuickBooks automatically (the owner chooses which in Settings).
- When you mark one **Lost**, you're asked why, so the reports can show the most common reasons.`,
  },
  {
    id: "followups",
    title: "Follow-up reminders",
    body: `Follow-ups are reminders to call, visit or check on someone. See yours under [Follow-ups](/tasks).
- Add one with **New → Follow-up**, from any customer, lead or deal page, or when you log a conversation.
- They can repeat every week, every 2 weeks or every month; ticking one done schedules the next.
- **Snooze** moves one to a later day.
- If email is set up, you get a morning email with what's due.`,
  },
  {
    id: "history",
    title: "Logging calls, WhatsApps and visits",
    body: `Every conversation goes in the **communication history**, so anyone covering for you knows what was said.
- On a customer, lead or deal page, use **Log a conversation**: choose call, WhatsApp, email, SMS, meeting, site visit or note, and write a short summary.
- You can add a follow-up date in the same form.
- [Communication](/activities) shows everything logged across the business.`,
  },
  {
    id: "reports",
    title: "Reports",
    body: `- [Sales performance](/reports/sales): each person's sales against target, won and lost deals, win rate, and where leads come from.
- [Customer retention](/reports/retention): how many customers are Active, At risk or Lapsed, the retention rate, and the **due to reorder** list: regular buyers who have gone quiet compared with how often they usually order.
- Everyone with full access sees the whole team; people with limited access see their own figures.`,
  },
  {
    id: "quickbooks",
    title: "QuickBooks",
    body: `QuickBooks keeps the accounting: invoicing, payments, expenses, payroll, financial reports and tax. The CRM shares customers and sales with it.
- Once an owner connects QuickBooks on [QuickBooks & data](/data), new and edited customers, won deals and sales recorded in the CRM go to QuickBooks by themselves, and invoices, sales receipts and unpaid balances come back.
- **QuickBooks Desktop** (installed on a computer or server) connects through Intuit's free Web Connector on the computer with QuickBooks. It checks in every 5 minutes while that computer is on, so changes reach QuickBooks within a few minutes. If that computer is off, nothing is lost: changes wait in the CRM.
- **QuickBooks Online** connects with a sign-in to Intuit; changes go straight away.
- The CRM never emails invoices to customers and never deletes anything in QuickBooks. The office reviews and sends invoices from QuickBooks.
- If something couldn't be sent (for example, QuickBooks didn't recognise a product), it's listed on the QuickBooks & data page with the reason and a **Try again** button.
- If an owner chose so, invoices from people with limited access wait for approval on the QuickBooks & data page.
- Without a connection, use the file imports and exports on the same page.`,
  },
  {
    id: "assistant",
    title: "The assistant and scanning paperwork",
    body: `Open **Help & assistant** in the menu and type what you need, like you'd ask a colleague:
- "Who should I call today?"
- "Add a lead: Blue Water Cafe in Negril, contact Marsha, 876-555-0199, wants fish and shrimp"
- "Log that I called Ocean Grill and they want 20 lb of shrimp next Friday; remind me Thursday"
- "How do I mark a deal as lost?"
- It can also draft WhatsApp messages, emails and quotes for you to send.

**Paperwork from a photo:** press **Take a photo** (or **Choose a file** for a photo or PDF already on your phone or computer), then say what to do with it, for example "record this order for Ocean Grill" or "add this business card as a lead". The assistant reads the paper and prepares the entries.

**Nothing is saved until you press Confirm.** Each change appears as a card you can check and correct first. The assistant only sees the records you're allowed to see.

**"The assistant is paused"** means the company's AI account needs topping up. Everything else keeps working; an owner tops it up from Services & billing.`,
  },
  {
    id: "account",
    title: "Your account, password and two-step sign-in",
    body: `Open [My account](/account) by clicking your name at the bottom of the menu.
- Signing in needs your password and a 6-digit code from the authenticator app on your phone.
- **New phone?** Use "Move to a new phone" on My account while you still have the old one. If you've lost it, sign in with one of your recovery codes, or ask an owner to reset your two-step sign-in.
- You're signed out after a while without activity, to protect a phone or computer left open.`,
  },
  {
    id: "roles",
    title: "Who can do what",
    body: `Everyone signs in with their own email address, password and two-step code. Your access is shown on [My account](/account).
- **Owner (full access):** everything, including QuickBooks and the accounting options, the team, settings, data downloads and the Security page.
- **Operations:** sees and can change every customer, lead, deal, follow-up and conversation, and sees team reports. QuickBooks, downloads, the team, settings and security stay with full-access people.
- **Sales manager** and **Sales representative:** for a sales team, if you ever have one. Managers see everyone's customers; reps see only their own.
- An owner can change anyone's access on the Team page.`,
  },
  {
    id: "owner",
    title: "For owners (full access)",
    body: `- [Team](/team): add people, set roles and targets, pause or deactivate someone, sign them out everywhere, reset their two-step sign-in, or hand their customers to someone else.
- [Settings](/settings): two-step rules, what people with limited access can see, download or delete, the unusual-activity alert, QuickBooks sync choices, the assistant, and the choices offered in forms.
- [Security](/security): sign-ins, failed attempts, downloads, deletions, assistant actions and alerts.
- [QuickBooks & data](/data): connect QuickBooks (Desktop or Online), approve invoices that are waiting, import and export files.
- [Services & billing](/billing): the outside services the CRM uses, what each costs, what it sees and where to pay. Add the account and next payment date to get a reminder before it's due.`,
  },
  {
    id: "billing",
    title: "Services & billing: what the CRM runs on and who you pay",
    body: `The CRM itself has no subscription. In the background it uses:
- **The server:** the one bill that keeps the CRM running. Services & billing says who it's paid to and how often (a hosted server can be paid a year at a time).
- **AI assistant and photo reading (Anthropic, Claude):** prepaid credit, with no monthly charge. Buy it in the Claude Console (platform.claude.com → Settings → Billing), for example a year's worth at once, then record it under **Prepaid credit** on Services & billing: the CRM counts down what the assistant uses and warns the owners when it runs low and a month before it expires (credit lasts a year). If it runs out, only the assistant pauses.
- **QuickBooks (Intuit):** you already own QuickBooks; the connection to the CRM costs nothing extra.
- **Reminder emails:** sent from an email account; a free Gmail account works.

Owners open [Services & billing](/billing) (in the menu, under Owner) for each service's billing page. Add the account it's under and the next payment date: you get a reminder in the CRM and by email before it's due (a week ahead for monthly bills, a month and a week ahead for yearly ones) and on the day, and **Paid** moves the date on. Add anything else (a web address renewal, a support plan) under **Other bills**. Never type passwords or card numbers there.`,
  },
];

function escape(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
}

// Bold and same-site links only, applied after escaping.
function inline(text) {
  return escape(text)
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/\[([^\]]+)\]\((\/[^)\s]*)\)/g, (m, label, href) => (href.startsWith("//") ? label : `<a href="${href}">${label}</a>`));
}

function toHtml(body) {
  const out = [];
  let list = null;
  const close = () => {
    if (list) out.push(`</${list}>`);
    list = null;
  };
  for (const raw of String(body).split("\n")) {
    const line = raw.trim();
    const bullet = /^- (.*)$/.exec(line);
    const numbered = /^\d+\. (.*)$/.exec(line);
    if (bullet || numbered) {
      const kind = bullet ? "ul" : "ol";
      if (list !== kind) {
        close();
        out.push(`<${kind}>`);
        list = kind;
      }
      out.push(`<li>${inline((bullet || numbered)[1])}</li>`);
    } else if (!line) {
      close();
    } else {
      close();
      out.push(`<p>${inline(line)}</p>`);
    }
  }
  close();
  return out.join("\n");
}

function asText() {
  return ARTICLES.map((a) => `## ${a.title}\n${a.body}`).join("\n\n");
}

module.exports = { ARTICLES, toHtml, asText };
