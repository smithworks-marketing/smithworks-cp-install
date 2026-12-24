import Link from "next/link";
import { saveHubspotAppAction } from "./actions";
import { HubspotConnection } from "./connection";
import { DirtyForm, DirtySubmit } from "@/components/DirtyForm";
import { HeadingHelp } from "@/components/HeadingHelp";
import { hubspotApp } from "@/lib/data/hubspot";
import { enabledExtensionIds } from "@/lib/extension-state";
import { hubspotRedirectUri } from "@/lib/hubspot";
import { requireStaff } from "@/lib/session";

export default async function HubspotPage({ searchParams }: { searchParams: Promise<{ error?: string; saved?: string; synced?: string }> }) {
  const query = await searchParams;
  const { person, caps } = await requireStaff();
  if (!caps.has("install.settings")) throw new Error("You cannot open the site HubSpot connection.");
  const enabled = await enabledExtensionIds();
  const app = await hubspotApp();
  return (
    <main>
      <HeadingHelp title="HubSpot" text="This is the site bucket. A customer organization connects on its own HubSpot screen. Free HubSpot is the target. The sync uses built-in contact properties and does not create properties, lists, or companies." />
      {query.error ? <p className="error">{query.error}</p> : null}
      {query.saved ? <p>Saved.</p> : null}
      {query.synced ? <p>Sync finished.</p> : null}
      {!enabled.has("hubspot") ? <p>Turn HubSpot on under Extensions before a portal can connect.</p> : null}
      <DirtyForm action={saveHubspotAppAction} className="panel">
        <h2>App credentials</h2>
        <p className="muted">Create the app in the Smithworks HubSpot portal, on Development. Put this redirect address on that app.</p>
        <p>{hubspotRedirectUri()}</p>
        <label htmlFor="hubspot-client">Client ID</label>
        <input id="hubspot-client" name="clientId" defaultValue={app.clientId} autoComplete="off" />
        <label htmlFor="hubspot-secret">Client secret</label>
        <input id="hubspot-secret" name="clientSecret" type="password" autoComplete="off" placeholder={app.ready ? "A secret is saved" : ""} />
        <DirtySubmit />
      </DirtyForm>
      {enabled.has("hubspot") ? <HubspotConnection companyId="" personId={person.id} /> : null}
      <p><Link href="/admin/hubspot/organizations">Organization connections</Link></p>
    </main>
  );
}
