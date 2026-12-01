import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { UserCheck } from "lucide-react";
import { Field, Input, Select, Textarea } from "@/components/ui";
import { useBranch, type Branch } from "@/lib/branches";
import { cn } from "@/lib/cn";
import { PARISHES, displayPhone, normalisePhoneE164 } from "./phone";
import { useCustomerByPhone, type CustomerInput, type FormErrors } from "./api";

/**
 * Name, phone (one customer per phone number, normalised exactly like the website RPCs), email,
 * branch, parish, notes. Used by "New customer" and the profile's Edit drawer.
 */
export function CustomerFields({ value, onChange, errors, branchMode, selfId, children, single, hideNotes }: {
  value: CustomerInput;
  onChange: (v: CustomerInput) => void;
  errors: FormErrors;
  /** "pick": choose any branch; "fixed": show the branch read-only (branch-locked roles / not owner-manager) */
  branchMode: "pick" | "fixed";
  /** the customer being edited (so their own phone is not reported as a duplicate) */
  selfId?: string;
  children?: ReactNode;
  /** one column (inside a drawer) */
  single?: boolean;
  /** the profile edits notes in its own card */
  hideNotes?: boolean;
}) {
  const { branches, byId } = useBranch();
  const set = <K extends keyof CustomerInput>(k: K, v: CustomerInput[K]) => onChange({ ...value, [k]: v });
  const e164 = normalisePhoneE164(value.phone);
  const dup = useCustomerByPhone(value.phone).data;
  const duplicate = dup && dup.id !== selfId ? dup : null;
  const fixedBranch: Branch | undefined = byId(value.branch_id);

  const phoneHint = e164 ? <>Saved as <span className="tnum font-semibold text-ink">{displayPhone(e164)}</span>. 7 digits get 876 added, like the website.</>
    : "Any format: 876 957 9360, 957-9360 or +1 876 957 9360.";

  return (
    <div className={cn("grid items-start gap-5", !single && "md:grid-cols-2")}>
      <Field label="Full name" required error={errors.name} className={single ? undefined : "md:col-span-2"}>
        <Input value={value.name} onChange={(e) => set("name", e.target.value)} autoComplete="off" maxLength={120} placeholder="e.g. the name they gave on the phone" />
      </Field>
      <div className="grid gap-2">
        <Field label="Phone" required error={errors.phone} hint={phoneHint}>
          <Input value={value.phone} onChange={(e) => set("phone", e.target.value)} inputMode="tel" autoComplete="off" maxLength={20} className="tnum" />
        </Field>
        {duplicate ? (
          <p role="status" className="flex flex-wrap items-center gap-x-2 gap-y-1 rounded-[10px] border border-line bg-accent-tint px-3 py-2 text-[14px] text-ink">
            <UserCheck className="size-4 shrink-0 text-sky-ink dark:text-sky-hover" aria-hidden />
            Already a customer: <strong>{duplicate.name}</strong>
            <Link to={`/customers/${duplicate.id}`} className="font-semibold text-link underline-offset-2 hover:underline">Open profile</Link>
          </p>
        ) : null}
      </div>
      <Field label="Email" optional error={errors.email}>
        <Input type="email" value={value.email} onChange={(e) => set("email", e.target.value)} autoComplete="off" maxLength={120} />
      </Field>
      {branchMode === "pick" ? (
        <Field label="Branch" required error={errors.branch_id} hint="The branch that looks after this customer.">
          <Select value={value.branch_id ?? ""} onChange={(e) => set("branch_id", e.target.value || null)}>
            <option value="">Choose a branch…</option>
            {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
          </Select>
        </Field>
      ) : (
        <div className="grid gap-1.5">
          <span className="text-[14px] font-semibold text-ink">Branch</span>
          <p className="flex min-h-touch items-center rounded-[10px] border border-line bg-surface-2 px-3.5 text-[15px] text-body">
            {fixedBranch?.name ?? "Your branch"}
          </p>
          {errors.branch_id ? <p role="alert" className="text-[13.5px] font-medium text-error">{errors.branch_id}</p> : null}
        </div>
      )}
      <Field label="Parish" optional>
        <Select value={value.parish} onChange={(e) => set("parish", e.target.value)}>
          <option value="">Not given</option>
          {PARISHES.map((p) => <option key={p} value={p}>{p}</option>)}
          {value.parish && !(PARISHES as readonly string[]).includes(value.parish) ? <option value={value.parish}>{value.parish}</option> : null}
        </Select>
      </Field>
      {children}
      {hideNotes ? null : <Field label="Notes" optional error={errors.notes} className={single ? undefined : "md:col-span-2"} hint="Anything the team should know: best time to call, gate code, how they heard about us.">
        <Textarea value={value.notes} onChange={(e) => set("notes", e.target.value)} rows={3} maxLength={2000} />
      </Field>}
    </div>
  );
}

export const emptyCustomer = (branchId: string | null): CustomerInput => ({ name: "", phone: "", email: "", parish: "", branch_id: branchId, notes: "" });
