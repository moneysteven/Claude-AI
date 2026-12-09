/* Fills shared page details from site.config.js:
   - [data-config="KEY"]   text from the config (placeholders stay marked)
   - [data-wa]             WhatsApp links (falls back to contact.html#whatsapp)
   - [data-announce]       the lines in the plum bar (ANNOUNCEMENT)
   - [data-year]           the current year */

import { $$, isPlaceholder, placeholder, getPath, whatsappUrl } from "./utils.js";

function renderValue(value, type, key) {
  if (isPlaceholder(value)) {
    const text = typeof value === "string" && value.trim() ? value : `[Owner to fill in: ${key}]`;
    return placeholder(text);
  }
  const text = String(value);
  if (type === "tel") {
    const a = document.createElement("a");
    a.href = `tel:+${text.replace(/\D/g, "")}`;
    a.textContent = text;
    return a;
  }
  if (type === "email") {
    const a = document.createElement("a");
    a.href = `mailto:${text}`;
    a.textContent = text;
    return a;
  }
  return document.createTextNode(text);
}

export function bindConfig(config) {
  $$("[data-config]").forEach((el) => {
    const key = el.dataset.config;
    el.replaceChildren(renderValue(getPath(config, key), el.dataset.configType, key));
  });

  bindWhatsApp(config);

  $$("[data-year]").forEach((el) => { el.textContent = String(new Date().getFullYear()); });

  bindAnnouncement(config.ANNOUNCEMENT);
}

/* The plum bar: first line, the middle ones (hidden on phones), last line */
function bindAnnouncement(lines) {
  const text = document.querySelector("[data-announce] .announce__text");
  const items = Array.isArray(lines) ? lines.filter((l) => typeof l === "string" && l.trim() && !isPlaceholder(l)) : [];
  if (!text || !items.length) return;
  const sep = () => {
    const el = document.createElement("span");
    el.className = "announce__sep";
    const pause = document.createElement("span");
    pause.className = "visually-hidden";
    pause.textContent = ", ";
    el.append(pause);
    return el;
  };
  const parts = [document.createTextNode(items[0])];
  if (items.length > 2) {
    const more = Object.assign(document.createElement("span"), { className: "announce__more" });
    items.slice(1, -1).forEach((l) => more.append(sep(), l));
    parts.push(more);
  }
  if (items.length > 1) parts.push(sep(), document.createTextNode(items[items.length - 1]));
  text.replaceChildren(...parts);
}

/* WhatsApp links. With a valid number: wa.me link that opens in a new tab.
   Without one: the link keeps pointing at contact.html#whatsapp, and elements
   marked data-wa-notice show "[Owner to fill in: WhatsApp number]". */
export function bindWhatsApp(config, root = document) {
  const wa = config.WHATSAPP_MESSAGES || {};
  $$("[data-wa]", root).forEach((el) => {
    const message = el.dataset.waText || wa.general || "";
    const url = whatsappUrl(config, message);
    if (url) {
      el.href = url;
      el.target = "_blank";
      el.rel = "noopener";
      if (!el.querySelector(".visually-hidden")) {
        const note = document.createElement("span");
        note.className = "visually-hidden";
        note.textContent = " (opens WhatsApp)";
        el.append(note);
      }
      el.nextElementSibling?.classList.contains("wa-missing") && el.nextElementSibling.remove();
    } else if (el.hasAttribute("data-wa-notice") && !el.nextElementSibling?.classList.contains("wa-missing")) {
      const notice = document.createElement("span");
      notice.className = "wa-missing";
      notice.append(placeholder("[Owner to fill in: WhatsApp number]"));
      el.after(notice);
    }
  });
}
