// "More" (and the student's "Me"): account, privacy, display and help.
import { BookOpen, Calendar, HeartHandshake, Wallet, Megaphone, MessageSquare, CircleHelp, Info, LogOut, MonitorSmartphone, Repeat, Settings as Cog, ShieldCheck, KeyRound, Bell, SlidersHorizontal } from 'lucide-react';
import { Button, Card, ListRow, PageHeader } from '../../design';
import { useAuth } from '../../auth/AuthProvider';
import { ROLE_LABEL } from '../../lib/types';

export function More() {
  const { ctx, active, signOut } = useAuth();
  const p = ctx?.profile;
  return (
    <>
      <PageHeader title={active?.role === 'student' ? 'Me' : 'More'} />
      <div className="space-y-4">
        <Card>
          <p className="text-title-sm font-semibold">{p ? `${p.first_name} ${p.last_name}` : ''}</p>
          <p className="text-ink-600">{active ? ROLE_LABEL[active.role] : ''}{active?.school ? ` · ${active.school.name}` : ''}</p>
          {p?.email && !p.email.endsWith('.invalid') && <p className="text-ink-600">{p.email}</p>}
        </Card>
        <Card>
          <div className="divide-y divide-line">
            <ListRow to="/notifications" icon={Bell} title="Alerts" />
            {active && ['parent', 'teacher', 'school_admin'].includes(active.role) && <ListRow to="/notices" icon={Megaphone} title="Notices" />}
            {active && ['parent', 'student'].includes(active.role) && <ListRow to="/marks" icon={BookOpen} title="Marks" />}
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
            <ListRow to="/settings/devices" icon={MonitorSmartphone} title="Where you're signed in" />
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
