// Helm AI in School settings (29 December 2026), for the school admin: switch Helm AI on or off for
// the whole school or one role, set the questions each person may ask a day, and read what
// people asked (newest first, a page at a time). A card in School settings opens it as a sheet.
import { useCallback, useEffect, useState } from 'react';
import { BookOpen, Gauge, Save, Sparkles } from 'lucide-react';
import { Alert, Button, Card, Dialog, ErrorState, ListRow, Skeleton, TextField, Toggle } from '../design';
import { t } from '../lib/i18n';
import { formatDay, formatTime } from '../lib/format';
import { friendlyError, supabase } from '../lib/supabase';
import { forgetHelmStatus } from './helm';

interface Settings {
  enabled: boolean; parent_on: boolean; student_on: boolean; teacher_on: boolean; admin_on: boolean;
  daily_limit: number; real_data_approved: boolean; demo: boolean; asked_today: number;
}
interface LogRow { id: string; asked_at: string; role: string; asker: string; question: string; answered: boolean | null; refused: string | null }

const ROLE_WORD: Record<string, string> = { parent: 'helm.admin.parent', student: 'helm.admin.student', teacher: 'helm.admin.teacher', school_admin: 'helm.admin.admin' };

/** Whole number from 1 to 200, or null. */
export function limitValue(text: string): number | null {
  if (!/^\d{1,3}$/.test(text.trim())) return null;
  const n = Number(text);
  return n >= 1 && n <= 200 ? n : null;
}

export function HelmSettingsCard({ school, onOverview = false }: { school: string; onOverview?: boolean }) {
  const [open, setOpen] = useState(false);
  const [seen, setSeen] = useState(false);
  return (
    <Card title={t('helm.admin.title')} flush>
      <ListRow icon={Sparkles} title={t('helm.admin.open')} detail={t('helm.admin.openHelp')} onClick={() => { setSeen(true); setOpen(true); }} />
      {/* Stage 3, Part 7: the overview (questions, cost against the cap, answers to review, alerts). */}
      {!onOverview && <ListRow icon={Gauge} to="/helm-ai" title={t('s3.adm.open')} detail={t('s3.adm.openHelp')} />}
      {/* Stage 3, Part 2: what Helm AI answers from. */}
      <ListRow icon={BookOpen} to="/school-knowledge" title={t('s3.kn.open')} detail={t('s3.kn.openHelp')} />
      {seen && <HelmAdminSheet open={open} school={school} onClose={() => setOpen(false)} />}
    </Card>
  );
}

function HelmAdminSheet({ open, school, onClose }: { open: boolean; school: string; onClose: () => void }) {
  const [set, setSet] = useState<Settings | null>(null);
  const [limit, setLimit] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [log, setLog] = useState<LogRow[] | null>(null);
  const [more, setMore] = useState(false);

  const load = useCallback(async () => {
    setError(null);
    const { data, error: e } = await supabase.rpc('helm_admin_settings', { p_school: school });
    if (e) return setError(friendlyError(e));
    const s = data as Settings;
    setSet(s);
    setLimit(String(s.daily_limit));
  }, [school]);

  const page = useCallback(async (before: string | null) => {
    const { data } = await supabase.rpc('helm_question_log', { p_school: school, p_before: before, p_limit: 20 });
    const rows = (data ?? []) as LogRow[];
    setLog((old) => (before ? [...(old ?? []), ...rows] : rows));
    setMore(rows.length === 20);
  }, [school]);

  useEffect(() => { if (open) { void load(); void page(null); } }, [open, load, page]);

  const n = limitValue(limit);
  async function save() {
    if (!set || n == null) return;
    setBusy(true);
    const { data, error: e } = await supabase.rpc('helm_save_settings', {
      p_school: school, p_enabled: set.enabled, p_parent: set.parent_on, p_student: set.student_on,
      p_teacher: set.teacher_on, p_admin: set.admin_on, p_daily_limit: n,
    });
    setBusy(false);
    if (e) return setMsg({ ok: false, text: friendlyError(e) });
    forgetHelmStatus();
    setSet(data as Settings);
    setMsg({ ok: true, text: t('helm.admin.saved') });
  }
  const flip = (k: keyof Settings) => (v: boolean) => { setMsg(null); setSet((s) => (s ? { ...s, [k]: v } : s)); };

  return (
    <Dialog open={open} title={t('helm.admin.sheetTitle')} onClose={onClose} back
      actions={<Button variant="ghost" onClick={onClose}>{t('helm.admin.done')}</Button>}>
      <div className="space-y-4" data-helm-admin="">
        {error ? <ErrorState message={error} onRetry={load} /> : !set ? <Skeleton lines={5} /> : (
          <>
            {!set.real_data_approved && <Alert tone="info" title={t('helm.admin.title')}>{t('helm.admin.demoOnly')}</Alert>}
            <div className="divide-y divide-line">
              <Toggle label={t('helm.admin.enabled')} help={t('helm.admin.enabledHelp')} checked={set.enabled} onChange={flip('enabled')} />
              <Toggle label={t('helm.admin.parent')} checked={set.parent_on} onChange={flip('parent_on')} />
              <Toggle label={t('helm.admin.student')} checked={set.student_on} onChange={flip('student_on')} />
              <Toggle label={t('helm.admin.teacher')} checked={set.teacher_on} onChange={flip('teacher_on')} />
              <Toggle label={t('helm.admin.admin')} checked={set.admin_on} onChange={flip('admin_on')} />
            </div>
            <TextField label={t('helm.admin.limit')} help={t('helm.admin.limitHelp')} inputMode="numeric" value={limit}
              error={n == null ? t('helm.admin.limitError') : null} onChange={(e) => { setMsg(null); setLimit(e.currentTarget.value); }} />
            {msg && <Alert tone={msg.ok ? 'success' : 'error'} title={msg.ok ? t('helm.admin.saved') : t('helm.err.other')}>{msg.ok ? null : msg.text}</Alert>}
            <Button icon={Save} busy={busy} disabled={n == null} onClick={() => void save()} data-helm-save="">{t('helm.admin.save')}</Button>
          </>
        )}
        <section aria-labelledby="helm-log">
          <h3 id="helm-log" className="mb-2 font-semibold">{t('helm.admin.log')}</h3>
          {!log ? <Skeleton lines={3} /> : log.length === 0 ? <p className="text-ink-600">{t('helm.admin.logEmpty')}</p> : (
            <ul className="divide-y divide-line" data-helm-log="">
              {log.map((r) => (
                <li key={r.id} className="py-2">
                  <p className="font-medium">{r.question}</p>
                  <p className="text-caption text-ink-600">
                    {r.asker} · {t(ROLE_WORD[r.role] as 'helm.admin.parent')} · {formatDay(r.asked_at)} {formatTime(r.asked_at)} · {r.refused ? t('helm.admin.refused') : r.answered ? t('helm.admin.answered') : t('helm.admin.waiting')}
                  </p>
                </li>
              ))}
            </ul>
          )}
          {more && log && <Button variant="secondary" onClick={() => void page(log[log.length - 1]!.asked_at)}>{t('helm.admin.more')}</Button>}
        </section>
      </div>
    </Dialog>
  );
}
