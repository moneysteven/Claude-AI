// Staff & roles (owner only). New sign-ups get an inactive staff row automatically and see "Your
// account is waiting for the owner to activate it" until the owner sets a role (and a home branch
// for branch managers / sales reps) here. The database keeps at least one active owner and audits
// every role, branch and activation change. Counter PIN reset: reset_staff_pin (owner only).
import { useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { KeyRound, Pencil, UserCheck, UserX, Users } from "lucide-react";
import { Avatar, Badge, Button, Card, CardBody, CardHeader, Checkbox, ConfirmDialog, DateTime, Drawer, EmptyState, Field, Input, OwnerFill, Select, TableSkeleton, Table, TBody, Td, Th, THead, Tr, useToast } from "@/components/ui";
import { useBranch } from "@/lib/branches";
import { useStaff } from "@/lib/session";
import { formatPhone, normalizeJamaicanPhone } from "@/lib/format";
import { ROLE_LABEL, ROLES } from "@/lib/permissions";
import type { Update } from "@/lib/database.types";
import { errText, invalidateSettings, resetStaffPin, updateStaff, useStaffRows, type StaffRole, type StaffRowFull } from "../api";
import { nullIfBlank, SectionHeader } from "../SettingsForm";

const ROLE_HINT: Record<StaffRole, string> = {
  owner: "Everything, all branches, settings and staff.",
  manager: "All branches; no staff, pay or settings.",
  branch_manager: "Their own branch only.",
  sales_rep: "Quotes, visits, customers and counter sales for their branch. Never sees cost or profit.",
  installer: "Phone view of their own visits and installs only."
};
const needsBranch = (r: StaffRole | null) => r === "branch_manager" || r === "sales_rep";

interface Edit { id: string; name: string; phone: string; role: StaffRole | ""; branch_id: string; active: boolean }
const toEdit = (s: StaffRowFull, activate = false): Edit => ({ id: s.id, name: s.name ?? "", phone: s.phone ? formatPhone(s.phone) : "", role: s.role ?? "", branch_id: s.branch_id ?? "", active: activate || s.active });
const snapshot = (s: StaffRowFull): Update<"staff"> => ({ name: s.name, phone: s.phone, role: s.role, branch_id: s.branch_id, active: s.active });

export function StaffSection() {
  const q = useStaffRows();
  const qc = useQueryClient();
  const toast = useToast();
  const { branches, byId } = useBranch();
  const me = useStaff().staff;
  const [edit, setEdit] = useState<Edit | null>(null);
  const [errs, setErrs] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [pinFor, setPinFor] = useState<StaffRowFull | null>(null);
  const [pinBusy, setPinBusy] = useState(false);

  const rows = useMemo(() => q.data ?? [], [q.data]);
  const waiting = useMemo(() => rows.filter((s) => !s.active && !s.activated_at && !s.role), [rows]);
  const others = useMemo(() => rows.filter((s) => !waiting.includes(s)), [rows, waiting]);
  const who = (s: StaffRowFull) => s.name?.trim() || s.email || "Unnamed";

  async function save() {
    if (!edit) return;
    const e: Record<string, string> = {};
    const phone = edit.phone.trim() ? normalizeJamaicanPhone(edit.phone) : null;
    if (edit.phone.trim() && !phone) e.phone = "Enter a Jamaican number, e.g. 876-555-0123.";
    if (edit.active && !edit.role) e.role = "Choose a role before activating.";
    if (edit.active && needsBranch(edit.role || null) && !edit.branch_id) e.branch_id = `A ${ROLE_LABEL[edit.role as StaffRole].toLowerCase()} needs a home branch.`;
    setErrs(e);
    if (Object.keys(e).length) return;
    const before = rows.find((s) => s.id === edit.id);
    if (!before) return;
    const patch: Update<"staff"> = { name: nullIfBlank(edit.name), phone: phone ? `+1${phone}` : null, role: edit.role || null, branch_id: edit.branch_id || null, active: edit.active };
    setSaving(true);
    try {
      await updateStaff(edit.id, patch);
      await q.refetch();
      invalidateSettings(qc);
      setEdit(null);
      const activated = !before.active && patch.active;
      toast.show({
        title: activated ? `${nullIfBlank(edit.name) ?? before.email ?? "Account"} activated` : `${nullIfBlank(edit.name) ?? before.email ?? "Staff member"} updated`,
        description: activated ? "They can sign in and start now (they may need to reload)." : undefined,
        action: { label: "Undo", onClick: async () => {
          try { await updateStaff(before.id, snapshot(before)); await q.refetch(); invalidateSettings(qc); toast.show({ title: "Change undone", tone: "info" }); }
          catch (err) { toast.show({ title: "Could not undo", description: errText(err), tone: "error" }); }
        } }
      });
    } catch (err) {
      toast.show({ title: "Not saved", description: errText(err), tone: "error" });
    } finally { setSaving(false); }
  }

  async function doResetPin() {
    if (!pinFor) return;
    setPinBusy(true);
    try {
      const had = await resetStaffPin(pinFor.id);
      toast.show({ title: had ? `${who(pinFor)}'s counter PIN was reset` : `${who(pinFor)} has no counter PIN yet`, description: "They choose a new PIN the next time they open the Counter.", tone: had ? "success" : "info" });
      setPinFor(null);
    } catch (err) {
      toast.show({ title: "PIN not reset", description: errText(err), tone: "error" });
    } finally { setPinBusy(false); }
  }

  const branchName = (id: string | null) => (id ? byId(id)?.name ?? "Unknown branch" : "—");

  return (
    <>
      <SectionHeader />
      <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
        <Card as="section" aria-labelledby="wait-h">
          <CardHeader id="wait-h" title="Waiting for activation" eyebrow={`${waiting.length} new ${waiting.length === 1 ? "sign-up" : "sign-ups"}`} />
          <CardBody>
            {q.isPending ? <TableSkeleton rows={2} cols={3} /> : !waiting.length ? (
              <EmptyState compact icon={UserCheck} title="Nobody is waiting">
                When someone signs up on the dashboard's sign-in page, they appear here. Set their role and branch to let them in.
              </EmptyState>
            ) : (
              <ul className="grid divide-y divide-line">
                {waiting.map((s) => (
                  <li key={s.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                    <span className="flex min-w-0 items-center gap-3">
                      <Avatar name={who(s)} />
                      <span className="grid min-w-0">
                        <span className="truncate font-semibold text-ink">{s.name || s.email}</span>
                        <span className="text-[13px] text-muted">{s.email} · signed up <DateTime value={s.created_at} format="date" /></span>
                      </span>
                    </span>
                    <Button icon={UserCheck} onClick={() => { setErrs({}); setEdit(toEdit(s, true)); }}>Activate…</Button>
                  </li>
                ))}
              </ul>
            )}
          </CardBody>
        </Card>

        <Card as="section" aria-labelledby="team-h">
          <CardHeader id="team-h" title="Team" eyebrow="Roles, branches and counter PINs" />
          <CardBody>
            {q.isError ? <EmptyState compact title="Staff could not load" action={<Button onClick={() => q.refetch()}>Try again</Button>}>{errText(q.error)}</EmptyState>
              : q.isPending ? <TableSkeleton rows={4} cols={5} />
              : !others.length ? <EmptyState compact icon={Users} title="No active staff yet">Activate a sign-up above to add them to the team.</EmptyState>
              : (
                <Table caption="Staff" className="relative -mx-5 !w-[calc(100%+40px)] max-w-none">
                  <THead><Tr><Th>Person</Th><Th>Role</Th><Th>Home branch</Th><Th>Status</Th><Th><span className="sr-only">Actions</span></Th></Tr></THead>
                  <TBody>
                    {others.map((s) => (
                      <Tr key={s.id}>
                        <Td className="min-w-[220px]">
                          <span className="flex items-center gap-3">
                            <Avatar name={who(s)} size={32} />
                            <span className="grid min-w-0">
                              {s.name?.trim() ? <span className="font-semibold text-ink">{s.name}{s.id === me?.id ? " (you)" : ""}</span> : <OwnerFill>staff name</OwnerFill>}
                              <span className="truncate text-[13px] text-muted">{s.email}{s.phone ? ` · ${formatPhone(s.phone)}` : ""}</span>
                            </span>
                          </span>
                        </Td>
                        <Td>{s.role ? ROLE_LABEL[s.role] : <span className="text-muted">No role</span>}</Td>
                        <Td className="whitespace-nowrap">{branchName(s.branch_id)}</Td>
                        <Td>{s.active ? <Badge tone="success" dot>Active</Badge> : <Badge tone="neutral" dot>Switched off</Badge>}</Td>
                        <Td className="whitespace-nowrap text-right">
                          <span className="inline-flex gap-1">
                            <Button size="sm" variant="ghost" icon={KeyRound} onClick={() => setPinFor(s)}>Reset PIN</Button>
                            <Button size="sm" icon={Pencil} onClick={() => { setErrs({}); setEdit(toEdit(s)); }}>Edit</Button>
                          </span>
                        </Td>
                      </Tr>
                    ))}
                  </TBody>
                </Table>
              )}
          </CardBody>
        </Card>
      </div>

      <Drawer open={Boolean(edit)} onClose={() => setEdit(null)} title={edit ? (rows.find((s) => s.id === edit.id)?.active ? "Edit staff member" : "Activate account") : ""}
        footer={<><Button variant="ghost" onClick={() => setEdit(null)}>Cancel</Button><Button variant="secondary" icon={UserCheck} loading={saving} onClick={save}>{edit && !rows.find((s) => s.id === edit.id)?.active && edit.active ? "Activate" : "Save"}</Button></>}>
        {edit ? (
          <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
            <p className="text-[14px] text-muted">{rows.find((s) => s.id === edit.id)?.email}</p>
            <Field label="Name" optional hint="As it should appear on quotes, receipts and the visit calendar.">
              <Input value={edit.name} placeholder="[Owner to fill in: staff name]" onChange={(e) => setEdit({ ...edit, name: e.target.value })} />
            </Field>
            <Field label="Phone" optional error={errs.phone}><Input inputMode="tel" value={edit.phone} onChange={(e) => setEdit({ ...edit, phone: e.target.value })} /></Field>
            <Field label="Role" required={edit.active} error={errs.role} hint={edit.role ? ROLE_HINT[edit.role] : undefined}>
              <Select value={edit.role} onChange={(e) => setEdit({ ...edit, role: e.target.value as StaffRole | "" })}>
                <option value="">Choose a role</option>
                {ROLES.map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
              </Select>
            </Field>
            <Field label="Home branch" required={edit.active && needsBranch(edit.role || null)} optional={!needsBranch(edit.role || null)} error={errs.branch_id}
              hint={edit.role === "owner" || edit.role === "manager" ? "Owners and managers see every branch; this is just where they usually work." : undefined}>
              <Select value={edit.branch_id} onChange={(e) => setEdit({ ...edit, branch_id: e.target.value })}>
                <option value="">No home branch</option>
                {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
              </Select>
            </Field>
            <Checkbox label="Active (can sign in and work)" hint="Switching this off locks them out straight away; their history stays."
              checked={edit.active} onChange={(e) => setEdit({ ...edit, active: e.target.checked })} />
            {!edit.active && rows.find((s) => s.id === edit.id)?.active ? <p className="flex items-center gap-2 text-[13.5px] text-warning dark:text-[#F0B44C]"><UserX className="size-4" aria-hidden />They will be signed out of the dashboard.</p> : null}
          </div>
        ) : null}
      </Drawer>

      <ConfirmDialog open={Boolean(pinFor)} onCancel={() => setPinFor(null)} onConfirm={doResetPin} busy={pinBusy}
        title={pinFor ? `Delete ${who(pinFor)}'s counter PIN?` : ""}
        description="Their current PIN stops working straight away. They choose a new one the next time they open the Counter. This is recorded in the audit log."
        confirmLabel="Delete PIN" />
    </>
  );
}
