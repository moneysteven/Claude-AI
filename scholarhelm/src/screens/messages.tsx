/**
 * Conversations between people: a parent and a teacher, the office and a
 * family. Each side sees the same thread from their own account. Demo build:
 * SIMULATED, messages stay on this phone.
 */
import { useState } from 'preact/hooks';
import { Avatar, Button, List, Row } from '../components/ui';
import { Sheet } from '../components/layout';
import { Field, validate, type FieldSpec } from '../components/form';
import { threads as baseThreads, type Party, type Thread } from '../lib/demo/more';
import { students } from '../lib/demo/data';
import { initials } from '../lib/format';
import { pushItem, sendMessage, useList, useStore } from '../lib/store';
import { DEMO_NOTHING_SENT, go, notify } from '../lib/notify';
import { tell } from '../lib/school';
import { DEMO_ACCOUNTS, type Role } from '../lib/session';

export const plainName = (name: string) => name.replace(/^(Mr|Mrs|Ms|Miss)\.?\s+/, '');

/** Every conversation: the demo ones, plus any a demo account started on this phone. */
export function useThreads(): Thread[] {
  return [...useList<Thread>('threads'), ...baseThreads];
}

export const roleOfAccount = (id: string): Role | null => DEMO_ACCOUNTS.find((a) => a.id === id)?.role ?? null;

/** The conversations one account is in, newest message last in each. */
export function ConversationList({ meId }: { meId: string }) {
  const all = useThreads();
  const sent = useStore((s) => s.messages);
  const mine = all.filter((t) => t.parties.some((p) => p.id === meId));
  if (!mine.length) return <p class="t-sub">No conversations yet.</p>;
  return (
    <List kind="people" label="Conversations" head={<h2 class="t-body t-strong sh-list__head">Conversations</h2>}>
      {mine.map((t) => {
        const other = t.parties.find((p) => p.id !== meId)!;
        const extra = sent.filter((m) => m.threadId === t.id);
        const last = extra.length ? extra[extra.length - 1]! : t.messages[t.messages.length - 1];
        const line = last ? `${last.from === meId ? 'You: ' : ''}${last.text}` : 'No messages yet';
        return <Row people lead={<Avatar initials={initials(plainName(other.name))} small />} title={other.name} sub={`${other.about} · ${line}`} chevron href={`#/m/${t.id}`} />;
      })}
    </List>
  );
}

/** Staff start a conversation with a student's parent. Kemar's mother already has one with Mr. Reid and the office. */
export function NewMessage({ me, formId = 'form-10b' }: { me: Party; formId?: string }) {
  const all = useThreads();
  const [open, setOpen] = useState(false);
  const [v, setV] = useState<Record<string, string>>({ who: '', text: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const form = students.filter((s) => s.formId === formId);
  const fields: FieldSpec[] = [
    { id: 'who', label: 'To', type: 'select', options: form.map((s) => `Parent of ${s.firstName} ${s.lastName}`) },
    { id: 'text', label: 'Message', type: 'textarea' },
  ];
  return (
    <>
      <Button variant="secondary" block icon="send" onClick={() => setOpen(true)}>
        New Message
      </Button>
      <Sheet open={open} onClose={() => setOpen(false)} title="New message">
        <form
          class="sh-form"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            const errs = validate(fields, v);
            setErrors(errs);
            if (Object.keys(errs).length) return;
            const s = form.find((x) => `Parent of ${x.firstName} ${x.lastName}` === v.who)!;
            const parentId = s.firstName === 'Kemar' && s.lastName === 'Campbell' ? 'acct-parent' : `guardian-${s.id}`;
            let t = all.find((x) => x.parties.some((p) => p.id === me.id) && x.parties.some((p) => p.id === parentId));
            if (!t) {
              t = {
                id: `th-new-${me.id}-${s.id}`,
                parties: [me, { id: parentId, name: parentId === 'acct-parent' ? 'Andrea Campbell' : v.who, about: `Parent of ${s.firstName} ${s.lastName}, ${s.className.replace('Form ', '')}` }],
                messages: [],
              };
              pushItem<Thread>('threads', t);
            }
            sendMessage({ threadId: t.id, from: me.id, text: v.text.trim(), time: 'Just now' });
            if (parentId === 'acct-parent') tell(['acct-parent'], { kind: 'message', title: `Message from ${me.name}`, sub: v.text.trim(), href: `#/m/${t.id}` });
            notify(`Message to ${v.who.toLowerCase().replace('parent of', 'the parent of')} saved. ${DEMO_NOTHING_SENT}`);
            setOpen(false);
            setV({ who: '', text: '' });
            go(`#/m/${t.id}`);
          }}
        >
          {fields.map((f) => (
            <Field spec={f} value={v[f.id] ?? ''} error={errors[f.id]} onInput={(x) => setV({ ...v, [f.id]: x })} />
          ))}
          <Button variant="primary" block icon="send" type="submit">
            Send
          </Button>
        </form>
      </Sheet>
    </>
  );
}

