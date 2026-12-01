import { useParams } from "react-router-dom";
import { Settings } from "lucide-react";
import { ButtonLink, OwnerFill } from "@/components/ui";
import { ScreenPlaceholder } from "@/components/shell/ScreenPlaceholder";
import { SETTINGS_SECTIONS } from "./sections";

// PLACEHOLDER (foundation). TODO(Settings): one editor per section id (see sections.ts).
export default function SettingsSectionPage() {
  const { section } = useParams();
  const s = SETTINGS_SECTIONS.find((x) => x.id === section);
  return (
    <ScreenPlaceholder title={s?.label ?? "Settings"} eyebrow="Settings" description={s?.description}
      icon={s?.icon ?? Settings} emptyTitle="This settings page is being built"
      emptyAction={<ButtonLink to="/settings" variant="secondary">Back to Settings</ButtonLink>}>
      <>
        You'll be able to edit this here and the website will show it after a reload.
        {s?.ownerFill?.length ? <span className="mt-3 flex flex-wrap justify-center gap-1.5">{s.ownerFill.map((f) => <OwnerFill key={f}>{f}</OwnerFill>)}</span> : null}
      </>
    </ScreenPlaceholder>
  );
}
