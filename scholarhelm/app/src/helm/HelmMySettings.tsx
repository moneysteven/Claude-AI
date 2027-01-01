// Stage 3 (Helm AI, Friday 1 January 2027): Settings > Helm AI, for the person themselves.
//   Part 4: a parent switches Helm AI off (or back on) for each child, at any time. While it is off, the
//   child has no Helm AI button and the server refuses their questions and actions.
//   Part 8: the morning brief (opt-in, with its time; never in quiet hours), "What Helm AI remembers"
//   (delete one or all), and the reminders Helm AI has set.
// Stage 4 (Friday 1 January 2027): Customise Helm AI (its own screen), and Watches: what Helm AI is watching
//   for this person ("tell me when Maths marks are posted"), at most 10, each deletable, or all at once.
// Every change goes through a checked, logged function (helm_child_set); reads use the person's own
// sign-in and the row rules (a parent sees only their own children's switches).
import { useCallback, useEffect, useState } from 'react';
import { Bell, Brain, Check, Palette, Sparkles, Sunrise, Trash2 } from 'lucide-react';
import { Alert, Button, ButtonLink, Group, Toggle } from '../design';
import { useAuth } from '../auth/AuthProvider';
import { formatDay, formatTime } from '../lib/format';
import { t } from '../lib/i18n';
import { friendlyError, supabase } from '../lib/supabase';
import { useFamilyKids } from '../screens/life/familyKids';
import { forgetHelmStatus, isHelmRole } from './helm';

export function HelmMySettings() {
  const { active } = useAuth();
  if (!active || !isHelmRole(active.role)) return null;
  return (
    <Group title={t('s3.set.title')} testid="helm">
      <div id="helm" className="divide-y divide-line">
        <p className="py-3 text-subhead text-ink-600">{t('s3.set.intro')}</p>
        <div className="py-3"><ButtonLink to="/settings/helm-customise" variant="secondary" icon={Palette} data-helm-customise-link="">{t('s4.cu.open')}</ButtonLink></div>
        {active.role === 'parent' && <ChildSwitches />}
        <Mine />
        {(active.role === 'parent' || active.role === 'student') && <Watches />}
      </div>
    </Group>
  );
}

function ChildSwitches() {
  const kids = useFamilyKids();
  const [off, setOff] = useState<Record<string, boolean>>({});
  const [problem, setProblem] = useState<string | null>(null);
  useEffect(() => {
    const ids = (kids.data ?? []).map((k) => k.id);
    if (!ids.length) return;
    void supabase.from('helm_child_settings').select('student_id, helm_off').in('student_id', ids)
      .then(({ data }) => setOff(Object.fromEntries(((data ?? []) as { student_id: string; helm_off: boolean }[]).map((r) => [r.student_id, r.helm_off]))));
  }, [kids.data]);
  async function change(id: string, on: boolean) {
    setProblem(null);
    setOff((x) => ({ ...x, [id]: !on }));
    const { error } = await supabase.rpc('helm_child_set', { p_student: id, p_off: !on });
    if (error) { setProblem(friendlyError(error)); setOff((x) => ({ ...x, [id]: on })); return; }
    forgetHelmStatus();
  }
  if (!kids.data?.length) return null;
  return (
    <div data-helm-children="">
      <p className="pt-3 text-subhead text-ink-600">{t('s3.set.childrenIntro')}</p>
      {kids.data.map((k) => (
        <div key={k.id} data-helm-child={k.first_name}>
          <Toggle icon={Sparkles} label={t('s3.set.childOn', { name: k.preferred_name || k.first_name })} help={t('s3.set.childHelp')}
            checked={!off[k.id]} onChange={(v) => void change(k.id, v)} />
        </div>
      ))}
      {problem && <Alert tone="error" title={t('kids.notDone')}>{problem}</Alert>}
    </div>
  );
}

interface Note { id: string; note: string }
interface Reminder { id: string; title: string; due_at: string }
const HOURS = ['05:00', '05:30', '06:00', '06:30', '07:00', '07:30', '08:00', '08:30', '09:00'];

function Mine() {
  const [brief, setBrief] = useState<{ on: boolean; at: string }>({ on: false, at: '06:30' });
  const [notes, setNotes] = useState<Note[]>([]);
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const load = useCallback(async () => {
    const [p, m, r] = await Promise.all([
      supabase.from('helm_prefs').select('brief_on, brief_at').maybeSingle(),
      supabase.from('helm_memory').select('id, note').order('created_at', { ascending: false }).limit(50),
      supabase.from('helm_reminders').select('id, title, due_at').eq('done', false).is('deleted_at', null).order('due_at').limit(20),
    ]);
    const pr = p.data as { brief_on: boolean; brief_at: string } | null;
    if (pr) setBrief({ on: pr.brief_on, at: pr.brief_at.slice(0, 5) });
    setNotes((m.data ?? []) as Note[]);
    setReminders((r.data ?? []) as Reminder[]);
  }, []);
  useEffect(() => { void load(); }, [load]);

  async function run(fn: string, args: Record<string, unknown>, ok: string) {
    setMsg(null);
    const { error } = await supabase.rpc(fn, args);
    setMsg(error ? { ok: false, text: friendlyError(error) } : { ok: true, text: ok });
    void load();
  }
  return (
    <>
      <div data-helm-brief="">
        <Toggle icon={Sunrise} label={t('s3.set.brief')} help={t('s3.set.briefHelp')} checked={brief.on}
          onChange={(v) => { setBrief((b) => ({ ...b, on: v })); void run('helm_prefs_set', { p_brief_on: v, p_brief_at: brief.at }, t('s3.set.saved')); }} />
        {brief.on && (
          <label className="block py-3">
            <span className="mb-1 block px-1 text-caption font-semibold text-ink-600">{t('s3.set.briefAt')}</span>
            <select className="min-h-11 w-full rounded-field border border-line bg-white px-3" value={brief.at} data-helm-brief-at=""
              onChange={(e) => { const at = e.currentTarget.value; setBrief((b) => ({ ...b, at })); void run('helm_prefs_set', { p_brief_on: true, p_brief_at: at }, t('s3.set.saved')); }}>
              {HOURS.map((h) => <option key={h} value={h}>{formatTime(`2027-01-01T${h}:00-05:00`)}</option>)}
            </select>
          </label>
        )}
      </div>
      <div className="py-3" data-helm-memory="">
        <p className="flex items-center gap-2 font-semibold"><Brain aria-hidden="true" className="size-5" strokeWidth={1.9} />{t('s3.set.memory')}</p>
        {notes.length === 0 ? <p className="text-subhead text-ink-600">{t('s3.set.memoryNone')}</p> : (
          <ul className="sh-rows">
            {notes.map((n) => (
              <li key={n.id} className="sh-row" data-helm-note="">
                <span className="min-w-0 flex-1">{n.note}</span>
                <Button variant="ghost" icon={Trash2} aria-label={t('s3.set.forgetLabel', { note: n.note })} onClick={() => void run('helm_memory_forget', { p_id: n.id }, t('s3.set.saved'))}>{t('s3.set.forget')}</Button>
              </li>
            ))}
          </ul>
        )}
        {notes.length > 0 && <Button variant="secondary" icon={Trash2} data-helm-forget-all="" onClick={() => void run('helm_memory_forget', { p_id: null }, t('s3.set.forgotAll'))}>{t('s3.set.forgetAll')}</Button>}
      </div>
      <div className="py-3" data-helm-reminders="">
        <p className="font-semibold">{t('s3.set.reminders')}</p>
        {reminders.length === 0 ? <p className="text-subhead text-ink-600">{t('s3.set.remindersNone')}</p> : (
          <ul className="sh-rows">
            {reminders.map((r) => (
              <li key={r.id} className="sh-row" data-helm-reminder="">
                <span className="min-w-0 flex-1"><span className="sh-row-title block">{r.title}</span>
                  <span className="sh-row-detail block text-meta text-ink-600">{formatDay(r.due_at.slice(0, 10))} {formatTime(r.due_at)}</span></span>
                <Button variant="ghost" icon={Check} aria-label={t('s3.set.doneLabel', { title: r.title })} onClick={() => void run('helm_reminder_set', { p_reminder: r.id, p_done: true, p_remove: false }, t('s3.set.saved'))}>{t('s3.set.done')}</Button>
              </li>
            ))}
          </ul>
        )}
      </div>
      {msg && <Alert tone={msg.ok ? 'success' : 'error'} title={msg.ok ? t('kids.done') : t('kids.notDone')}>{msg.text}</Alert>}
    </>
  );
}

// Stage 4, Part D: Settings > Helm AI > Watches. Their own watches only (row rules); delete through helm_watch_remove.
interface WatchRow { id: string; label: string; created_at: string; fired_count: number; last_fired_at: string | null }
function Watches() {
  const [rows, setRows] = useState<WatchRow[] | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const load = useCallback(async () => {
    const { data } = await supabase.from('helm_watches').select('id, label, created_at, fired_count, last_fired_at').order('created_at', { ascending: false }).limit(10);
    setRows((data ?? []) as WatchRow[]);
  }, []);
  useEffect(() => { void load(); }, [load]);
  async function remove(id: string | null) {
    setMsg(null);
    const { error } = await supabase.rpc('helm_watch_remove', { p_id: id });
    setMsg(error ? { ok: false, text: friendlyError(error) } : { ok: true, text: id ? t('s4.w.deleted') : t('s4.w.deletedAll') });
    void load();
  }
  return (
    <div id="helm-watches" className="py-3" data-helm-watches="">
      <p className="flex items-center gap-2 font-semibold"><Bell aria-hidden="true" className="size-5" strokeWidth={1.9} />{t('s4.w.title')}</p>
      <p className="text-subhead text-ink-600">{t('s4.w.intro')}</p>
      {rows && rows.length === 0 && <p className="text-subhead text-ink-600" data-helm-watches-none="">{t('s4.w.none')}</p>}
      {rows && rows.length > 0 && (
        <ul className="sh-rows">
          {rows.map((w) => (
            <li key={w.id} className="sh-row" data-helm-watch="">
              <span className="min-w-0 flex-1"><span className="sh-row-title block">{w.label}</span>
                <span className="sh-row-detail block text-meta text-ink-600">{w.last_fired_at ? t('s4.w.fired', { day: formatDay(w.last_fired_at.slice(0, 10)) }) : t('s4.w.since', { day: formatDay(w.created_at.slice(0, 10)) })}</span></span>
              <Button variant="ghost" icon={Trash2} aria-label={t('s4.w.deleteLabel', { label: w.label })} onClick={() => void remove(w.id)}>{t('s4.w.delete')}</Button>
            </li>
          ))}
        </ul>
      )}
      {rows && rows.length > 0 && <p className="pt-1 text-caption text-ink-600">{t('s4.w.count', { n: rows.length })}</p>}
      {rows && rows.length > 1 && <Button variant="secondary" icon={Trash2} data-helm-watch-delete-all="" onClick={() => void remove(null)}>{t('s4.w.deleteAll')}</Button>}
      {msg && <Alert tone={msg.ok ? 'success' : 'error'} title={msg.ok ? t('kids.done') : t('kids.notDone')}>{msg.text}</Alert>}
    </div>
  );
}
