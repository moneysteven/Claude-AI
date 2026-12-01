import { cloneElement, forwardRef, isValidElement, useId, useState, type InputHTMLAttributes, type ReactElement, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from "react";
import { AlertCircle, ChevronDown, Eye, EyeOff } from "lucide-react";
import { cn } from "@/lib/cn";

/**
 * Label + control + hint + error, wired with ids and aria-describedby / aria-invalid.
 *   <Field label="Phone" hint="We'll format it as 876-957-9360" error={errors.phone}>
 *     <Input inputMode="tel" … />
 *   </Field>
 */
export function Field({ label, hint, error, required, children, className, optional }: {
  label: ReactNode; hint?: ReactNode; error?: ReactNode; required?: boolean; optional?: boolean; className?: string;
  children: ReactElement<{ id?: string; "aria-describedby"?: string; "aria-invalid"?: boolean; required?: boolean }>;
}) {
  const id = useId();
  const hintId = hint ? `${id}-hint` : undefined;
  const errId = error ? `${id}-err` : undefined;
  const control = isValidElement(children)
    ? cloneElement(children, {
        id: children.props.id ?? id,
        "aria-describedby": [hintId, errId].filter(Boolean).join(" ") || undefined,
        "aria-invalid": error ? true : undefined,
        required: required ?? children.props.required
      })
    : children;
  return (
    <div className={cn("grid gap-1.5", className)}>
      <label htmlFor={children.props.id ?? id} className="text-[14px] font-semibold text-ink">
        {label}
        {required ? <span className="text-error" aria-hidden> *</span> : null}
        {optional ? <span className="ml-1 font-normal text-muted">(optional)</span> : null}
      </label>
      {control}
      {hint && !error ? <p id={hintId} className="text-[13px] text-muted">{hint}</p> : null}
      {error ? (
        <p id={errId} role="alert" className="flex items-center gap-1.5 text-[13.5px] font-medium text-error dark:text-[#F2877E]">
          <AlertCircle className="size-4 shrink-0" aria-hidden /> {error}
        </p>
      ) : null}
    </div>
  );
}

const control =
  "w-full min-h-touch rounded-[10px] border border-line-strong bg-surface px-3.5 py-2.5 text-[15px] text-ink placeholder:text-muted " +
  "transition-[border-color,box-shadow] duration-150 ease-out focus:outline-none focus:border-sky focus:shadow-[0_0_0_4px_var(--c-accent-tint)] " +
  "aria-[invalid=true]:border-error disabled:opacity-60 disabled:cursor-not-allowed";

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(function Input({ className, ...rest }, ref) {
  return <input ref={ref} className={cn(control, className)} {...rest} />;
});

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(function Textarea({ className, rows = 4, ...rest }, ref) {
  return <textarea ref={ref} rows={rows} className={cn(control, "min-h-[96px] resize-y", className)} {...rest} />;
});

export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement>>(function Select({ className, children, ...rest }, ref) {
  return (
    <div className="relative">
      <select ref={ref} className={cn(control, "appearance-none pr-10", className)} {...rest}>{children}</select>
      <ChevronDown className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
    </div>
  );
});

type CheckProps = Omit<InputHTMLAttributes<HTMLInputElement>, "type"> & { label: ReactNode; hint?: ReactNode };

function Choice({ type, label, hint, className, id, ...rest }: CheckProps & { type: "checkbox" | "radio" }) {
  const auto = useId();
  const cid = id ?? auto;
  return (
    <label htmlFor={cid} className={cn("flex min-h-touch cursor-pointer items-start gap-3 py-2.5", className)}>
      <input id={cid} type={type}
        className={cn("mt-0.5 size-5 shrink-0 cursor-pointer accent-[#0E6F9C] border-line-strong", type === "radio" ? "rounded-full" : "rounded")}
        aria-describedby={hint ? `${cid}-hint` : undefined} {...rest} />
      <span className="grid gap-0.5">
        <span className="text-[15px] font-medium text-ink">{label}</span>
        {hint ? <span id={`${cid}-hint`} className="text-[13px] text-muted">{hint}</span> : null}
      </span>
    </label>
  );
}
export const Checkbox = (p: CheckProps) => <Choice type="checkbox" {...p} />;
export const Radio = (p: CheckProps) => <Choice type="radio" {...p} />;

/** Group radios/checkboxes under a legend. */
export function ChoiceGroup({ legend, children, error, className }: { legend: ReactNode; children: ReactNode; error?: ReactNode; className?: string }) {
  return (
    <fieldset className={cn("grid gap-0.5", className)}>
      <legend className="mb-1 text-[14px] font-semibold text-ink">{legend}</legend>
      {children}
      {error ? <p role="alert" className="text-[13.5px] font-medium text-error">{error}</p> : null}
    </fieldset>
  );
}

/** Password input with a show/hide toggle (44px). Works inside <Field> (id/aria pass to the input). */
export const PasswordInput = forwardRef<HTMLInputElement, Omit<InputHTMLAttributes<HTMLInputElement>, "type">>(function PasswordInput({ className, ...rest }, ref) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <input ref={ref} type={show ? "text" : "password"} className={cn(control, "pr-12", className)} {...rest} />
      <button type="button" onClick={() => setShow((s) => !s)} aria-label={show ? "Hide password" : "Show password"} aria-pressed={show}
        className="absolute right-0 top-0 grid size-touch place-items-center rounded-r-[10px] text-muted hover:text-ink">
        {show ? <EyeOff className="size-5" aria-hidden /> : <Eye className="size-5" aria-hidden />}
      </button>
    </div>
  );
});
