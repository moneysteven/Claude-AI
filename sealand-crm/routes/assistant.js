// Help & assistant: the help guide, and the AI assistant that answers
// questions and does work from typed requests, photos and PDFs.

const express = require("express");
const assistant = require("../lib/ai/assistant");
const guide = require("../lib/guide");
const db = require("../lib/db");
const access = require("../lib/access");

const router = express.Router();
router.use((req, res, next) => {
  res.locals.nav = "assistant";
  next();
});

// Photos arrive as JSON (base64), so this route takes larger bodies than forms.
const json = express.json({ limit: "48mb" });

function available(req, res, next) {
  const st = assistant.status(req.user);
  if (st.configured && st.enabled) return next();
  res.status(503).json({ error: st.configured ? "The owner has turned the assistant off." : "The assistant isn't set up yet." });
}

// Where the person came from (a customer's page, say), if they may see it.
function contextFrom(query) {
  for (const kind of ["customer", "lead", "deal"]) {
    const id = query[kind];
    if (!id) continue;
    const table = { customer: db.customers, lead: db.leads, deal: db.deals }[kind];
    return { kind, id: String(id), record: table.get(String(id)) };
  }
  return null;
}

router.get("/assistant", (req, res) => {
  const ctx = contextFrom(req.query);
  const visible = ctx && ctx.record && access[ctx.kind](req.user, ctx.record);
  const chatId = String(req.query.chat || "");
  res.render("assistant", {
    title: "Help & assistant",
    status: assistant.status(req.user),
    chats: assistant.listChats(req.user),
    chatId: assistant.conversation(req.user, chatId) ? chatId : "",
    context: visible ? { kind: ctx.kind, id: ctx.id, name: ctx.record.name || ctx.record.title } : null,
    wantPhoto: req.query.photo === "1",
    articles: guide.ARTICLES.slice(0, 4),
  });
});

router.get("/help", (req, res) => {
  res.locals.nav = "assistant";
  res.render("help", { title: "Help guide", articles: guide.ARTICLES, toHtml: guide.toHtml, status: assistant.status(req.user) });
});

router.get("/assistant/chats/:id", (req, res) => {
  const convo = assistant.conversation(req.user, req.params.id);
  if (!convo) return res.status(404).json({ error: "That conversation doesn't exist any more." });
  res.json(convo);
});

router.post("/assistant/chats/:id/delete", (req, res) => {
  assistant.deleteChat(req.user, req.params.id);
  if (req.get("accept") && req.get("accept").includes("application/json")) return res.json({ ok: true });
  req.flash("success", "Conversation deleted.");
  res.redirect("/assistant");
});

router.post("/assistant/send", json, available, async (req, res, next) => {
  try {
    const b = req.body || {};
    const context = b.context && ["customer", "lead", "deal"].includes(b.context.kind) ? { kind: b.context.kind, id: String(b.context.id || "") } : null;
    const result = await assistant.send(req, { chatId: b.chatId ? String(b.chatId) : "", text: b.text, files: b.files, context });
    res.status(result.error ? (result.retry ? 502 : 400) : 200).json(result);
  } catch (err) {
    next(err);
  }
});

router.post("/assistant/cards/:id/confirm", json, (req, res) => {
  const values = req.body && typeof req.body.values === "object" && req.body.values ? req.body.values : {};
  const result = assistant.confirmAction(req, req.params.id, values);
  res.status(result.error && !result.action ? 400 : 200).json(result);
});

router.post("/assistant/cards/:id/cancel", (req, res) => {
  const result = assistant.cancelAction(req.user, req.params.id);
  res.status(result.error ? 400 : 200).json(result);
});

router.get("/assistant/files/:name", (req, res) => {
  const file = assistant.uploadPath(req.user, req.params.name);
  if (!file) return res.status(404).send("Not found");
  res.set({ "Cache-Control": "private, no-store", "Content-Disposition": "inline", "X-Content-Type-Options": "nosniff" });
  res.sendFile(file);
});

module.exports = router;
