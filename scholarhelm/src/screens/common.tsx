/**
 * Screens every role shares: a sub-screen frame with a back link, Messages,
 * a message thread, More (the role's tools) and Settings.
 */
import type { ComponentChildren } from 'preact';
import { useState } from 'preact/hooks';
import { Button, Chip, List, MyAvatar, Row, ScreenTitle, SwitchRow } from '../components/ui';
import { Icon } from '../components/Icon';
import { ADMIN_TABS, PARENT_TABS, Screen, Sheet, STUDENT_TABS, TEACHER_TABS, TabBar, type Tab } from '../components/layout';
import { Field } from '../components/form';
import { ConversationList, NewMessage, plainName, roleOfAccount, useThreads } from './messages';
import { formatDayMonth, initials, jamaicaTime } from '../lib/format';
import { accountFor, ROLE_LABEL, signOut, useSession, type Role } from '../lib/session';
import { resetStore, sendMessage, useStore, useValue } from '../lib/store';
import { DEMO_NOTHING_SENT, go, notify } from '../lib/notify';
import { markAllRead, tell, useNoticesFor, useNotifications, audienceLabel } from '../lib/school';
import { findTool, toolsFor } from '../tools/tools';
import { useUid } from '../lib/preview';

export const ROLE_TABS: Partial<Record<Role, Tab[]>> = {
  parent: PARENT_TABS,
  student: STUDENT_TABS,
  teacher: TEACHER_TABS,
  admin: ADMIN_TABS,
};

export const ROLE_SCHOOL: Record<Role, string[]> = {
  parent: ['school-demo-high', 'school-demo-primary'],
  student: ['school-demo-high'],
  teacher: ['school-demo-high'],
  admin: ['school-demo-high'],
  driver: ['school-demo-high'],
};

export function RoleTabs({ role, selected }: { role: Role; selected: string }) {
  const tabs = ROLE_TABS[role];
  return tabs ? <TabBar tabs={tabs} selected={selected} /> : null;
}

export function BackLink({ href, label }: { href: string; label: string }) {
  return (
    <a class="sh-back" href={href}>
      <Icon name="back" size="button" />
      <span>{label}</span>
    </a>
  );
}

/** A screen one level down: back link, title, one line, then the content. */
export function SubScreen({
  role,
  tab,
  back,
  title,
  sub,
  children,
  tabs = true,
}: {
  role: Role;
  tab: string;
  back: { href: string; label: string };
  title: string;
  sub?: string;
  children: ComponentChildren;
  tabs?: boolean;
}) {
  return (
    <>
      <Screen tabs={tabs && !!ROLE_TABS[role]}>
        <BackLink href={back.href} label={back.label} />
        <h1 class="t-display sh-detail__name">{title}</h1>
        {sub && <p class="t-sub sh-detail__line">{sub}</p>}
        <div class="sh-stack sh-section">{children}</div>
      </Screen>
      {tabs && <RoleTabs role={role} selected={tab} />}
    </>
  );
}

/** The bell: opens Notifications, with a count of unread ones. `onlyWhenUnread` keeps the mockup screens as drawn until something arrives. */
export function NotifyBell({ role, onlyWhenUnread = false }: { role: Role; onlyWhenUnread?: boolean }) {
  const me = accountFor(role);
  const { unread, reminders } = useNotifications(me.id);
  const count = unread + reminders.length;
  if (onlyWhenUnread && unread === 0) return null;
  // The spoken name holds the number as shown ("9+"), so voice control matches what people see.
  const shown = count > 9 ? '9+' : String(count);
  return (
    <button type="button" class="sh-bell sh-hit" aria-label={count ? `Notifications, ${shown} new` : 'Notifications'} onClick={() => go(`#/s/${role}-notifications`)}>
      <Icon name="notifications" size="row" />
      {count > 0 && (
        <span class="sh-bell__count t-num" aria-hidden="true">
          {shown}
        </span>
      )}
    </button>
  );
}

/** A top-level tab screen: eyebrow, title, the bell and the signed-in person's avatar (opens Settings). */
export function TabScreen({ role, tab, eyebrow, title, sub, children }: { role: Role; tab: string; eyebrow?: string; title: string; sub?: string; children: ComponentChildren }) {
  const me = accountFor(role);
  return (
    <>
      <Screen>
        <ScreenTitle
          eyebrow={eyebrow}
          title={title}
          sub={sub}
          aside={
            <>
              <NotifyBell role={role} />
              <MyAvatar initials={initials(plainName(me.name))} name={me.name} onClick={() => go(`#/s/${role}-settings`)} />
            </>
          }
        />
        <div class="sh-stack sh-section">{children}</div>
      </Screen>
      <RoleTabs role={role} selected={tab} />
    </>
  );
}

const day = (iso: string) => formatDayMonth(jamaicaTime(iso, '12:00'));

export function MessagesScreen({ role }: { role: Role }) {
  const me = accountFor(role);
  const schoolNotices = useNoticesFor(me.id, ROLE_SCHOOL[role]);
  const party = useThreads().flatMap((t) => t.parties).find((p) => p.id === me.id);
  return (
    <TabScreen role={role} tab="messages" title="Messages" sub="Teachers and the school office reply in school hours. Non-urgent notices wait until morning.">
      <ConversationList meId={me.id} />
      {role === 'teacher' && party && <NewMessage me={party} />}
      <List kind="icons" label="School notices" head={<h2 class="t-body t-strong sh-list__head">School notices</h2>}>
        {schoolNotices.map((n) => (
          <Row
            lead={
              <span class="sh-icon-tile" aria-hidden="true">
                <Icon name="messages" size="row" />
              </span>
            }
            title={n.title}
            sub={`${day(n.date)} · ${n.audience === 'school' ? '' : `For ${audienceLabel(n.audience).toLowerCase()} · `}${n.body}`}
            trail={n.urgent ? <Chip tone="danger" small>Urgent</Chip> : undefined}
          />
        ))}
      </List>
    </TabScreen>
  );
}

export function ThreadScreen({ threadId }: { threadId: string }) {
  const session = useSession();
  const t = useThreads().find((x) => x.id === threadId);
  const sent = useStore((s) => s.messages.filter((m) => m.threadId === threadId));
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);
  if (!t) {
    return (
      <SubScreen role={session?.role ?? 'parent'} tab="messages" back={{ href: session ? session.home : '#/s/parent-messages', label: 'Back' }} title="Conversation not found">
        <p class="t-sub">This conversation is not on this account.</p>
      </SubScreen>
    );
  }
  // Seen from the signed-in person's side; without a session (screenshots), from the family's side.
  const me = t.parties.find((p) => p.id === session?.id) ?? t.parties[1];
  const other = t.parties.find((p) => p !== me)!;
  const role: Role = roleOfAccount(me.id) ?? 'parent';
  const back = role === 'admin' ? { href: '#/t/admin-messages', label: 'Messages' } : { href: `#/s/${role}-messages`, label: 'Messages' };
  const all = [...t.messages, ...sent];
  return (
    <SubScreen role={role} tab={role === 'admin' ? 'more' : 'messages'} back={back} title={other.name} sub={other.about}>
      <div class="sh-thread" role="log" aria-label={`Messages with ${other.name}`}>
        {all.length === 0 && <p class="t-sub">No messages yet.</p>}
        {all.map((m) => (
          <p class={m.from === me.id ? 'sh-bubble sh-bubble--me t-body' : 'sh-bubble t-body'}>
            {m.text}
            <span class="sh-bubble__time t-cap">
              {m.from === me.id ? 'You' : other.name} · {m.time}
            </span>
          </p>
        ))}
      </div>
      <form
        class="sh-compose"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          if (!text.trim()) {
            setError('Write a message first.');
            return;
          }
          sendMessage({ threadId, from: me.id, text: text.trim(), time: 'Just now' });
          if (roleOfAccount(other.id)) tell([other.id], { kind: 'message', title: `Message from ${me.name}`, sub: text.trim(), href: `#/m/${threadId}` });
          setText('');
          setError(null);
          notify(`Message to ${other.name} saved. ${DEMO_NOTHING_SENT}`);
        }}
      >
        <Field spec={{ id: 'msg', label: 'Message', type: 'textarea', placeholder: `Write to ${other.name}` }} value={text} error={error} onInput={setText} />
        <Button variant="primary" icon="send" type="submit">
          Send
        </Button>
      </form>
    </SubScreen>
  );
}

/** Everything that has reached this account: absences, homework, notices, messages, the bus, and deadline reminders. */
export function NotificationsScreen({ role }: { role: Role }) {
  const me = accountFor(role);
  const { list, reminders, unread } = useNotifications(me.id);
  const back = role === 'driver' ? { href: '#/s/driver', label: 'Run' } : { href: `#/s/${role}-more`, label: 'More' };
  const icon = (kind: string) => (kind === 'bus' ? 'bus' : kind === 'absence' || kind === 'lateness' ? 'register' : kind === 'message' ? 'messages' : kind === 'notice' ? 'messages' : kind === 'report' ? 'marks' : 'document');
  return (
    <SubScreen role={role} tab="more" back={back} title="Notifications" sub="What has reached you in this demo visit." tabs={role !== 'driver'}>
      {reminders.length > 0 && (
        <List kind="icons" label="Deadlines coming up" head={<h2 class="t-body t-strong sh-list__head">Deadlines coming up</h2>}>
          {reminders.map((r) => (
            <Row
              lead={
                <span class="sh-icon-tile sh-icon-tile--warn" aria-hidden="true">
                  <Icon name="time" size="row" />
                </span>
              }
              title={r.title}
              sub={r.sub}
              chevron
              href={r.href}
            />
          ))}
        </List>
      )}
      {list.length ? (
        <List kind="icons" label="Notifications" head={<h2 class="t-body t-strong sh-list__head">Latest</h2>}>
          {list.map((n) => (
            <Row
              lead={
                <span class="sh-icon-tile" aria-hidden="true">
                  <Icon name={icon(n.kind)} size="row" />
                </span>
              }
              title={n.read ? n.title : <span class="sh-unread">{n.title}</span>}
              sub={n.read ? n.sub : `New · ${n.sub}`}
              chevron={!!n.href}
              href={n.href}
            />
          ))}
        </List>
      ) : (
        <p class="t-sub">Nothing new. When a teacher, the school or the bus driver does something that concerns you, it shows here.</p>
      )}
      {unread > 0 && (
        <Button variant="secondary" block icon="done" onClick={() => markAllRead(me.id)}>
          Mark All as Read
        </Button>
      )}
      <p class="t-cap c-ink-2">In the full app these also arrive as push notifications and email. Text messages are off for now.</p>
    </SubScreen>
  );
}

export function MoreScreen({ role }: { role: Role }) {
  const tools = toolsFor(role);
  return (
    <TabScreen role={role} tab="more" title="More" sub={`Every tool for ${ROLE_LABEL[role].toLowerCase()}s, in one list.`}>
      <List kind="icons" label="Tools">
        <Row
          lead={
            <span class="sh-icon-tile" aria-hidden="true">
              <Icon name="notifications" size="row" />
            </span>
          }
          title="Notifications"
          sub="Absences, homework, notices, messages and the bus"
          chevron
          href={`#/s/${role}-notifications`}
        />
        {tools.map((t) => (
          <Row
            lead={
              <span class="sh-icon-tile" aria-hidden="true">
                <Icon name={t.icon} size="row" />
              </span>
            }
            title={t.title}
            sub={t.sub}
            chevron
            href={`#/t/${t.id}`}
          />
        ))}
        <Row
          lead={
            <span class="sh-icon-tile" aria-hidden="true">
              <Icon name="privacy" size="row" />
            </span>
          }
          title="Settings"
          sub="Notifications, your account and signing out"
          chevron
          href={`#/s/${role}-settings`}
        />
      </List>
    </TabScreen>
  );
}

const REMIND_OPTIONS = [
  { value: 3, label: '3 days before' },
  { value: 2, label: '2 days before' },
  { value: 1, label: 'The day before' },
  { value: 0, label: 'Off' },
];

export function SettingsScreen({ role }: { role: Role }) {
  const session = useSession();
  const me = session ?? accountFor(role);
  const uid = useUid('settings');
  const [push, setPush] = useValue(`settings.push.${me.id}`, true);
  const [email, setEmail] = useValue(`settings.email.${me.id}`, true);
  const [quiet, setQuiet] = useValue(`settings.quiet.${me.id}`, true);
  const [remind, setRemind] = useValue<number>(`settings.reminders.${me.id}`, 3);
  const [confirm, setConfirm] = useState(false);
  const home = role === 'driver' ? '#/s/driver' : `#/s/${role}-more`;
  return (
    <SubScreen role={role} tab="more" back={{ href: home, label: role === 'driver' ? 'Run' : 'More' }} title="Settings" tabs={role !== 'driver'}>
      <section class="sh-card sh-card__body" aria-labelledby={`${uid}-acct`}>
        <h2 class="t-body t-strong" id={`${uid}-acct`}>
          {me.name}
        </h2>
        <p class="t-sub">{me.sub}</p>
        <p class="t-cap c-ink-2">Demo account. All names and data are invented.</p>
      </section>
      <List label="Notifications" head={<h2 class="t-body t-strong sh-list__head">Notifications</h2>}>
        <SwitchRow listItem title="Push notifications" sub="On this phone" checked={push} onChange={setPush} />
        <SwitchRow listItem title="Email" sub="A copy of urgent notices" checked={email} onChange={setEmail} />
        <SwitchRow listItem title="Quiet hours" sub="Non-urgent messages wait from 8:00 pm to 6:30 am" checked={quiet} onChange={setQuiet} />
      </List>
      {(role === 'parent' || role === 'student') && (
        <section class="sh-card sh-card__body" aria-labelledby={`${uid}-remind`}>
          <h2 class="t-body t-strong" id={`${uid}-remind`}>
            Deadline reminders
          </h2>
          <p class="t-sub">For homework, assignments and SBAs that are not handed in yet.</p>
          <div class="sh-accounts">
            {REMIND_OPTIONS.map((o) => (
              <Button variant={remind === o.value ? 'primary' : 'secondary'} block aria-pressed={remind === o.value} onClick={() => setRemind(o.value)}>
                {o.label}
              </Button>
            ))}
          </div>
        </section>
      )}
      <p class="t-cap c-ink-2">Text messages are off for now, so nothing arrives by SMS.</p>
      <Button
        variant="secondary"
        block
        onClick={() => {
          signOut();
          go('#/');
          notify('Signed out. What you did stays until you close the app, so you can sign in as someone else and see it.');
        }}
      >
        Sign Out
      </Button>
      <Button variant="secondary" block onClick={() => setConfirm(true)}>
        Start the Demo Again
      </Button>
      <Sheet open={confirm} onClose={() => setConfirm(false)} title="Start the demo again">
        <div class="sh-card__body sh-sheet__intro">
          <p class="t-body">This clears everything done in this visit, for every demo account: messages, homework, registers, notices and notifications.</p>
        </div>
        <div class="sh-actions">
          <Button variant="secondary" onClick={() => setConfirm(false)}>
            Keep It
          </Button>
          <Button
            variant="primary"
            onClick={() => {
              resetStore();
              signOut();
              setConfirm(false);
              go('#/');
              notify('The demo has started again.');
            }}
          >
            Start Again
          </Button>
        </div>
      </Sheet>
    </SubScreen>
  );
}

/** One tool from a More list (#/t/<id>), with a back link to that role's More. */
export function ToolScreen({ toolId }: { toolId: string }) {
  const session = useSession();
  const tool = findTool(toolId);
  const role: Role = tool && session && tool.roles.includes(session.role) ? session.role : (tool?.roles[0] ?? 'parent');
  if (!tool) {
    return (
      <SubScreen role={role} tab="more" back={{ href: `#/s/${role}-more`, label: 'More' }} title="Tool not found">
        <p class="t-sub">This tool is not on this account.</p>
      </SubScreen>
    );
  }
  const Body = tool.Body;
  return (
    <SubScreen role={role} tab="more" back={{ href: `#/s/${role}-more`, label: 'More' }} title={tool.title} sub={tool.sub}>
      <Body />
    </SubScreen>
  );
}
