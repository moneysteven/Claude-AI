// "More" (and the student's "Me"): account, privacy, display and help.
import { Award, Bus, BookOpenCheck, ClipboardList, TriangleAlert, BookOpen, Calendar, HeartHandshake, Wallet, Megaphone, MessageSquare, CircleHelp, Info, LogOut, MonitorSmartphone, Repeat, Settings as Cog, ShieldCheck, KeyRound, Bell, SlidersHorizontal } from 'lucide-react';
import { Button, Card, ListRow, PageHeader } from '../../design';
import { useAuth } from '../../auth/AuthProvider';
import { ROLE_LABEL, type Role } from '../../lib/types';
import { ACADEMICS } from '../../lib/nav';
import { useSchoolKind } from '../../lib/schoolKind';
import { t } from '../../lib/i18n';

/** The Academics rows a role can use, in order. */
export function academicRows(role: Role | undefined, primary = false): { to: string; title: string; detail: string }[] {
  const allowed: string[] = role && role in ACADEMICS ? ACADEMICS[role as keyof typeof ACADEMICS] : [];
  const family = role === 'student' || role === 'parent';
  const rows = [
    { to: '/sba', title: family ? 'SBA progress' : 'SBAs', detail: family ? 'Which stage each SBA is at' : 'Stages, and ticking each student' },
    { to: '/study', title: 'What to study', detail: family ? 'Topics to revise before a test' : 'Post topics before a test' },
    { to: '/merits', title: 'Merit points', detail: role === 'school_admin' ? 'Totals by class this term' : family ? 'This term\'s points' : 'Give points to your students' },
    { to: '/early-warning', title: 'Early warning', detail: 'Low attendance or marks going down' },
  ];
  // Primary schools have no SBAs.
  return rows.filter((r) => allowed.includes(r.to) && !(primary && r.to === '/sba' && role !== 'parent'));
}

const ACADEMIC_ICON = { '/sba': ClipboardList, '/study': BookOpenCheck, '/merits': Award, '/early-warning': TriangleAlert } as const;

export function More() {
  const { ctx, active, signOut } = useAuth();
  const p = ctx?.profile;
  const kind = useSchoolKind(active?.school?.id);
  const academics = academicRows(active?.role, kind === 'primary');
  return (
    <>
      <PageHeader title={active?.role === 'student' ? 'Me' : 'More'} />
      <div className="space-y-4">
        {academics.length > 0 && (
          <Card title="Academics">
            <div className="divide-y divide-line">
              {academics.map((r) => (
                <ListRow key={r.to} to={r.to} icon={ACADEMIC_ICON[r.to as keyof typeof ACADEMIC_ICON]} title={r.title} detail={r.detail} />
              ))}
            </div>
          </Card>
        )}
        <Card>
          <p className="text-title-sm font-semibold">{p ? `${p.first_name} ${p.last_name}` : ''}</p>
          <p className="text-ink-600">{active ? ROLE_LABEL[active.role] : ''}{active?.school ? ` · ${active.school.name}` : ''}</p>
          {p?.email && !p.email.endsWith('.invalid') && <p className="break-all text-ink-600">{p.email}</p>}
        </Card>
        <Card>
          <div className="divide-y divide-line">
            <ListRow to="/notifications" icon={Bell} title="Alerts" />
            {active && ['parent', 'teacher', 'school_admin'].includes(active.role) && <ListRow to="/notices" icon={Megaphone} title="Notices" />}
            {active && ['parent', 'student'].includes(active.role) && <ListRow to="/marks" icon={BookOpen} title="Marks" />}
            {active?.role === 'student' && <ListRow to="/bus" icon={Bus} title="School bus" detail="Map of your school" />}
            {active?.role === 'teacher' && <ListRow to="/timetable" icon={Calendar} title="Your timetable" />}
            {active?.role === 'school_admin' && <ListRow to="/messages" icon={MessageSquare} title="Messages" />}
            {active && (['parent', 'school_admin'].includes(active.role) || active.capabilities.includes('fees_clerk')) && (
              <ListRow to="/fees" icon={Wallet} title="Fees" />
            )}
            {active?.role === 'school_admin' && <ListRow to="/school-settings" icon={SlidersHorizontal} title="School settings" detail="Grading scale and incident types" />}
            {active?.role === 'parent' && <ListRow to="/welfare" icon={HeartHandshake} title="Notes from the school" />}
            {active?.role === 'teacher' && <ListRow to="/welfare" icon={HeartHandshake} title="Welfare and incidents" />}
            <ListRow to="/privacy" icon={ShieldCheck} title="Privacy" detail="The notice, consent, and asking for your data" />
            <ListRow to="/settings/security" icon={KeyRound} title="Password and sign-in code" />
            <ListRow to="/settings/devices" icon={MonitorSmartphone} title={t('devices.title')} />
            <ListRow to="/settings" icon={Cog} title="Display and data saver" />
            {(ctx?.memberships.length ?? 0) > 1 && <ListRow to="/switch-role" icon={Repeat} title="Switch role" />}
            <ListRow to="/help" icon={CircleHelp} title="Help" />
            <ListRow to="/about" icon={Info} title="About ScholarHelm JA" />
          </div>
        </Card>
        <Button variant="secondary" full icon={LogOut} onClick={() => signOut('user')}>Sign out</Button>
      </div>
    </>
  );
}
