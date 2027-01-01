// "More" (and the student's "Me"): account, privacy, display and help.
import { Backpack, IdCard as IdCardIcon, ListChecks, Map as MapIcon, Settings2 as BusCog, Send, CalendarDays, FileSignature, Users as UsersIcon, Newspaper, FileText, Search as SearchIcon, Award, Bus, BookOpenCheck, ClipboardList, TriangleAlert, BookOpen, Calendar, HeartHandshake, Wallet, Megaphone, MessageSquare, CircleHelp, Info, LogOut, MonitorSmartphone, Repeat, Settings as Cog, ShieldCheck, KeyRound, Bell, SlidersHorizontal, Presentation, School, ScanLine } from 'lucide-react';
import { lazy, Suspense } from 'react';
import { Button, Card, ListRow, PageHeader, Skeleton } from '../../design';
import { useAuth } from '../../auth/AuthProvider';
import { ROLE_LABEL, type Role } from '../../lib/types';
import { ACADEMICS, SCHOOL_LIFE } from '../../lib/nav';
import { useSchoolKind } from '../../lib/schoolKind';
import { t } from '../../lib/i18n';
import { activeSchoolName } from '../../lib/schoolName';
// 28 December 2026: the student's My Parent Code (QR, no camera), loaded only on a student's Me.
const ParentCodeCard = lazy(() => import('../children/ParentCodeCard').then((m) => ({ default: m.ParentCodeCard })));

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

/** Step 4b: the School life rows a role can use, in order. */
export function schoolLifeRows(role: Role | undefined): { to: string; title: string; detail: string }[] {
  const allowed: string[] = role && role in SCHOOL_LIFE ? SCHOOL_LIFE[role as keyof typeof SCHOOL_LIFE] : [];
  const family = role === 'student' || role === 'parent';
  const rows = [
    { to: '/calendar', title: t('life.calendar'), detail: t('life.calendarDetail') },
    { to: '/summary', title: t('life.summary'), detail: t('life.summaryDetail') },
    { to: '/slips', title: t('life.slips'), detail: family ? t('life.slipsDetailFamily') : t('life.slipsDetailStaff') },
    { to: '/meetings', title: t('life.meetings'), detail: family ? t('life.meetingsDetailFamily') : t('life.meetingsDetailStaff') },
    { to: '/progress', title: t('life.progress'), detail: t('life.progressDetail') },
    { to: '/report', title: t('life.report'), detail: family ? t('life.reportDetailFamily') : t('life.reportDetailStaff') },
    { to: '/id-card', title: t('idc.title'), detail: role === 'parent' ? t('idc2.rowDetailParent') : t('idc2.rowDetail') },
    { to: '/revision', title: t('rev.title'), detail: t('rev.rowDetail') },
    { to: '/supplies', title: t('sup.title'), detail: role === 'school_admin' ? t('sup.rowDetailAdmin') : t('sup.rowDetail') },
    { to: '/search', title: t('life.search'), detail: t('life.searchDetail') },
  ];
  return rows.filter((r) => allowed.includes(r.to));
}

const LIFE_ICON = { '/calendar': CalendarDays, '/summary': Newspaper, '/progress': Send, '/slips': FileSignature, '/meetings': UsersIcon, '/report': FileText, '/search': SearchIcon, '/id-card': IdCardIcon, '/revision': ListChecks, '/supplies': Backpack } as const;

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
        {active?.role === 'student' && <Suspense fallback={<Skeleton lines={5} />}><ParentCodeCard /></Suspense>}
        {academics.length > 0 && (
          <Card title={t('sMore.academics')}>
            <div className="divide-y divide-line">
              {academics.map((r) => (
                <ListRow key={r.to} to={r.to} icon={ACADEMIC_ICON[r.to as keyof typeof ACADEMIC_ICON]} title={r.title} detail={r.detail} />
              ))}
            </div>
          </Card>
        )}
        {schoolLifeRows(active?.role).length > 0 && (
          <Card title={t('life.title')}>
            <div className="divide-y divide-line">
              {schoolLifeRows(active?.role).map((r) => (
                <ListRow key={r.to} to={r.to} icon={LIFE_ICON[r.to as keyof typeof LIFE_ICON]} title={r.title} detail={r.detail} />
              ))}
            </div>
          </Card>
        )}
        {/* 28 December 2026: staff open the Live Map from here (Checkpoint 4 said so, but the row was missing);
            the school admin also has Buses (trackers and routes) and Bus settings. */}
        {active && ['teacher', 'school_admin'].includes(active.role) && (
          <Card title={t('ba.moreTitle')}>
            <div className="divide-y divide-line">
              <ListRow to="/bus" icon={MapIcon} title={t('ba.liveMap')} detail={t('ba.liveMapDetail')} />
              {active.role === 'school_admin' && <ListRow to="/buses" icon={Bus} title={t('ba.buses')} detail={t('ba.busesDetail')} />}
              {active.role === 'school_admin' && <ListRow to="/bus-settings" icon={BusCog} title={t('ba.settings')} detail={t('ba.settingsDetail')} />}
            </div>
          </Card>
        )}
        <Card>
          <p className="text-title-sm font-semibold">{p ? `${p.first_name} ${p.last_name}` : ''}</p>
          <p className="text-ink-600">{active ? ROLE_LABEL[active.role] : ''}{active?.school ? ` · ${activeSchoolName(active, '')}` : ''}</p>
          {p?.email && !p.email.endsWith('.invalid') && <p className="break-all text-ink-600">{p.email}</p>}
        </Card>
        <Card>
          <div className="divide-y divide-line">
            <ListRow to="/notifications" icon={Bell} title={t('shell.alerts')} />
            {active && ['parent', 'teacher', 'school_admin'].includes(active.role) && <ListRow to="/notices" icon={Megaphone} title={t('quick.notices')} />}
            {active && ['parent', 'student'].includes(active.role) && <ListRow to="/marks" icon={BookOpen} title={t('quick.marks')} />}
            {active?.role === 'student' && <ListRow to="/bus" icon={Bus} title={t('bus.sheet')} detail="Map of your school" />}
            {active?.role === 'teacher' && <ListRow to="/timetable" icon={Calendar} title={t('sMore.yourTimetable')} />}
            {active?.role === 'school_admin' && <ListRow to="/messages" icon={MessageSquare} title={t('messages.title')} />}
            {active && (['parent', 'school_admin'].includes(active.role) || active.capabilities.includes('fees_clerk')) && (
              <ListRow to="/fees" icon={Wallet} title={t('quick.fees')} />
            )}
            {active?.role === 'school_admin' && <ListRow to="/board-pack" icon={Presentation} title={t('bp.title')} detail={t('bp.moreDetail')} />}
            {active?.role === 'school_admin' && <ListRow to="/school-setup" icon={School} title={t('schoolSetup.title')} detail={t('schoolSetup.rowDetail')} />}
            {active?.role === 'school_admin' && <ListRow to="/school-settings" icon={SlidersHorizontal} title={t('sMore.schoolSettings')} detail="Grading scale and incident types" />}
            {active && ['teacher', 'school_admin'].includes(active.role) && <ListRow to="/check-id" icon={ScanLine} title={t('chk.title')} detail={t('chk.rowDetail')} />}
            {active?.role === 'parent' && <ListRow to="/welfare" icon={HeartHandshake} title={t('sMore.notesFromTheSchool')} />}
            {active?.role === 'teacher' && <ListRow to="/welfare" icon={HeartHandshake} title={t('sMore.welfareAndIncidents')} />}
            <ListRow to="/privacy" icon={ShieldCheck} title={t('sMore.privacy')} detail="The notice, consent, and asking for your data" />
            <ListRow to="/settings/security" icon={KeyRound} title={t('sMore.passwordAndSignIn')} />
            <ListRow to="/settings/devices" icon={MonitorSmartphone} title={t('devices.title')} />
            <ListRow to="/settings" icon={Cog} title={t('sMore.displayAndDataSaver')} />
            {(ctx?.memberships.length ?? 0) > 1 && <ListRow to="/switch-role" icon={Repeat} title={t('shell.switchRole')} />}
            <ListRow to="/help" icon={CircleHelp} title={t('auth.help')} />
            <ListRow to="/about" icon={Info} title={t('sMore.aboutScholarhelmJa')} />
          </div>
        </Card>
        <Button variant="secondary" full icon={LogOut} onClick={() => signOut('user')}>{t('shell.signOut')}</Button>
      </div>
    </>
  );
}
