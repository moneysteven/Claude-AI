// Search for staff (step 4b): find a student or a class by name. Teachers
// see only the pupils and classes they teach; the school admin sees the
// whole school. Each search is counted and logged on the server.
import { useState, type FormEvent } from 'react';
import { GraduationCap, Search as SearchIcon, Users } from 'lucide-react';
import { Alert, Button, Card, ListRow, PageHeader, TextField } from '../../design';
import { useAuth } from '../../auth/AuthProvider';
import { t } from '../../lib/i18n';
import { friendlyError, supabase } from '../../lib/supabase';

interface Found {
  students: { id: string; name: string; class: string | null; number: string }[];
  classes: { id: string; name: string; pupils: number }[];
}

export default function Search() {
  const { active } = useAuth();
  const [q, setQ] = useState('');
  const [found, setFound] = useState<Found | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  async function find(e: FormEvent) {
    e.preventDefault();
    if (!active?.school) return;
    setBusy(true);
    const { data, error: err } = await supabase.rpc('staff_search', { p_school: active.school.id, p_q: q.trim() });
    setBusy(false);
    if (err) { setError(friendlyError(err)); setFound(null); return; }
    setError(null);
    setFound(data as Found);
  }
  return (
    <>
      <PageHeader title={t('search.title')} subtitle={active?.school?.name} />
      <div className="space-y-4">
        <form role="search" className="flex items-end gap-2" onSubmit={find}>
          <TextField className="flex-1" label={t('search.label')} value={q} minLength={2} maxLength={40} onChange={(e) => setQ(e.target.value)}
            help={active?.role === 'teacher' ? t('search.helpTeacher') : t('search.helpAdmin')} />
          <Button type="submit" icon={SearchIcon} busy={busy} className="min-h-[52px]!">{t('search.find')}</Button>
        </form>
        {error && <Alert tone="error" title={t('search.notDone')}>{error}</Alert>}
        {found && (
          <>
            <Card title={t('search.students', { n: found.students.length })}>
              {found.students.length === 0 ? <p className="text-ink-600">{t('search.noStudents')}</p> : (
                <ul className="divide-y divide-line" data-found-students="">
                  {found.students.map((s) => (
                    <li key={s.id}><ListRow icon={GraduationCap} title={s.name} detail={[s.class, s.number].filter(Boolean).join(' · ')} /></li>
                  ))}
                </ul>
              )}
            </Card>
            <Card title={t('search.classes', { n: found.classes.length })}>
              {found.classes.length === 0 ? <p className="text-ink-600">{t('search.noClasses')}</p> : (
                <ul className="divide-y divide-line" data-found-classes="">
                  {found.classes.map((c) => (
                    <li key={c.id}><ListRow icon={Users} to={active?.role === 'teacher' ? `/register/${c.id}` : undefined} title={c.name}
                      detail={c.pupils === 1 ? t('search.onePupil') : t('search.pupils', { n: c.pupils })} /></li>
                  ))}
                </ul>
              )}
            </Card>
          </>
        )}
      </div>
    </>
  );
}
