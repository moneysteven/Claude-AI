/**
 * Building blocks for the tools in each role's More list. Every tool does
 * something visible: a form checks what was entered and confirms it, a list
 * opens its rows, a checklist ticks. In the demo nothing leaves the phone, and
 * each confirmation says so.
 */
import type { ComponentChildren } from 'preact';
import { useState } from 'preact/hooks';
import { Button, Chip, List, Row, SwitchRow } from '../components/ui';
import { Sheet } from '../components/layout';
import { Field, validate, type FieldSpec } from '../components/form';
import { addLog, useStore, useValue } from '../lib/store';
import { useSession } from '../lib/session';
import { DEMO_NOTHING_SENT, notify } from '../lib/notify';
import type { IconName } from '../components/Icon';
import type { Tone } from '../lib/views';

/** A form: fields, one primary button, a confirmation, and what was done before. */
export function FormTool({
  kind,
  fields,
  submit,
  done,
  intro,
  sends = true,
  historyTitle = 'Done so far',
  run,
}: {
  kind: string;
  fields: FieldSpec[];
  submit: string;
  /** Turns the values into the line shown in the history and the toast. */
  done: (v: Record<string, string>) => { title: string; sub: string; toast: string };
  intro?: ComponentChildren;
  /** True when the action would reach other people (then the toast says nothing was sent). */
  sends?: boolean;
  historyTitle?: string;
  /** Does the real work (lib/school.ts), which records it under `kind` and tells the people concerned. Without it, the form only records it. */
  run?: (v: Record<string, string>) => void;
}) {
  const blank = Object.fromEntries(fields.map((f) => [f.id, ''])) as Record<string, string>;
  const [values, setValues] = useState<Record<string, string>>(blank);
  const [errors, setErrors] = useState<Record<string, string>>({});
  // Each person sees what they did (the log is shared by every demo account on this phone).
  const me = useSession()?.name;
  const history = useStore((s) => s.log.filter((e) => e.kind === kind && (!me || e.by === me)));
  return (
    <>
      {intro && <div class="sh-card sh-card__body">{intro}</div>}
      <form
        class="sh-card sh-form"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          const errs = validate(fields, values);
          setErrors(errs);
          if (Object.keys(errs).length) return;
          const d = done(values);
          if (run) run(values);
          else addLog({ kind, title: d.title, sub: d.sub });
          notify(sends ? `${d.toast} ${DEMO_NOTHING_SENT}` : d.toast);
          setValues(blank);
        }}
      >
        {fields.map((f) => (
          <Field spec={f} value={values[f.id] ?? ''} error={errors[f.id]} onInput={(v) => setValues({ ...values, [f.id]: v })} />
        ))}
        <button type="submit" class="sh-btn sh-btn--primary sh-btn--block">
          <span>{submit}</span>
        </button>
      </form>
      {history.length > 0 && (
        <List label={historyTitle} head={<h2 class="t-body t-strong sh-list__head">{historyTitle}</h2>}>
          {history.map((h) => (
            <Row title={h.title} sub={h.sub} trail={<Chip tone="ok" small>Saved</Chip>} />
          ))}
        </List>
      )}
    </>
  );
}

export interface ListItem {
  title: string;
  sub?: string;
  trail?: string;
  tone?: Tone;
  /** Lines shown when the row is opened. */
  detail?: string[];
  icon?: IconName;
}

/** Rows that open a sheet with the detail. */
export function ListTool({ title, items, empty }: { title?: string; items: ListItem[]; empty?: string }) {
  const [open, setOpen] = useState<ListItem | null>(null);
  if (!items.length) return <p class="t-sub">{empty ?? 'Nothing here yet.'}</p>;
  return (
    <>
      <List label={title ?? 'Items'} head={title ? <h2 class="t-body t-strong sh-list__head">{title}</h2> : undefined}>
        {items.map((it) => (
          <Row
            title={it.title}
            sub={it.sub}
            trail={it.trail ? <Chip tone={it.tone ?? 'neutral'} small>{it.trail}</Chip> : undefined}
            chevron={!!it.detail}
            onClick={it.detail ? () => setOpen(it) : undefined}
          />
        ))}
      </List>
      <Sheet open={open !== null} onClose={() => setOpen(null)} title={open?.title ?? ''}>
        <div class="sh-card__body">
          {open?.detail?.map((l) => (
            <p class="t-body">{l}</p>
          ))}
        </div>
      </Sheet>
    </>
  );
}

/** Ticks that stay ticked while the app is open. */
export function ChecklistTool({ kind, title, items }: { kind: string; title: string; items: Array<{ id: string; title: string; sub?: string }> }) {
  const [ticked, setTicked] = useValue<string[]>(`check.${kind}`, []);
  return (
    <>
      <p class="t-sub">
        {ticked.length} of {items.length} done
      </p>
      <List label={title} head={<h2 class="t-body t-strong sh-list__head">{title}</h2>}>
        {items.map((it) => (
          <SwitchRow
            listItem
            title={it.title}
            sub={it.sub}
            checked={ticked.includes(it.id)}
            onChange={(on) => setTicked(on ? [...ticked, it.id] : ticked.filter((x) => x !== it.id))}
          />
        ))}
      </List>
    </>
  );
}

/** One choice from a few, then a confirmation. */
export function PollTool({ kind, question, options }: { kind: string; question: string; options: string[] }) {
  const [choice, setChoice] = useValue<string | null>(`poll.${kind}`, null);
  return (
    <section class="sh-card sh-card__body">
      <h2 class="t-body t-strong">{question}</h2>
      <div class="sh-accounts">
        {options.map((o) => (
          <Button
            variant={choice === o ? 'primary' : 'secondary'}
            block
            aria-pressed={choice === o}
            onClick={() => {
              setChoice(o);
              notify(`Answer saved: ${o}. ${DEMO_NOTHING_SENT}`);
            }}
          >
            {o}
          </Button>
        ))}
      </div>
      {choice && <p class="t-sub">Your answer: {choice}. You can change it until the survey closes.</p>}
    </section>
  );
}

/** Plain text in a card. */
export function InfoCard({ title, lines }: { title?: string; lines: string[] }) {
  return (
    <section class="sh-card sh-card__body">
      {title && <h2 class="t-body t-strong">{title}</h2>}
      {lines.map((l) => (
        <p class="t-sub">{l}</p>
      ))}
    </section>
  );
}
