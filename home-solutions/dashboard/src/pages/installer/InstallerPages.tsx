import { useParams } from "react-router-dom";
import { ClipboardList, LogOut, Moon, Route as RouteIcon, Ruler, Sun, Wrench } from "lucide-react";
import { Button, ButtonLink, Card, EmptyState } from "@/components/ui";
import { displayName, signOut, useSession, useStaff } from "@/lib/session";
import { ROLE_LABEL } from "@/lib/permissions";
import { useTheme } from "@/lib/theme";
import { formatDay } from "@/lib/format";

// PLACEHOLDERS (foundation) for the installer's phone-first view (DASHBOARD-BRIEF §3/§4):
// only their own visits and installs. TODO(installer): today's route, measure each opening
// (width × height inches, live drawing, product, finish, photos) → straight into the quote,
// install sign-off with customer signature, mark done.

function Head({ title, eyebrow }: { title: string; eyebrow?: string }) {
  return (
    <div className="mb-4">
      {eyebrow ? <p className="eyebrow mb-1">{eyebrow}</p> : null}
      <h1 className="text-[24px] font-extrabold">{title}</h1>
    </div>
  );
}

export function InstallerTodayPage() {
  return (
    <>
      <Head eyebrow={formatDay(new Date())} title="Today's route" />
      <Card><EmptyState icon={RouteIcon} title="No visits or installs assigned to you today">
        When the office assigns you a site visit or an install, it shows here in route order with the address, a Directions button and a Call button.
      </EmptyState></Card>
    </>
  );
}
export function InstallerVisitsPage() {
  return (<><Head title="My site visits" /><Card><EmptyState icon={ClipboardList} title="No site visits assigned">Your upcoming measuring visits will be listed here, Monday to Saturday.</EmptyState></Card></>);
}
export function InstallerVisitPage() {
  const { visitId } = useParams();
  return (<><Head eyebrow="Site visit" title="Measure openings" /><Card><EmptyState icon={Ruler} title="Measuring is being built"
    action={<ButtonLink to="/installer/visits" variant="secondary">Back to my visits</ButtonLink>}>
    For visit {visitId}: you'll enter width × height in inches for each opening, pick product and finish, take photos, and send it straight into the quote.</EmptyState></Card></>);
}
export function InstallerJobsPage() {
  return (<><Head title="My installs" /><Card><EmptyState icon={Wrench} title="No installs assigned">Installs scheduled for you appear here with the job's items, photos and address.</EmptyState></Card></>);
}
export function InstallerJobPage() {
  const { jobId } = useParams();
  return (<><Head eyebrow="Install" title="Install sign-off" /><Card><EmptyState icon={Wrench} title="Install sign-off is being built"
    action={<ButtonLink to="/installer/jobs" variant="secondary">Back to my installs</ButtonLink>}>
    For job {jobId}: tick off tasks, add photos, mark it done and capture the customer's signature.</EmptyState></Card></>);
}
export function InstallerMePage() {
  const { user } = useSession();
  const { staff, role } = useStaff();
  const [theme, , toggle] = useTheme();
  return (
    <>
      <Head title="My account" />
      <Card className="p-5">
        <p className="font-head text-[18px] font-bold text-ink">{displayName(staff, user)}</p>
        <p className="text-muted">{user?.email}</p>
        <p className="mt-1 text-muted">{role ? ROLE_LABEL[role] : ""}</p>
        <div className="mt-5 grid gap-2">
          <Button variant="secondary" icon={theme === "dark" ? Sun : Moon} onClick={toggle}>{theme === "dark" ? "Light mode" : "Dark mode"}</Button>
          <Button variant="ghost" icon={LogOut} onClick={() => void signOut()}>Sign out</Button>
        </div>
      </Card>
    </>
  );
}
