/**
 * Form fields for the tools: a label above, one field, an error line below.
 * Every field is at least 44 points tall and keeps the 16-point text size, so
 * iPhone does not zoom in.
 */
import type { ComponentChildren } from 'preact';
import { useUid } from '../lib/preview';
import { cx } from './ui';

export type FieldType = 'text' | 'email' | 'tel' | 'number' | 'date' | 'time' | 'textarea' | 'select' | 'file';

export interface FieldSpec {
  id: string;
  label: string;
  type: FieldType;
  options?: string[];
  placeholder?: string;
  hint?: string;
  optional?: boolean;
  /** Extra check after "required": return an error line, or null. */
  check?: (v: string) => string | null;
}

export function Field({
  spec,
  value,
  error,
  onInput,
}: {
  spec: FieldSpec;
  value: string;
  error?: string | null;
  onInput: (v: string) => void;
}) {
  const id = useUid(`f-${spec.id}`);
  const errId = `${id}-err`;
  const hintId = `${id}-hint`;
  const described = [spec.hint && hintId, error && errId].filter(Boolean).join(' ') || undefined;
  const common = {
    id,
    'aria-invalid': error ? true : undefined,
    'aria-describedby': described,
    onInput: (e: Event) => onInput((e.currentTarget as HTMLInputElement).value),
  };
  let control: ComponentChildren;
  if (spec.type === 'textarea') {
    control = <textarea class="sh-input sh-input--area" rows={4} placeholder={spec.placeholder} value={value} {...common} />;
  } else if (spec.type === 'select') {
    control = (
      <select class="sh-input" value={value} {...common} onChange={common.onInput}>
        <option value="">Choose</option>
        {spec.options?.map((o) => (
          <option value={o}>{o}</option>
        ))}
      </select>
    );
  } else if (spec.type === 'file') {
    control = (
      <input
        class="sh-input sh-input--file"
        type="file"
        accept="image/*,.pdf"
        {...common}
        onChange={(e) => onInput((e.currentTarget as HTMLInputElement).files?.[0]?.name ?? '')}
        onInput={undefined}
      />
    );
  } else {
    const attrs = {
      class: 'sh-input',
      type: spec.type,
      inputMode: spec.type === 'tel' ? 'tel' : spec.type === 'number' ? 'numeric' : undefined,
      placeholder: spec.placeholder,
      value,
      ...common,
    } as Record<string, unknown>;
    control = <input {...attrs} />;
  }
  return (
    <div class={cx('sh-form__field', error && 'sh-form__field--error')}>
      <label class="t-sub t-strong sh-form__label" for={id}>
        {spec.label}
        {spec.optional && <span class="c-ink-2"> (optional)</span>}
      </label>
      {control}
      {spec.hint && (
        <p class="t-cap c-ink-2" id={hintId}>
          {spec.hint}
        </p>
      )}
      {error && (
        <p class="t-cap c-danger sh-form__error" id={errId} role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

/** Checks every field: required first, then the field's own check. */
export function validate(fields: FieldSpec[], values: Record<string, string>): Record<string, string> {
  const errors: Record<string, string> = {};
  for (const f of fields) {
    const v = (values[f.id] ?? '').trim();
    if (!v && !f.optional) errors[f.id] = f.type === 'select' ? `${f.label}: choose one.` : f.type === 'file' ? 'Add a photo or file.' : `${f.label}: fill this in.`;
    else if (v && f.check) {
      const e = f.check(v);
      if (e) errors[f.id] = e;
    }
  }
  return errors;
}
