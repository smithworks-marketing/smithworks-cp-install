import Link from "next/link";
import { HeadingHelp } from "@/components/HeadingHelp";
import { hubspotView } from "@/lib/data/hubspot";
import { enabledExtensionIds } from "@/lib/extension-state";
import { hubspotOrganizations } from "@/lib/hubspot-access";
import { requireStaff } from "@/lib/session";

export default async function HubspotOrganizationsPage() {
  const { person, caps } = await requireStaff();
  const enabled = await enabledExtensionIds();
  const all = caps.has("operators.manage") || caps.has("install.settings");
  const organizations = await hubspotOrganizations(person.id, all);
  const rows = await Promise.all(organizations.map(async (organization) => ({
    ...organization,
    connection: await hubspotView(organization.id),
  })));
  return (
    <main>
      <HeadingHelp title="HubSpot" text="Each organization connects its own HubSpot portal. The first person to connect is the owner. A Company Administrator or staff can name a new owner, and that person connects again." />
      {!enabled.has("hubspot") ? <p>Turn HubSpot on under Extensions before a portal can connect.</p> : null}
      {rows.length ? (
        <div className="table-scroll"><table className="data-table">
          <thead><tr><th>Organization</th><th>Connection</th><th>Portal</th><th></th></tr></thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id}>
                <td>{row.name}</td>
                <td>{row.connection.connected ? "Connected" : "Not connected"}</td>
                <td>{row.connection.portalId || "—"}</td>
                <td><Link href={`/admin/hubspot/organizations/${row.id}`}>Open</Link></td>
              </tr>
            ))}
          </tbody>
        </table></div>
      ) : <p>No organization is ready for HubSpot.</p>}
    </main>
  );
}
