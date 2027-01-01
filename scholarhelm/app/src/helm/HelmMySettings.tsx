// Stage 3 (Helm AI, Friday 1 January 2027): Settings > Helm AI, for the person themselves.
//   Part 4: a parent switches Helm AI off (or back on) for each child, at any time. While it is off, the
//   child has no Helm AI button and the server refuses their questions and actions.
// Every change goes through a checked, logged function (helm_child_set); reads use the person's own
// sign-in and the row rules (a parent sees only their own children's switches).
import { useEffect, useState } from 'react';
import { Sparkles } from 'lucide-react';
import { Alert, Group, Toggle } from '../design';
import { useAuth } from '../auth/AuthProvider';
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
        {active.role === 'parent' && <ChildSwitches />}
        {active.role !== 'parent' && <p className="py-3 text-subhead text-ink-600">{t('s3.set.intro')}</p>}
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
