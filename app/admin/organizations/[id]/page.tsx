import Link from "next/link";
import { notFound } from "next/navigation";
import { saveOrganizationAction } from "../../actions";
import { DirtyForm, DirtySubmit } from "@/components/DirtyForm";
import { HeadingHelp } from "@/components/HeadingHelp";
import { findCompany } from "@/lib/data/operations";
import { organizationSending } from "@/lib/data/ops/sending";
import { requireStaff } from "@/lib/session";

export default async function OrganizationEditPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string; saved?: string }> }) {
  const { id } = await params;
  const query = await searchParams;
  const { caps } = await requireStaff();
  if (!caps.has("operators.manage")) throw new Error("You cannot edit an organization.");
  const organization = await findCompany(id);
  if (!organization) notFound();
  const sending = await organizationSending(id);
  return (
    <main>
      <HeadingHelp title={organization.name} text="Paid starts off. When it is on, a Company Administrator of this organization can set up the sending domain. The domain itself is on Email sending." />
      {query.error ? <p className="error">{query.error}</p> : null}
      {query.saved ? <p>Saved.</p> : null}
      <DirtyForm action={saveOrganizationAction} className="panel">
        <input type="hidden" name="id" value={organization.id} />
        <label htmlFor="org-name">Name</label>
        <input id="org-name" name="name" defaultValue={organization.name} required />
        <label htmlFor="org-timezone">Timezone</label>
        <input id="org-timezone" name="timezone" defaultValue={organization.timezone || "America/Boise"} />
        <label className="editor-check" htmlFor="org-paid">
          <input id="org-paid" type="checkbox" name="paid" value="1" defaultChecked={sending.paid} />
          Paid
        </label>
        <p className="muted">Paid starts off. Staff can set the sending domain up either way. A Company Administrator can set it up once Paid is on.</p>
        <DirtySubmit />
      </DirtyForm>
      <p><Link href={`/admin/organizations/sending?id=${organization.id}`}>Email sending</Link></p>
      <p><Link href={`/admin/hubspot/organizations/${organization.id}`}>HubSpot</Link></p>
    </main>
  );
}
