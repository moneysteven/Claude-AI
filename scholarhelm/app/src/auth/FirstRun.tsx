// What a person sees before the app opens: the privacy notice (before
// first use, and again when it changes), choosing a role if they have
// more than one, and a short guide for their role.
import { useState } from 'react';
import {
  Bell, BookOpen, Bus, Building2, ChartColumn, ClipboardCheck, EyeOff, House, KeyRound, LogOut, MapPin,
  MessageSquare, ShieldCheck, Siren, TriangleAlert, Users, type LucideIcon,
} from 'lucide-react';
import { Alert, Button, ListRow, Skeleton } from '../design/v2';
import { Markdown } from '../lib/markdown';
import { friendlyError, supabase } from '../lib/supabase';
import { useRpc } from '../lib/useRpc';
import { ROLE_LABEL, type Role } from '../lib/types';
import { AuthLayout } from './AuthLayout';
import { useAuth } from './AuthProvider';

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
        <Alert tone="warning" title="Draft">
          This notice has not yet been reviewed by an attorney.
        </Alert>
      )}
      <div className="max-h-[50vh] overflow-y-auto rounded-ctl border border-rule p-4" tabIndex={0} aria-label="Privacy notice text">
        <Markdown text={notice.body_md} />
      </div>
      <p className="text-sec text-fg-2">Version {notice.version}</p>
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
    <AuthLayout title="How we use your information" intro="Please read this before you start. It is short." wide>
      {state.loading && <Skeleton lines={2} />}
      {state.error && <Alert tone="error" title="The notice did not load">{state.error}</Alert>}
      {state.data && (
        <div className="space-y-4">
          <PrivacyNoticeText notice={state.data} />
          {error && <Alert tone="error" title="Not saved">{error}</Alert>}
          <Button full busy={busy} icon={ShieldCheck} onClick={() => state.data && accept(state.data.id)}>
            I have read this
          </Button>
          <p className="text-sec text-fg-2">
            Parents: you will be asked separately for consent for each child. You can change it at any time in Privacy.
          </p>
        </div>
      )}
      <div className="mt-4">
        <Button variant="ghost" icon={LogOut} onClick={() => signOut('user')}>
          Sign out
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
    <AuthLayout title="Which do you want to use?" intro="You have more than one role. You can switch at any time from the menu.">
      <div className="divide-y divide-rule">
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
          Sign out
        </Button>
      </div>
    </AuthLayout>
  );
}

export function NoAccess() {
  const { signOut } = useAuth();
  return (
    <AuthLayout title="No school linked yet">
      <div className="space-y-4">
        <Alert tone="info" title="Your account is not linked to a school">
          Your school links your account when they add you. If you think this is wrong, contact the school office.
        </Alert>
        <Button variant="secondary" icon={LogOut} onClick={() => signOut('user')}>
          Sign out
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
    <AuthLayout title="A short guide to the app" intro={`For your account as: ${ROLE_LABEL[role]}. ${steps.length} steps.`}>
      <div className="space-y-6">
        <div className="rounded-box border border-rule bg-surface-2 p-4" aria-live="polite">
          <p className="mb-2 text-sec text-fg-2">Step {i + 1} of {steps.length}</p>
          <h2 className="flex items-center gap-2 text-section font-semibold text-ink-900">
            <Icon aria-hidden="true" className="size-5 shrink-0 text-fg-2" />
            {step.title}
          </h2>
          <p className="mt-2 text-fg">{step.text}</p>
        </div>
        <div className="flex gap-4">
          {i > 0 && (
            <Button variant="secondary" onClick={() => setI(i - 1)}>
              Back
            </Button>
          )}
          <Button className="flex-1" busy={busy} onClick={() => (last ? finish() : setI(i + 1))}>
            {last ? 'Start using the app' : 'Next'}
          </Button>
        </div>
        {!last && (
          <Button variant="ghost" full onClick={finish}>
            Skip the guide
          </Button>
        )}
        <p className="text-sec text-fg-2">You can read this again any time in Help.</p>
      </div>
    </AuthLayout>
  );
}
