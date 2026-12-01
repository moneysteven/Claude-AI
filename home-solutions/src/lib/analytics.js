// Anonymous site events that come from links anywhere on the page (one
// delegated listener): call / directions / WhatsApp / Instagram taps and
// "Use my location". Only the branch slug is sent, never the number tapped.
// Section-specific events (filters, finishes, estimator steps…) call track()
// in their own index.js. Everything is a no-op when the backend is off.
import { enabled, track } from "./backend.js";

export function initAnalytics(B) {
  if (!enabled) return;
  const digits = (s) => String(s).replace(/\D/g, "");
  const branchOfTel = (href) => {
    const d = digits(href);
    return B.branches.find((b) => b.phones.some((p) => digits(p) === d))?.id;
  };
  const branchOf = (el) => el.closest("[data-br-card]")?.dataset.brCard;

  document.addEventListener("click", (e) => {
    const el = e.target.closest?.("a[href], [data-br-locate], [data-est-wa], [data-bk-wa]");
    if (!el) return;
    if (el.matches("[data-br-locate]")) return track("use_my_location");
    if (el.matches("[data-est-wa], [data-bk-wa]")) return track("whatsapp_tapped", { where: el.matches("[data-est-wa]") ? "estimator" : "booking" });
    const href = el.getAttribute("href") || "";
    if (href.startsWith("tel:")) {
      const branch = branchOfTel(href);
      track("call_tapped", branch ? { branch } : {});
    } else if (/google\.[a-z.]+\/maps/.test(href)) {
      const branch = branchOf(el) || B.branches.find((b) => href.includes(encodeURIComponent(b.address)))?.id;
      track("directions_tapped", branch ? { branch } : {});
    } else if (/(^|\/\/)(wa\.me|api\.whatsapp\.com)\//.test(href)) track("whatsapp_tapped");
    else if (/instagram\.com/.test(href)) track("instagram_tapped");
  }, true);

  track("page_view", { path: location.pathname || "/" });
}
