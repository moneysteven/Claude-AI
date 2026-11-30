// Announcements from the owner to staff, newest first, with "read" per person.
const { logEvent } = require('./db');
const { now, clean } = require('./util');

function list(db, userId) {
  return db.prepare(`SELECT a.*, (SELECT 1 FROM announcement_reads r WHERE r.announcement_id = a.id AND r.user_id = ?) AS seen
    FROM announcements a ORDER BY a.created_at DESC, a.id DESC`).all(Number(userId)).map((a) => ({ ...a, seen: !!a.seen }));
}
const unreadCount = (db, userId) => db.prepare(`SELECT COUNT(*) AS n FROM announcements a
  WHERE NOT EXISTS (SELECT 1 FROM announcement_reads r WHERE r.announcement_id = a.id AND r.user_id = ?)`).get(Number(userId)).n;
function markAllRead(db, userId) {
  db.prepare(`INSERT OR IGNORE INTO announcement_reads (announcement_id, user_id, read_at) SELECT id, ?, ? FROM announcements`).run(Number(userId), now());
}
function readForm(body) {
  const text = String(body.body || '').replace(/\r\n/g, '\n').replace(/[\u0000-\u0008\u000b-\u001f]/g, '').trim().slice(0, 2000);
  // one box is enough: without a title, the first line (or its first words) becomes the title
  let title = clean(body.title, 120);
  let rest = text;
  if (!title && text) {
    const [first, ...more] = text.split('\n');
    if (first.length <= 80) { title = clean(first, 120); rest = more.join('\n').trim(); }
    else title = first.slice(0, 80).replace(/\s+\S*$/, '') + '…';
  }
  if (!title) throw new Error('Write the announcement first.');
  return { title, body: rest };
}
function create(db, body, by) {
  const a = readForm(body);
  const t = now();
  db.prepare('INSERT INTO announcements (title, body, created_by, created_at, updated_at) VALUES (?, ?, ?, ?, ?)').run(a.title, a.body, by, t, t);
  logEvent(db, { type: 'note.created', user: by, detail: a.title });
}
function update(db, id, body, by) {
  const a = readForm(body);
  const r = db.prepare('UPDATE announcements SET title = ?, body = ?, updated_at = ? WHERE id = ?').run(a.title, a.body, now(), Number(id));
  if (!r.changes) throw new Error('That announcement no longer exists.');
  // an edited announcement shows as unread again
  db.prepare('DELETE FROM announcement_reads WHERE announcement_id = ?').run(Number(id));
  logEvent(db, { type: 'note.updated', user: by, detail: a.title });
}
function remove(db, id, by) {
  const a = db.prepare('SELECT * FROM announcements WHERE id = ?').get(Number(id));
  if (!a) return;
  db.prepare('DELETE FROM announcement_reads WHERE announcement_id = ?').run(a.id);
  db.prepare('DELETE FROM announcements WHERE id = ?').run(a.id);
  logEvent(db, { type: 'note.deleted', user: by, detail: a.title });
}

module.exports = { list, unreadCount, markAllRead, create, update, remove };
