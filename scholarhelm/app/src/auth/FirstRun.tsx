// What a person sees before the app opens: the privacy notice (before
// first use, and again when it changes), choosing a role if they have
// more than one, and a short guide for their role.
import { useState } from 'react';
import {
  Bell, BookOpen, Bus, Building2, ChartColumn, ClipboardCheck, EyeOff, House, KeyRound, LogOut, MapPin,
  MessageSquare, ShieldCheck, Siren, TriangleAlert, Users, type LucideIcon,
} from 'lucide-react';
import { Alert, Button, ListRow, Skeleton } from '../design';
import { Markdown } from '../lib/markdown';
import { friendlyError, supabase } from '../lib/supabase';
import { useRpc } from '../lib/useRpc';
import { ROLE_LABEL, type Role } from '../lib/types';
import { AuthLayout } from './AuthLayout';
import { useAuth } from './AuthProvider';
import { t } from '../lib/i18n';

interface Notice {
  id: string;
  version: string;
  body_md: string;
  published_at: string;
  attorney_reviewed: boolean;
}

export function PrivacyNoticeText({ notice }: { notice: Notice }) {
  return (
    <div className="space-y-4">
      {!notice.attorney_reviewed && (
        <Alert tone="warning" title={t('sFirstRun.draft')}>
          {t('sFirstRun.thisNoticeHasNot')}
        </Alert>
      )}
      <div className="max-h-[50vh] overflow-y-auto rounded-control border border-line p-4" tabIndex={0} aria-label={t('sFirstRun.privacyNoticeText')}>
        <Markdown text={notice.body_md} />
      </div>
      <p className="text-caption text-ink-600">{t('sFirstRun.version')} {notice.version}</p>
    </div>
  );
}

export function PrivacyFirstRun() {
  const { refresh, signOut } = useAuth();
  const state = useRpc<Notice>('current_privacy_notice', { p_school: null });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function accept(id: string) {
    setBusy(true);
    const { error: err } = await supabase.rpc('acknowledge_privacy_notice', { p_notice_id: id });
    if (err) {
      setBusy(false);
      setError(friendlyError(err));
      return;
    }
    await refresh();
  }

  return (
    <AuthLayout title={t('sFirstRun.howWeUseYour')} intro="Please read this before you start. It is short." wide>
      {state.loading && <Skeleton lines={2} />}
      {state.error && <Alert tone="error" title={t('sFirstRun.theNoticeDidNot')}>{state.error}</Alert>}
      {state.data && (
        <div className="space-y-4">
          <PrivacyNoticeText notice={state.data} />
          {error && <Alert tone="error" title={t('study.notSaved')}>{error}</Alert>}
          <Button full busy={busy} icon={ShieldCheck} onClick={() => state.data && accept(state.data.id)}>
            {t('sFirstRun.iHaveReadThis')}
          </Button>
          <p className="text-caption text-ink-600">
            {t('sFirstRun.parentsYouWillBe')}
          </p>
        </div>
      )}
      <div className="mt-4">
        <Button variant="ghost" icon={LogOut} onClick={() => signOut('user')}>
          {t('shell.signOut')}
        </Button>
      </div>
    </AuthLayout>
  );
}

export function ChooseRole() {
  const { ctx, setActive, signOut } = useAuth();
  const icons: Record<Role, LucideIcon> = {
    student: BookOpen, parent: Users, teacher: ClipboardCheck, school_admin: Building2, driver: Bus, ministry_viewer: ChartColumn,
  };
  return (
    <AuthLayout title={t('sFirstRun.whichDoYouWant')} intro="You have more than one role. You can switch at any time from the menu.">
      <div className="divide-y divide-line">
        {(ctx?.memberships ?? []).map((m) => (
          <ListRow
            key={m.membership_id}
            icon={icons[m.role]}
            title={ROLE_LABEL[m.role]}
            detail={m.school?.name ?? 'All schools in your area'}
            onClick={() => setActive(m.membership_id)}
          />
        ))}
      </div>
      <div className="mt-4">
        <Button variant="ghost" icon={LogOut} onClick={() => signOut('user')}>
          {t('shell.signOut')}
        </Button>
      </div>
    </AuthLayout>
  );
}

export function NoAccess() {
  const { signOut } = useAuth();
  return (
    <AuthLayout title={t('sFirstRun.noSchoolLinkedYet')}>
      <div className="space-y-4">
        <Alert tone="info" title={t('sFirstRun.yourAccountIsNot')}>
          {t('sFirstRun.yourSchoolLinksYour')}
        </Alert>
        <Button variant="secondary" icon={LogOut} onClick={() => signOut('user')}>
          {t('shell.signOut')}
        </Button>
      </div>
    </AuthLayout>
  );
}

interface Step {
  icon: LucideIcon;
  title: string;
  text: string;
}

export const GUIDES: Record<Role, Step[]> = {
  student: [
    { icon: House, title: 'Today', text: "Today shows your lessons and the homework that's due soon." },
    { icon: BookOpen, title: 'Homework', text: 'Open Homework to see the details, and mark it done when you finish.' },
    { icon: Bell, title: 'Notices', text: 'School notices for you and your class appear in Notices.' },
    { icon: KeyRound, title: 'Keep your password private', text: 'Never share it. If someone else knows it, tell your form teacher.' },
  ],
  parent: [
    { icon: House, title: 'Today', text: 'See each of your children: today’s attendance, the bus, and any alerts from the school.' },
    { icon: ClipboardCheck, title: 'Attendance', text: 'See the attendance record, and send an absence note with a photo or a few words.' },
    { icon: Bus, title: 'Bus', text: 'When your child rides the school bus, see when they board and get off, and any delays.' },
    { icon: MessageSquare, title: 'Messages', text: "Message your child's teachers during school hours. Every message is kept on record." },
    { icon: ShieldCheck, title: 'Your privacy choices', text: 'You decide on consent for each child, and you can ask to see or correct their data at any time.' },
  ],
  teacher: [
    { icon: House, title: 'Today', text: "Your lessons, your form class and today's register in one place." },
    { icon: ClipboardCheck, title: 'The register takes seconds', text: 'Everyone starts as present. Tap only the pupils who are absent or late, then save.' },
    { icon: MessageSquare, title: 'Messages with parents', text: 'Only during the school hours your school sets. Students cannot message you privately.' },
    { icon: EyeOff, title: 'Only your classes', text: 'You see the pupils you teach and nobody else. Every change is recorded.' },
  ],
  school_admin: [
    { icon: House, title: 'Today', text: 'Attendance across the school and everything that needs attention, as soon as you open the app.' },
    { icon: Siren, title: 'Emergency broadcast', text: 'From Today, two taps and a confirmation reach every parent, staff member and driver.' },
    { icon: TriangleAlert, title: 'Alerts', text: 'Bus SOS, reported messages, absence notes and data requests waiting for you.' },
    { icon: ShieldCheck, title: 'Your account is protected', text: 'Admin sign-ins always need the code from your authenticator app.' },
  ],
  driver: [
    { icon: MapPin, title: 'Start your route', text: 'Press Start route when you set off. The bus location is shared only while the route is running.' },
    { icon: Users, title: 'Check each child on and off', text: 'Big buttons for each stop and each child. Parents are told automatically.' },
    { icon: Siren, title: 'SOS', text: 'In an emergency, press SOS. The school and the parents of the children on the bus are alerted at once.' },
  ],
  ministry_viewer: [
    { icon: ChartColumn, title: 'Totals only', text: 'You see counts and percentages. You never see names or any record about one person.' },
    { icon: EyeOff, title: 'Small groups are hidden', text: 'Any group of fewer than 10 students is hidden, so no child can be identified.' },
    { icon: Building2, title: 'Your area', text: 'You see the schools in your area: national, region or parish.' },
  ],
};

export function Guide({ role }: { role: Role }) {
  const { refresh } = useAuth();
  const steps = GUIDES[role];
  const [i, setI] = useState(0);
  const [busy, setBusy] = useState(false);
  const step = steps[i];
  if (!step) return null;
  const Icon = step.icon;
  const last = i === steps.length - 1;

  async function finish() {
    setBusy(true);
    await supabase.rpc('complete_onboarding', { p_role: role });
    await refresh();
  }

  return (
    <AuthLayout title={`Welcome, ${ROLE_LABEL[role].toLowerCase()}`} intro={`A quick guide: ${steps.length} short steps.`}>
      <div className="space-y-6">
        <div className="flex flex-col items-center gap-3 rounded-card bg-ok-50 p-6 text-center" aria-live="polite">
          <Icon aria-hidden="true" className="size-12 text-helm" />
          <h2 className="text-title-sm font-semibold">{step.title}</h2>
          <p>{step.text}</p>
          <p className="text-caption text-ink-600">
            {t('sFirstRun.step')} {i + 1} {t('sFirstRun.of')} {steps.length}
          </p>
        </div>
        <div className="flex gap-3">
          {i > 0 && (
            <Button variant="secondary" onClick={() => setI(i - 1)}>
              {t('sFirstRun.back')}
            </Button>
          )}
          <Button className="flex-1" busy={busy} onClick={() => (last ? finish() : setI(i + 1))}>
            {last ? 'Start using the app' : 'Next'}
          </Button>
        </div>
        {!last && (
          <Button variant="ghost" full onClick={finish}>
            {t('sFirstRun.skipTheGuide')}
          </Button>
        )}
        <p className="text-caption text-ink-600">{t('sFirstRun.youCanReadThis')}</p>
      </div>
    </AuthLayout>
  );
}
