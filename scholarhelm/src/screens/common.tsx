/**
 * Screens every role shares: a sub-screen frame with a back link, Messages,
 * a message thread, More (the role's tools) and Settings.
 */
import type { ComponentChildren } from 'preact';
import { useState } from 'preact/hooks';
import { Avatar, Button, List, MyAvatar, Row, ScreenTitle, SwitchRow } from '../components/ui';
import { Icon } from '../components/Icon';
import { ADMIN_TABS, PARENT_TABS, Screen, STUDENT_TABS, TEACHER_TABS, TabBar, type Tab } from '../components/layout';
import { Field } from '../components/form';
import { notices, threads } from '../lib/demo/more';
import { formatDayMonth, initials, jamaicaTime } from '../lib/format';
import { accountFor, ROLE_LABEL, signOut, useSession, type Role } from '../lib/session';
import { resetStore, sendMessage, useStore, useValue } from '../lib/store';
import { DEMO_NOTHING_SENT, go, notify } from '../lib/notify';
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

/** A top-level tab screen: eyebrow, title, the signed-in person's avatar (opens Settings). */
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
            <MyAvatar initials={initials(me.name.replace(/^(Mr|Mrs|Ms|Miss)\.?\s+/, ''))} name={me.name} onClick={() => go(`#/s/${role}-settings`)} />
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
  const sent = useStore((s) => s.messages);
  const mine = threads.filter((t) => t.owner === me.id);
  const schoolNotices = notices.filter((n) => ROLE_SCHOOL[role].includes(n.schoolId));
  return (
    <TabScreen role={role} tab="messages" title="Messages" sub="Teachers and the school office reply in school hours. Non-urgent notices wait until morning.">
      <List kind="people" label="Conversations" head={<h2 class="t-body t-strong sh-list__head">Conversations</h2>}>
        {mine.map((t) => {
          const extra = sent.filter((m) => m.threadId === t.id);
          const last = extra.length ? extra[extra.length - 1]!.text : t.messages[t.messages.length - 1]!.text;
          return <Row people lead={<Avatar initials={initials(t.with.replace(/^(Mr|Mrs|Ms|Miss)\.?\s+/, ''))} small />} title={t.with} sub={`${t.about} · ${last}`} chevron href={`#/m/${t.id}`} />;
        })}
      </List>
      <List kind="icons" label="School notices" head={<h2 class="t-body t-strong sh-list__head">School notices</h2>}>
        {schoolNotices.map((n) => (
          <Row
            lead={
              <span class="sh-icon-tile" aria-hidden="true">
                <Icon name="messages" size="row" />
              </span>
            }
            title={n.title}
            sub={`${day(n.date)} · ${n.body}`}
          />
        ))}
      </List>
    </TabScreen>
  );
}

export function ThreadScreen({ threadId }: { threadId: string }) {
  const t = threads.find((x) => x.id === threadId);
  const role: Role = t?.owner === 'acct-teacher' ? 'teacher' : 'parent';
  const sent = useStore((s) => s.messages.filter((m) => m.threadId === threadId));
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);
  if (!t) {
    return (
      <SubScreen role="parent" tab="messages" back={{ href: '#/s/parent-messages', label: 'Messages' }} title="Conversation not found">
        <p class="t-sub">This conversation is not on this account.</p>
      </SubScreen>
    );
  }
  const all = [...t.messages, ...sent];
  return (
    <SubScreen role={role} tab="messages" back={{ href: `#/s/${role}-messages`, label: 'Messages' }} title={t.with} sub={t.about}>
      <div class="sh-thread" role="log" aria-label={`Messages with ${t.with}`}>
        {all.map((m) => (
          <p class={m.from === 'me' ? 'sh-bubble sh-bubble--me t-body' : 'sh-bubble t-body'}>
            {m.text}
            <span class="sh-bubble__time t-cap">{m.from === 'me' ? 'You' : t.with} · {m.time}</span>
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
          sendMessage({ threadId, from: 'me', text: text.trim(), time: 'Just now' });
          setText('');
          setError(null);
          notify(`Message to ${t.with} saved. ${DEMO_NOTHING_SENT}`);
        }}
      >
        <Field spec={{ id: 'msg', label: 'Message', type: 'textarea', placeholder: `Write to ${t.with}` }} value={text} error={error} onInput={setText} />
        <Button variant="primary" icon="send" type="submit">
          Send
        </Button>
      </form>
    </SubScreen>
  );
}

export function MoreScreen({ role }: { role: Role }) {
  const tools = toolsFor(role);
  return (
    <TabScreen role={role} tab="more" title="More" sub={`Every tool for ${ROLE_LABEL[role].toLowerCase()}s, in one list.`}>
      <List kind="icons" label="Tools">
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

export function SettingsScreen({ role }: { role: Role }) {
  const session = useSession();
  const me = session ?? accountFor(role);
  const uid = useUid('settings');
  const [push, setPush] = useValue('settings.push', true);
  const [email, setEmail] = useValue('settings.email', true);
  const [quiet, setQuiet] = useValue('settings.quiet', true);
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
      <p class="t-cap c-ink-2">Text messages are off for now, so nothing arrives by SMS.</p>
      <Button
        variant="secondary"
        block
        onClick={() => {
          signOut();
          resetStore();
          go('#/');
          notify('Signed out.');
        }}
      >
        Sign Out
      </Button>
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
