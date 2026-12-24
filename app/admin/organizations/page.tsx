import { HeadingHelp } from "@/components/HeadingHelp";
import { HideArchivedOrganizations } from "@/components/HideArchivedOrganizations";
import { TableIcon } from "@/components/TableIcon";
import { getSetting, listCompanies } from "@/lib/data/operations";
import { query } from "@/lib/data/db";
import { archivedOrganizationsHidden } from "@/lib/organization-list";
import { requireStaff } from "@/lib/session";
import { companyStatusAction, createCompanyAction } from "../actions";

export default async function OrganizationsPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  const { person } = await requireStaff();
  const organizations = await listCompanies();
  const paidRows = await query<Array<{ company_id: string; paid: number }>>("SELECT company_id, paid FROM organization_sending");
  const paid = new Map(paidRows.map((row) => [row.company_id, Number(row.paid) === 1]));
  const hideArchived = archivedOrganizationsHidden(await getSetting(`companies_hide_archived:${person.id}`));
  const shown = hideArchived ? organizations.filter((organization) => organization.status !== "archived") : organizations;
  return (
    <main>
      <HeadingHelp title="Organizations" text="The pencil edits the name, the timezone, and Paid. Paid starts off." />
      {error ? <p className="error">{error}</p> : null}
      <form action={createCompanyAction} className="panel">
        <label htmlFor="name">Name</label>
        <input id="name" name="name" required />
        <label htmlFor="timezone">Timezone</label>
        <input id="timezone" name="timezone" defaultValue="America/Boise" />
        <label className="editor-check" htmlFor="create-paid">
          <input id="create-paid" type="checkbox" name="paid" value="1" />
          Paid
        </label>
        <p className="actions"><button type="submit">Create organization</button></p>
      </form>
      <HideArchivedOrganizations hide={hideArchived} />
      <div className="table-scroll"><table className="data-table">
        <thead><tr><th>Name</th><th>Status</th><th>Paid</th><th></th></tr></thead>
        <tbody>
          {shown.map((organization) => (
            <tr key={organization.id}>
              <td>{organization.name}</td>
              <td>{organization.status}</td>
              <td>{paid.get(organization.id) ? "Yes" : "No"}</td>
              <td><div className="row-actions">
                <TableIcon kind="edit" label={`Edit ${organization.name}`} href={`/admin/organizations/${organization.id}`} />
                <form action={companyStatusAction}>
                  <input type="hidden" name="id" value={organization.id} />
                  <button className="secondary" name="action" value={organization.status === "archived" ? "restore" : "archive"} type="submit">
                    {organization.status === "archived" ? "Restore" : "Archive"}
                  </button>
                </form>
              </div></td>
            </tr>
          ))}
        </tbody>
      </table></div>
    </main>
  );
}
