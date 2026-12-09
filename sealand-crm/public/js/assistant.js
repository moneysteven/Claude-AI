// The assistant page: conversation, photos and PDFs, and confirmation cards.
// Everything the assistant says is shown as text (escaped, with only bold,
// lists and links to this site's own pages turned into formatting).
(function () {
  "use strict";

  const root = document.getElementById("assistant");
  if (!root) return;

  const log = document.getElementById("chat-log");
  const empty = document.getElementById("chat-empty");
  const form = document.getElementById("composer");
  const input = document.getElementById("chat-input");
  const sendBtn = document.getElementById("send-btn");
  const attachBox = document.getElementById("attachments");
  const usage = document.getElementById("usage");
  const photoInput = document.getElementById("photo-input");
  const fileInput = document.getElementById("file-input");

  let chatId = root.dataset.chatId || "";
  let context = root.dataset.contextKind ? { kind: root.dataset.contextKind, id: root.dataset.contextId } : null;
  let files = []; // { name, type, data (base64), preview }
  let sending = false;

  const MAX_FILES = 4;
  const MAX_EDGE = 2576; // the most detail the AI model uses
  const MAX_PIXELS = 3.7e6;

  // ---------- safe formatting ----------

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  }

  function inline(text) {
    return esc(text)
      .replace(/`([^`]+)`/g, "<code>$1</code>")
      .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
      .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (m, label, href) => {
        // Only this site's own pages become links.
        const h = href.replace(/&amp;/g, "&");
        if (/^\/(?!\/|\\)[\w\-./?=&#%]*$/.test(h)) return `<a href="${esc(h)}">${label}</a>`;
        return `${label} (${esc(h)})`;
      });
  }

  function markdown(text) {
    const out = [];
    let list = null;
    let para = [];
    const flush = () => {
      if (para.length) out.push(`<p>${para.map(inline).join("<br>")}</p>`);
      para = [];
    };
    const close = () => {
      if (list) out.push(`</${list}>`);
      list = null;
    };
    for (const raw of String(text || "").split("\n")) {
      const line = raw.replace(/\s+$/, "");
      const bullet = /^\s*[-*•]\s+(.*)$/.exec(line);
      const num = /^\s*\d+[.)]\s+(.*)$/.exec(line);
      const head = /^#{1,4}\s+(.*)$/.exec(line);
      if (bullet || num) {
        flush();
        const kind = bullet ? "ul" : "ol";
        if (list !== kind) {
          close();
          out.push(`<${kind}>`);
          list = kind;
        }
        out.push(`<li>${inline((bullet || num)[1])}</li>`);
      } else if (head) {
        flush();
        close();
        out.push(`<p><strong>${inline(head[1])}</strong></p>`);
      } else if (!line.trim()) {
        flush();
        close();
      } else {
        close();
        para.push(line);
      }
    }
    flush();
    close();
    return out.join("");
  }

  // ---------- rendering ----------

  function el(tag, cls, html) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (html !== undefined) e.innerHTML = html;
    return e;
  }

  function scrollDown() {
    log.scrollTop = log.scrollHeight;
  }

  function fileThumb(f) {
    if (f.type === "application/pdf") return `<span class="thumb thumb-pdf">PDF<br><small>${esc(f.label || "")}</small></span>`;
    const src = f.preview || `/assistant/files/${encodeURIComponent(f.name)}`;
    const link = f.name ? `/assistant/files/${encodeURIComponent(f.name)}` : "";
    const img = `<img class="thumb" src="${esc(src)}" alt="${esc(f.label || "Photo")}">`;
    return link ? `<a href="${esc(link)}" target="_blank" rel="noopener">${img}</a>` : img;
  }

  function addItem(item) {
    if (empty) empty.hidden = true;
    let node;
    if (item.role === "user") {
      node = el("div", "msg msg-user");
      const thumbs = (item.files || []).map(fileThumb).join("");
      node.innerHTML = (thumbs ? `<div class="msg-files">${thumbs}</div>` : "") + (item.text ? `<div class="msg-text">${markdown(item.text)}</div>` : "");
    } else if (item.role === "assistant") {
      node = el("div", "msg msg-bot", `<div class="msg-text">${markdown(item.text)}</div>`);
    } else if (item.role === "error") {
      node = el("div", "msg msg-error", `<span aria-hidden="true">!</span> ${esc(item.text)}`);
    } else if (item.role === "action") {
      node = renderCard(item.action);
    }
    if (node) log.appendChild(node);
    return node;
  }

  function fieldInput(f, id) {
    const val = f.value == null ? "" : String(f.value);
    if (f.type === "textarea") return `<textarea id="${id}" name="${esc(f.key)}" rows="2">${esc(val)}</textarea>`;
    if (f.type === "select") {
      const opts = (f.options || []).map((o) => (typeof o === "string" ? { value: o, label: o || "—" } : o));
      if (val && !opts.some((o) => o.value === val)) opts.unshift({ value: val, label: val });
      return `<select id="${id}" name="${esc(f.key)}">${opts.map((o) => `<option value="${esc(o.value)}"${o.value === val ? " selected" : ""}>${esc(o.label)}</option>`).join("")}</select>`;
    }
    const type = ["date", "number", "email", "tel", "datetime-local"].includes(f.type) ? f.type : "text";
    return `<input id="${id}" type="${type}" name="${esc(f.key)}" value="${esc(val)}"${type === "number" ? ' step="0.01" min="0"' : ""}>`;
  }

  function money(n) {
    return Number(n || 0).toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: 2 });
  }

  function renderCard(a) {
    const card = el("div", `action-card status-${a.status}`);
    card.dataset.id = a.id;
    const c = a.card || {};
    const pending = a.status === "pending";
    let html = `<div class="action-head"><span class="action-title">${esc(c.title)}</span>`;
    if (c.target) html += ` <a class="action-target" href="${esc(c.target.link)}">${esc(c.target.label)}</a>`;
    html += "</div>";
    if ((c.fields || []).length) {
      html += '<div class="action-fields">';
      c.fields.forEach((f, i) => {
        const id = `f-${a.id}-${i}`;
        html += `<label for="${id}"><span>${esc(f.label)}</span>${pending ? fieldInput(f, id) : `<span class="value">${esc(f.value === "" ? "—" : f.options ? labelFor(f) : f.value)}</span>`}</label>`;
      });
      html += "</div>";
    }
    if ((c.lines || []).length) {
      html += '<table class="table compact action-lines"><thead><tr><th>Product</th><th class="num">Qty</th><th class="num">Price</th><th class="num">Amount</th></tr></thead><tbody>';
      for (const l of c.lines) {
        html += `<tr><td>${esc(l.product || "")}${l.description ? `<div class="muted small">${esc(l.description)}</div>` : ""}</td><td class="num">${esc(l.quantity)}</td><td class="num">${money(l.unitPrice)}</td><td class="num">${money(l.amount)}</td></tr>`;
      }
      html += "</tbody></table>";
    }
    if ((c.facts || []).length) html += `<dl class="action-facts">${c.facts.map((f) => `<div><dt>${esc(f[0])}</dt><dd>${esc(f[1])}</dd></div>`).join("")}</dl>`;
    if (c.note && pending) html += `<p class="action-note">${esc(c.note)}</p>`;
    if (a.error) html += `<p class="action-error" role="alert">${esc(a.error)}</p>`;
    if (pending) {
      html += '<div class="action-buttons"><button type="button" class="btn btn-good" data-act="confirm">✓ Confirm and save</button><button type="button" class="btn" data-act="cancel">Cancel</button></div>';
    } else if (a.status === "done") {
      html += `<p class="action-done"><span aria-hidden="true">✓</span> Saved. ${a.result && a.result.link ? `<a href="${esc(a.result.link)}">Open</a>` : ""}</p>`;
    } else if (a.status === "cancelled") {
      html += '<p class="action-cancelled">Cancelled. Nothing was saved.</p>';
    }
    card.innerHTML = html;
    return card;
  }

  function labelFor(f) {
    const o = (f.options || []).find((x) => (typeof x === "string" ? x : x.value) === f.value);
    return o ? (typeof o === "string" ? o : o.label) : f.value;
  }

  // ---------- talking to the server ----------

  async function post(url, body) {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(body || {}),
      credentials: "same-origin",
    });
    let data = null;
    try {
      data = await res.json();
    } catch (e) {
      data = null;
    }
    if (!data) {
      if (res.status === 413) return { error: "Those attachments are too big together. Send fewer photos at a time." };
      if (res.redirected || res.status === 401 || res.status === 403) return { error: "You've been signed out. Sign in again (copy your message first)." };
      return { error: "Couldn't reach the CRM. Check your connection and try again." };
    }
    return data;
  }

  log.addEventListener("click", async (e) => {
    const btn = e.target.closest("button[data-act]");
    if (!btn) return;
    const card = btn.closest(".action-card");
    const id = card.dataset.id;
    const values = {};
    card.querySelectorAll("input[name], textarea[name], select[name]").forEach((f) => {
      values[f.name] = f.value;
    });
    card.querySelectorAll("button").forEach((b) => (b.disabled = true));
    btn.textContent = btn.dataset.act === "confirm" ? "Saving…" : "Cancelling…";
    const data = await post(`/assistant/cards/${encodeURIComponent(id)}/${btn.dataset.act}`, btn.dataset.act === "confirm" ? { values } : {});
    if (data.action) {
      // Keep what the person typed if saving was refused.
      const fresh = renderCard(data.action);
      if (data.action.status === "pending") {
        fresh.querySelectorAll("input[name], textarea[name], select[name]").forEach((f) => {
          if (values[f.name] !== undefined) f.value = values[f.name];
        });
      }
      card.replaceWith(fresh);
    } else {
      card.querySelectorAll("button").forEach((b) => (b.disabled = false));
      btn.textContent = btn.dataset.act === "confirm" ? "✓ Confirm and save" : "Cancel";
      window.alert(data.error || "That didn't work. Try again.");
    }
  });

  function setBusy(on) {
    sending = on;
    sendBtn.disabled = on;
    input.disabled = on;
    photoInput.disabled = on;
    fileInput.disabled = on;
    let dots = document.getElementById("thinking");
    if (on && !dots) {
      dots = el("div", "msg msg-bot thinking", '<span class="dot"></span><span class="dot"></span><span class="dot"></span> <span class="muted small">Working on it…</span>');
      dots.id = "thinking";
      log.appendChild(dots);
      scrollDown();
    } else if (!on && dots) {
      dots.remove();
    }
  }

  function rememberChat(id, title) {
    const list = document.getElementById("chat-list");
    if (!list || list.querySelector(`a[href="/assistant?chat=${id}"]`)) return;
    const none = document.getElementById("chat-list-empty");
    if (none) none.remove();
    const li = el("li", "current");
    li.innerHTML = `<a href="/assistant?chat=${esc(id)}">${esc(title)}</a> <span class="muted small">today</span>`;
    list.prepend(li);
  }

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (sending) return;
    const text = input.value.trim();
    if (!text && !files.length) {
      input.focus();
      return;
    }
    const sentFiles = files;
    const bubble = addItem({ role: "user", text, files: sentFiles.map((f) => ({ type: f.type, label: f.label, preview: f.preview })) });
    input.value = "";
    files = [];
    drawAttachments();
    setBusy(true);
    const data = await post("/assistant/send", {
      chatId,
      text,
      context,
      files: sentFiles.map((f) => ({ name: f.label, type: f.type, data: f.data })),
    });
    setBusy(false);
    if (data.error && !data.items) {
      // The message wasn't kept: take it off the screen and give it back to edit or resend.
      if (bubble) bubble.remove();
      if (!log.querySelector(".msg, .action-card") && empty) empty.hidden = false;
      addItem({ role: "error", text: data.error + (data.retry ? " Your message is back in the box to send again." : "") });
      // Give the message back so nothing typed is lost.
      if (!input.value) input.value = text;
      if (!files.length) {
        files = sentFiles;
        drawAttachments();
      }
    } else {
      if (data.chatId && data.chatId !== chatId) {
        chatId = data.chatId;
        history.replaceState(null, "", `/assistant?chat=${encodeURIComponent(chatId)}`);
        rememberChat(chatId, data.title || text || "Conversation");
      }
      // The first item echoes the person's own message, already shown.
      (data.items || []).slice(1).forEach(addItem);
      if (usage && data.left !== undefined && data.left !== null && Number.isFinite(data.left)) usage.textContent = `${data.left} message${data.left === 1 ? "" : "s"} left today`;
    }
    context = null;
    const ctx = document.getElementById("chat-context");
    if (ctx) ctx.remove();
    scrollDown();
    input.focus();
  });

  input.addEventListener("keydown", (e) => {
    // Enter sends on computers; Shift+Enter (and the phone keyboard's return) makes a new line.
    if (e.key === "Enter" && !e.shiftKey && !("ontouchstart" in window)) {
      e.preventDefault();
      form.requestSubmit ? form.requestSubmit() : form.dispatchEvent(new Event("submit"));
    }
  });

  const clearCtx = document.getElementById("clear-context");
  if (clearCtx) {
    clearCtx.addEventListener("click", () => {
      context = null;
      document.getElementById("chat-context").remove();
    });
  }

  document.querySelectorAll("[data-suggest]").forEach((b) => {
    b.addEventListener("click", () => {
      input.value = b.dataset.suggest;
      if (b.dataset.photo) photoInput.click();
      else input.focus();
    });
  });

  // ---------- photos and files ----------

  function readAsDataURL(file) {
    return new Promise((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(String(r.result));
      r.onerror = () => reject(r.error);
      r.readAsDataURL(file);
    });
  }

  function loadImage(src) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error("unreadable"));
      img.src = src;
    });
  }

  // Phone photos are large: shrink them to the detail the AI uses, as JPEG.
  async function prepareImage(file) {
    const url = await readAsDataURL(file);
    const img = await loadImage(url);
    let w = img.naturalWidth;
    let h = img.naturalHeight;
    const scale = Math.min(1, MAX_EDGE / Math.max(w, h), Math.sqrt(MAX_PIXELS / (w * h)));
    w = Math.max(1, Math.round(w * scale));
    h = Math.max(1, Math.round(h * scale));
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0, w, h);
    const out = canvas.toDataURL("image/jpeg", 0.85);
    return { type: "image/jpeg", data: out.split(",")[1], preview: out, label: (file.name || "Photo").replace(/\.[^.]+$/, "") + ".jpg" };
  }

  async function preparePdf(file) {
    if (file.size > 8 * 1024 * 1024) throw new Error("That PDF is bigger than 8 MB. Send just the pages you need.");
    const url = await readAsDataURL(file);
    return { type: "application/pdf", data: url.split(",")[1], preview: "", label: file.name || "Document.pdf" };
  }

  async function addFiles(list) {
    for (const file of Array.from(list || [])) {
      if (files.length >= MAX_FILES) {
        window.alert(`You can attach up to ${MAX_FILES} at a time.`);
        break;
      }
      try {
        if (file.type === "application/pdf") files.push(await preparePdf(file));
        else if (/^image\//.test(file.type) || !file.type) files.push(await prepareImage(file));
        else window.alert("Only photos and PDF files can be attached.");
      } catch (err) {
        window.alert(err && err.message && err.message !== "unreadable" ? err.message : "Couldn't read that photo. Try taking it again, or choose a JPEG or PNG.");
      }
    }
    drawAttachments();
    input.focus();
  }

  function drawAttachments() {
    attachBox.innerHTML = "";
    attachBox.hidden = !files.length;
    files.forEach((f, i) => {
      const item = el("div", "attachment");
      item.innerHTML = `${f.type === "application/pdf" ? `<span class="thumb thumb-pdf">PDF<br><small>${esc(f.label)}</small></span>` : `<img class="thumb" src="${esc(f.preview)}" alt="${esc(f.label)}">`}<button type="button" class="remove" aria-label="Remove ${esc(f.label)}">×</button>`;
      item.querySelector(".remove").addEventListener("click", () => {
        files.splice(i, 1);
        drawAttachments();
      });
      attachBox.appendChild(item);
    });
    if (files.length && !input.value) input.placeholder = "What should I do with this? e.g. “Record this order for Ocean Grill”";
  }

  photoInput.addEventListener("change", () => {
    addFiles(photoInput.files);
    photoInput.value = "";
  });
  fileInput.addEventListener("change", () => {
    addFiles(fileInput.files);
    fileInput.value = "";
  });

  // ---------- an earlier conversation ----------

  async function loadChat() {
    if (!chatId) return;
    const res = await fetch(`/assistant/chats/${encodeURIComponent(chatId)}`, { headers: { Accept: "application/json" }, credentials: "same-origin" });
    if (!res.ok) {
      chatId = "";
      if (empty) empty.hidden = false;
      return;
    }
    const data = await res.json();
    (data.items || []).forEach(addItem);
    scrollDown();
  }

  loadChat();
})();
