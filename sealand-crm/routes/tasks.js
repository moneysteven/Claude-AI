const express = require("express");
const db = require("../lib/db");
const auth = require("../lib/auth");
const config = require("../lib/config");
const models = require("../lib/models");
const time = require("../lib/time");
const reminders = require("../lib/reminders");
const access = require("../lib/access");

const router = express.Router();
router.use((req, res, next) => {
  res.locals.nav = "tasks";
  next();
});

function safeBack(value, fallback = "/tasks") {
  const v = String(value || "");
  return v.startsWith("/") && !v.startsWith("//") && !v.startsWith("/\\") ? v : fallback;
}

function load(req, res, next) {
  const task = db.tasks.get(req.params.id);
  if (!task) return next("route");
  if (!auth.canEdit(req.user, "task", task)) {
    req.flash("error", "That follow-up belongs to someone else.");
    return res.redirect(safeBack(req.body && req.body.returnTo));
  }
  req.task = task;
  next();
}

router.get("/", (req, res) => {
  const teamView = auth.can(req.user, "reports.team");
  const who = teamView ? String(req.query.who || "me") : "me";
  const show = req.query.show === "done" ? "done" : "open";
  const ref = time.today();
  const mine = (t) => (who === "me" ? t.assignedTo === req.user.id : who === "all" ? true : t.assignedTo === who);
  const tasks = db.tasks.all().filter(mine);

  const open = tasks.filter((t) => !t.done).sort((a, b) => a.dueDate.localeCompare(b.dueDate) || (b.priority === "high") - (a.priority === "high"));
  const groups =
    show === "open"
      ? [
          { key: "overdue", label: "Overdue", items: open.filter((t) => t.dueDate < ref) },
          { key: "today", label: "Due today", items: open.filter((t) => t.dueDate === ref) },
          { key: "week", label: "Next 7 days", items: open.filter((t) => t.dueDate > ref && t.dueDate <= time.addDays(ref, 7)) },
          { key: "later", label: "Later", items: open.filter((t) => t.dueDate > time.addDays(ref, 7)) },
        ]
      : [
          {
            key: "done",
            label: "Completed in the last 30 days",
            items: tasks
              .filter((t) => t.done && t.completedAt && time.localDate(t.completedAt) >= time.addDays(ref, -30))
              .sort((a, b) => b.completedAt.localeCompare(a.completedAt)),
          },
        ];

  res.render("tasks/index", {
    title: "Follow-ups",
    groups,
    who,
    show,
    teamView,
    users: models.activeUsers(),
    reminderEmail: reminders.isConfigured(),
    reminderHour: reminders.REMINDER_HOUR,
  });
});

router.post("/", (req, res) => {
  const body = { ...req.body };
  if (!auth.can(req.user, "records.editAll")) body.assignedTo = req.user.id;
  if (body.customerId && !access.customer(req.user, db.customers.get(body.customerId))) body.customerId = "";
  if (body.leadId && !access.lead(req.user, db.leads.get(body.leadId))) body.leadId = "";
  if (body.dealId && !access.deal(req.user, db.deals.get(body.dealId))) body.dealId = "";
  models.createTask(body, req.user);
  req.flash("success", `Follow-up scheduled for ${time.fmtDate(time.isDay(body.dueDate) ? body.dueDate : time.today())}.`);
  res.redirect(safeBack(req.body.returnTo));
});

router.post("/send-reminders", auth.requirePermission("reports.team"), async (req, res, next) => {
  try {
    if (!reminders.isConfigured()) {
      req.flash("error", "Reminder emails aren't set up yet: add the SMTP settings to the server's .env file.");
    } else {
      const { sent, failed } = await reminders.sendDigests();
      req.flash(failed && failed.length ? "error" : "success", `Reminder emails sent: ${sent}.${failed && failed.length ? ` Couldn't reach: ${failed.join(", ")}.` : ""}`);
    }
    res.redirect("/tasks");
  } catch (err) {
    next(err);
  }
});

router.post("/:id/done", load, (req, res) => {
  const next = models.completeTask(req.task, req.user);
  req.flash("success", next ? `Done. Next one scheduled for ${time.fmtDate(next.dueDate)}.` : "Done.");
  res.redirect(safeBack(req.body.returnTo));
});

router.post("/:id/reopen", load, (req, res) => {
  models.reopenTask(req.task);
  res.redirect(safeBack(req.body.returnTo));
});

router.post("/:id/snooze", load, (req, res) => {
  const days = [1, 3, 7].includes(Number(req.body.days)) ? Number(req.body.days) : 1;
  const t = models.snoozeTask(req.task, days);
  req.flash("success", `Moved to ${time.fmtDate(t.dueDate)}.`);
  res.redirect(safeBack(req.body.returnTo));
});

router.get("/:id/edit", load, (req, res) => {
  res.render("tasks/form", { title: "Edit follow-up", task: req.task, users: models.activeUsers(), returnTo: safeBack(req.query.returnTo) });
});

router.post("/:id", load, (req, res) => {
  const changes = {
    title: models.str(req.body.title, 300) || req.task.title,
    notes: models.str(req.body.notes, 2000),
    dueDate: time.isDay(req.body.dueDate) ? req.body.dueDate : req.task.dueDate,
    priority: models.oneOf(req.body.priority, ["normal", "high"], "normal"),
    repeat: models.oneOf(req.body.repeat, config.TASK_REPEATS, "none"),
  };
  if (auth.can(req.user, "records.editAll") && db.users.get(req.body.assignedTo)) changes.assignedTo = req.body.assignedTo;
  db.tasks.update(req.task.id, changes);
  req.flash("success", "Follow-up updated.");
  res.redirect(safeBack(req.body.returnTo));
});

router.post("/:id/delete", load, (req, res) => {
  db.tasks.remove(req.task.id);
  req.flash("success", "Follow-up deleted.");
  res.redirect(safeBack(req.body.returnTo));
});

module.exports = router;
