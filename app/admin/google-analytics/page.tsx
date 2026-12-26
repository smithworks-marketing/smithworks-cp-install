import { saveGoogleAnalyticsAction } from "./actions";
import { DirtyForm, DirtySubmit } from "@/components/DirtyForm";
import { GoogleTagChoice } from "@/components/GoogleTagChoice";
import { HeadingHelp } from "@/components/HeadingHelp";
import { getSetting } from "@/lib/data/operations";
import { roleLabel } from "@/lib/data/permissions";
import { GOOGLE_ROLE_KEYS, googleSkipRoles } from "@/lib/google-analytics";
import { requireStaff } from "@/lib/session";
import { notFound } from "next/navigation";

export default async function GoogleAnalyticsPage({ searchParams }: { searchParams: Promise<{ saved?: string; error?: string }> }) {
  const { caps } = await requireStaff();
  if (!caps.has("install.settings")) notFound();
  const query = await searchParams;
  const [kind, measurementId, containerId, skipRaw] = await Promise.all([
    getSetting("google_tag_kind"),
    getSetting("google_measurement_id"),
    getSetting("google_container_id"),
    getSetting("google_analytics_skip_roles"),
  ]);
  let skipped: string[] = [];
  try {
    skipped = googleSkipRoles(skipRaw ? JSON.parse(skipRaw) : []);
  } catch {
    skipped = [];
  }
  const skippedSet = new Set(skipped);
  return (
    <main>
      <HeadingHelp title="Google Analytics" text="Choose a measurement ID or a Tag Manager container. Only the one you choose is added, and saving clears the other. A checked role does not get that tag while someone in that role is signed in. Anonymous User is a visitor who is not signed in. The tag runs on content pages after Analytics is accepted. It is not added to Site scripts. This screen does not show Google's numbers." />
      {query.saved ? <p>Saved.</p> : null}
      {query.error === "container" ? <p className="error">Enter a container ID that starts with GTM-.</p> : null}
      {query.error === "measurement" ? <p className="error">Enter a measurement ID that starts with G-.</p> : null}
      <DirtyForm action={saveGoogleAnalyticsAction} className="panel">
        <GoogleTagChoice kind={kind || ""} measurementId={measurementId || ""} containerId={containerId || ""} />
        <fieldset className="admin-choices">
          <legend>Don't track</legend>
          {GOOGLE_ROLE_KEYS.map((role) => (
            <label key={role} className="editor-check">
              <input type="checkbox" name="skipRole" value={role} defaultChecked={skippedSet.has(role)} />
              {roleLabel(role)}
            </label>
          ))}
        </fieldset>
        <DirtySubmit />
      </DirtyForm>
    </main>
  );
}
