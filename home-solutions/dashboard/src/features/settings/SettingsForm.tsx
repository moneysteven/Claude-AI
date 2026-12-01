import { useEffect, useMemo, useState, type FormEvent, type InputHTMLAttributes, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Save } from "lucide-react";
import { Button, ButtonLink, Card, CardBody, EmptyState, Input, PageHeader, Skeleton, useToast } from "@/components/ui";
import type { Update } from "@/lib/database.types";
import { errText, invalidateSettings, updateSettings, useSettingsRow, type SettingsRow } from "./api";
import { useSection } from "./sectionsMeta";

type Draft<K extends keyof SettingsRow> = Pick<SettingsRow, K>;

const same = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

/**
 * A Settings section that edits columns of the single settings row. ONE primary button ("Save
 * changes") in the PageHeader; saving shows a toast with Undo (puts the previous values back).
 * `normalise` turns the draft into what is stored (trim, "" → null) and returns an error sentence
 * per field when something is wrong.
 */
export function SettingsForm<K extends keyof SettingsRow>({ keys, children, normalise, intro }: {
  keys: readonly K[];
  children: (draft: Draft<K>, set: <F extends K>(k: F, v: SettingsRow[F]) => void, errors: Partial<Record<K, string>>) => ReactNode;
  normalise?: (d: Draft<K>) => { value: Draft<K>; errors: Partial<Record<K, string>> };
  intro?: ReactNode;
}) {
  const section = useSection();
  const q = useSettingsRow();
  const qc = useQueryClient();
  const toast = useToast();
  const pick = (r: SettingsRow): Draft<K> => Object.fromEntries(keys.map((k) => [k, r[k]])) as Draft<K>;
  const [draft, setDraft] = useState<Draft<K> | null>(null);
  const [errors, setErrors] = useState<Partial<Record<K, string>>>({});
  const [saving, setSaving] = useState(false);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { if (q.data && !draft) setDraft(pick(q.data)); }, [q.data]);

  const original = useMemo(() => (q.data ? pick(q.data) : null), [q.data]); // eslint-disable-line react-hooks/exhaustive-deps
  const dirty = Boolean(draft && original && keys.some((k) => !same(draft[k], original[k])));
  const set = <F extends K>(k: F, v: SettingsRow[F]) => { setDraft((d) => (d ? { ...d, [k]: v } : d)); setErrors((e) => ({ ...e, [k]: undefined })); };

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!draft || !original) return;
    const n = normalise ? normalise(draft) : { value: draft, errors: {} };
    if (Object.values(n.errors).some(Boolean)) { setErrors(n.errors); return; }
    const changed = keys.filter((k) => !same(n.value[k], original[k]));
    if (!changed.length) { setDraft(n.value); toast.show({ title: "Nothing to save", tone: "info", description: "You haven't changed anything yet." }); return; }
    const patch = Object.fromEntries(changed.map((k) => [k, n.value[k]])) as Update<"settings">;
    const undo = Object.fromEntries(changed.map((k) => [k, original[k]])) as Update<"settings">;
    setSaving(true);
    try {
      const row = await updateSettings(patch);
      qc.setQueryData(["settings", "row"], row);
      setDraft(pick(row));
      invalidateSettings(qc);
      toast.show({
        title: `${section?.label ?? "Settings"} saved`, description: section?.website ? "The website shows it after a reload." : undefined,
        action: { label: "Undo", onClick: async () => {
          try { const back = await updateSettings(undo); qc.setQueryData(["settings", "row"], back); setDraft(pick(back)); invalidateSettings(qc); toast.show({ title: "Change undone", tone: "info" }); }
          catch (err) { toast.show({ title: "Could not undo", description: errText(err), tone: "error" }); }
        } }
      });
    } catch (err) {
      toast.show({ title: "Not saved", description: errText(err), tone: "error" });
    } finally { setSaving(false); }
  }

  return (
    <>
      <SectionHeader primary={<Button type="submit" form="settings-form" variant="primary" icon={Save} loading={saving} disabled={!draft}>{dirty ? "Save changes" : "Saved"}</Button>} />
      {q.isError ? (
        <Card><CardBody className="pt-5"><EmptyState compact title="Settings could not load" action={<Button onClick={() => q.refetch()}>Try again</Button>}>{errText(q.error)}</EmptyState></CardBody></Card>
      ) : !draft ? (
        <Card><CardBody className="grid gap-4 pt-5">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-16 w-full" />)}</CardBody></Card>
      ) : (
        <form id="settings-form" onSubmit={onSubmit} noValidate className="grid grid-cols-[minmax(0,1fr)] gap-4">
          {intro}
          {children(draft, set, errors)}
          {dirty ? <p className="text-[13.5px] text-muted" role="status">You have unsaved changes. Press <strong className="text-ink">Save changes</strong> at the top.</p> : null}
        </form>
      )}
    </>
  );
}

/** Page header for a settings section (title, description, the one primary button). */
export function SectionHeader({ primary, actions }: { primary?: ReactNode; actions?: ReactNode }) {
  const s = useSection();
  return (
    <PageHeader eyebrow="Settings · owner only" title={s?.label ?? "Settings"} description={s?.description}
      actions={<>{actions}<ButtonLink to="/settings" variant="ghost">All settings</ButtonLink></>} primary={primary} />
  );
}

/** "" / whitespace → null; otherwise trimmed. */
export const nullIfBlank = (v: string | null | undefined) => { const t = (v ?? "").trim(); return t ? t : null; };
/** Parse a money/number input: "" → null, invalid → NaN. */
export const numOrNull = (v: string) => { const t = v.replace(/[,$\s]|JMD/gi, ""); return t === "" ? null : Number(t); };

/**
 * Number input that keeps what the person typed (so "1." or "abc" are not lost) and reports
 * null for empty, NaN for not-a-number (the form's normalise() turns NaN into an error message).
 */
export function NumInput({ value, onValue, ...rest }: Omit<InputHTMLAttributes<HTMLInputElement>, "value" | "onChange"> & { value: number | null; onValue: (n: number | null) => void }) {
  const [text, setText] = useState(value === null || Number.isNaN(value) ? "" : String(value));
  useEffect(() => {
    setText((t) => { const cur = numOrNull(t); return cur === value || (Number.isNaN(cur) && Number.isNaN(value)) ? t : value === null ? "" : String(value); });
  }, [value]);
  return <Input inputMode="decimal" autoComplete="off" value={text} onChange={(e) => { setText(e.target.value); onValue(numOrNull(e.target.value)); }} {...rest} />;
}
