// Stage 4, Part B (Friday 1 January 2027): "School admin can lock options for students". The admin ticks the
// Customise options students may not change; students then keep the default for those and see why. Saved
// through helm_student_lock_set (admins of this school only; checked and logged).
import { useEffect, useState } from 'react';
import { Lock, Save } from 'lucide-react';
import { Alert, Button, Group } from '../design';
import { t, type StringKey } from '../lib/i18n';
import { friendlyError, supabase } from '../lib/supabase';
import { LOCKABLE, type Lockable } from './character/look';

export function StudentLocks({ school }: { school: string }) {
  const [on, setOn] = useState<Lockable[]>([]);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  useEffect(() => {
    void supabase.from('helm_student_locks').select('locked').eq('school_id', school).maybeSingle()
      .then(({ data }) => setOn((((data as { locked?: string[] } | null)?.locked) ?? []).filter((x): x is Lockable => (LOCKABLE as readonly string[]).includes(x))));
  }, [school]);
  async function save() {
    setMsg(null);
    const { error } = await supabase.rpc('helm_student_lock_set', { p_school: school, p_locked: on });
    setMsg(error ? { ok: false, text: friendlyError(error) } : { ok: true, text: t('s4.lock.saved') });
  }
  return (
    <Group title={t('s4.lock.title')} flush={false} testid="helm-locks">
      <p className="mb-2 text-subhead text-ink-600">{t('s4.lock.intro')}</p>
      <div className="grid gap-1 sm:grid-cols-2" data-helm-locks="">
        {LOCKABLE.map((k) => (
          <label key={k} className="sh-helm-check min-h-11">
            <input type="checkbox" checked={on.includes(k)} data-lock={k}
              onChange={(e) => { const v = e.currentTarget.checked; setOn((x) => v ? [...x, k] : x.filter((y) => y !== k)); }} />
            <span>{t(`s4.lock.${k}` as StringKey)}</span>
          </label>
        ))}
      </div>
      {msg && <Alert tone={msg.ok ? 'success' : 'error'} title={msg.ok ? t('kids.done') : t('kids.notDone')}>{msg.text}</Alert>}
      <div className="mt-3"><Button icon={Save} onClick={() => void save()} data-helm-locks-save="">{t('s4.lock.save')}</Button></div>
      <p className="mt-2 flex items-center gap-2 text-caption text-ink-600"><Lock aria-hidden="true" className="size-4" />{t('s4.lock.note')}</p>
    </Group>
  );
}
