import Link from "next/link";
import { notFound } from "next/navigation";
import { HubspotConnection } from "../../connection";
import { HeadingHelp } from "@/components/HeadingHelp";
import { findCompany } from "@/lib/data/operations";
import { enabledExtensionIds } from "@/lib/extension-state";
import { requireHubspotEditor } from "@/lib/hubspot-access";

export default async function HubspotOrganizationPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string; saved?: string; synced?: string }> }) {
  const { id } = await params;
  const query = await searchParams;
  const person = await requireHubspotEditor(id);
  const organization = await findCompany(id);
  if (!organization || organization.status !== "active") notFound();
  const enabled = await enabledExtensionIds();
  return (
    <main>
      <p><Link href="/admin/hubspot/organizations">HubSpot</Link></p>
      <HeadingHelp title={organization.name} text="This organization syncs with its own HubSpot portal. Sync in HubSpot on a contact still leaves that contact out. Free HubSpot is the target. This sync does not create properties, lists, or companies, and it does not change marketing contact status." />
      {query.error ? <p className="error">{query.error}</p> : null}
      {query.saved ? <p>Saved.</p> : null}
      {query.synced ? <p>Sync finished.</p> : null}
      {!enabled.has("hubspot") ? <p>Turn HubSpot on under Extensions before this portal can connect.</p> : <HubspotConnection companyId={id} personId={person.id} />}
    </main>
  );
}
