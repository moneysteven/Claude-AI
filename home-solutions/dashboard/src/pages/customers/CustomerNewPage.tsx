// Registers the global-search data function (also wired app-wide in App.tsx; see features/customers/search.ts).
import "@/features/customers/search";
import { useState, type FormEvent } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { motion } from "motion/react";
import { UserPlus } from "lucide-react";
import { Button, ButtonLink, Card, CardBody, CardHeader, Field, Input, PageHeader, Select, useToast } from "@/components/ui";
import { ALL_BRANCHES, isBranchId, useBranch } from "@/lib/branches";
import { useStaff } from "@/lib/session";
import { can } from "@/lib/permissions";
import { riseIn, useReducedMotion } from "@/lib/motion";
import { CustomerFields, emptyCustomer } from "@/features/customers/CustomerForm";
import { createCustomer, customerKeys, deleteCustomer, errText, saveProperty, validateCustomer, type FormErrors } from "@/features/customers/api";
import { PARISHES } from "@/features/customers/phone";

/** New customer (DASHBOARD-BRIEF §2/§4): unique phone (normalised like the website RPCs), parish, branch, notes, first property. */
export default function CustomerNewPage() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const toast = useToast();
  const reduced = useReducedMotion();
  const [params] = useSearchParams();
  const { role, staff } = useStaff();
  const { scope, locked } = useBranch();
  const pickBranch = can(role, "branch.viewAll");
  const startBranch = locked ? staff?.branch_id ?? null : scope !== ALL_BRANCHES && isBranchId(scope) ? scope : null;

  const [v, setV] = useState(() => ({ ...emptyCustomer(startBranch), name: params.get("name") ?? "", phone: params.get("phone") ?? "" }));
  const [address, setAddress] = useState("");
  const [addrParish, setAddrParish] = useState("");
  const [errors, setErrors] = useState<FormErrors>({});
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const branchId = locked ? staff?.branch_id ?? null : v.branch_id;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const input = { ...v, branch_id: branchId };
    const errs = validateCustomer(input, true);
    if (locked && !branchId) errs.branch_id = "Your account has no home branch yet. Ask the owner to set it.";
    setErrors(errs);
    setFormError(null);
    if (Object.keys(errs).length) {
      // focus after React has rendered the error state (aria-invalid is not on the inputs yet here)
      requestAnimationFrame(() => document.querySelector<HTMLElement>("form#new-customer [aria-invalid=true]")?.focus());
      return;
    }
    setBusy(true);
    try {
      const c = await createCustomer(input);
      let propertyError: string | null = null;
      if (address.trim()) {
        try { await saveProperty(c.id, { address, parish: addrParish || v.parish, notes: "" }); } catch (err) { propertyError = errText(err); }
      }
      await qc.invalidateQueries({ queryKey: customerKeys.all });
      const owner = role === "owner";
      toast.show({
        title: `${c.name} added`,
        description: propertyError ? `The address was not saved: ${propertyError}` : undefined,
        tone: propertyError ? "warning" : "success",
        // Undo = delete, which only the owner may do (RLS customers_delete).
        action: owner ? { label: "Undo", onClick: () => { void deleteCustomer(c.id).then(() => { void qc.invalidateQueries({ queryKey: customerKeys.all }); navigate("/customers"); }).catch((err) => toast.show({ title: "Could not undo", description: errText(err), tone: "error" })); } } : undefined
      });
      navigate(`/customers/${c.id}`, { replace: true });
    } catch (err) {
      setFormError(errText(err));
      setBusy(false);
    }
  };

  return (
    <form id="new-customer" onSubmit={submit} noValidate>
      <PageHeader eyebrow="Customers" title="New customer"
        description="For people who call, message or walk in. Website quotes and visit bookings add customers by themselves (matched by phone)."
        actions={<ButtonLink to="/customers" variant="secondary">Cancel</ButtonLink>}
        primary={<Button type="submit" variant="primary" icon={UserPlus} loading={busy}>Save customer</Button>} />
      <motion.div variants={riseIn(reduced)} initial="hidden" animate="show" custom={0} className="max-w-[880px]">
        <Card as="section" aria-labelledby="nc-details">
          <CardHeader id="nc-details" title="Customer details" eyebrow="One customer per phone number" />
          <CardBody>
            {formError ? <p role="alert" className="mb-4 rounded-[10px] border border-error/40 bg-error-bg px-3.5 py-2.5 text-[14.5px] font-medium text-error dark:text-[#F2877E]">{formError}</p> : null}
            <CustomerFields value={{ ...v, branch_id: branchId }} onChange={setV} errors={errors} branchMode={pickBranch ? "pick" : "fixed"} />
          </CardBody>
        </Card>
        <motion.div variants={riseIn(reduced)} initial="hidden" animate="show" custom={1}>
          <Card as="section" aria-labelledby="nc-site" className="mt-4">
            <CardHeader id="nc-site" title="Property or site" eyebrow="Optional" />
            <CardBody className="grid gap-5 md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
              <Field label="Address" optional hint="Where the windows or doors are going. You can add more properties on the profile.">
                <Input value={address} onChange={(e) => setAddress(e.target.value)} maxLength={300} autoComplete="off" />
              </Field>
              <Field label="Parish" optional>
                <Select value={addrParish} onChange={(e) => setAddrParish(e.target.value)}>
                  <option value="">Same as the customer</option>
                  {PARISHES.map((p) => <option key={p} value={p}>{p}</option>)}
                </Select>
              </Field>
            </CardBody>
          </Card>
        </motion.div>
      </motion.div>
    </form>
  );
}
