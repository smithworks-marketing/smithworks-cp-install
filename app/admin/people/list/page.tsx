import { closeAccessRequestAction, deactivateAction, deleteInviteAction, deletePersonAction, inviteAction, resendInviteAction, restorePersonAction } from "../../actions";
import { ConfirmSubmit } from "@/components/ConfirmSubmit";
import { ResetPassword } from "@/components/ResetPassword";
import { CopyInviteLink } from "@/components/CopyInviteLink";
import { Help } from "@/components/Help";
import { StickyColumns } from "@/components/StickyColumns";
import { TableClip } from "@/components/TableClip";
import { TableIcon } from "@/components/TableIcon";
import { getSetting, highestRoleRank, listGroups, listPersonDirectory, manageableCompanies } from "@/lib/data/operations";
import { defaultInvitationRole, invitationRoleChoices, roleLabel } from "@/lib/data/permissions";
import { listOpenAccessRequests } from "@/lib/login-access";
import { filterPersonDirectory, peopleListHref, type DirectoryFilters, type DirectoryPerson } from "@/lib/people-directory";
import { requireStaff } from "@/lib/session";

const PAGE_SIZE = 50;
const STATUS_LABEL = { active: "Active", deactivated: "Deactivated", invited: "Invited" };
const INVITE_LABEL = { none: "None", pending: "Pending", accepted: "Accepted", expired: "Expired" };

function joinedOn(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("en-US", { timeZone: "America/Boise", month: "short", day: "numeric", year: "numeric" }).format(date);
}

function DeleteInvite({ id, email, returnTo }: { id: string; email: string; returnTo: string }) {
  return (
    <ConfirmSubmit
      action={deleteInviteAction}
      id={id}
      label="Delete"
      question={`Delete the invitation for ${email}? The link stops working.`}
      danger
      buttonClassName="secondary"
      fields={{ returnTo }}
    />
  );
}

function InviteActions({ id, email, returnTo }: { id: string; email: string; returnTo: string }) {
  return (
    <>
      <CopyInviteLink id={id} />
      <form action={resendInviteAction}>
        <input type="hidden" name="id" value={id} />
        <input type="hidden" name="returnTo" value={returnTo} />
        <button className="secondary" type="submit">Resend</button>
      </form>
      <DeleteInvite id={id} email={email} returnTo={returnTo} />
    </>
  );
}

function RowActions({ person, returnTo }: { person: DirectoryPerson; returnTo: string }) {
  if (person.kind !== "person") return null;
  if (person.accountStatus !== "active") {
    return (
      <>
        <form action={restorePersonAction}>
          <input type="hidden" name="id" value={person.id} />
          <input type="hidden" name="returnTo" value={returnTo} />
          <button className="secondary" type="submit">Restore</button>
        </form>
        <ConfirmSubmit
          action={deletePersonAction}
          id={person.id}
          label="Delete"
          question={`Delete ${person.name || person.email}? This removes the account.`}
          danger
          buttonClassName="secondary"
          fields={{ returnTo }}
        />
      </>
    );
  }
  return (
    <>
      <form action={deactivateAction}>
        <input type="hidden" name="id" value={person.id} />
        <input type="hidden" name="returnTo" value={returnTo} />
        <button className="secondary" type="submit">Deactivate</button>
      </form>
      <ResetPassword id={person.id} />
    </>
  );
}

export default async function PeopleListPage({ searchParams }: { searchParams: Promise<{ error?: string; sent?: string; q?: string; status?: string; organization?: string; company?: string; group?: string; invite?: string; page?: string }> }) {
  const query = await searchParams;
  const { person, caps, companyId: selected } = await requireStaff();
  const seeAll = caps.has("operators.manage") || caps.has("install.settings");
  const companies = await manageableCompanies(person.id);
  const filters: DirectoryFilters = {
    q: query.q || "",
    status: query.status || "any",
    organization: query.organization || query.company || "any",
    group: query.group || "any",
    invite: query.invite || "any",
  };
  const [directory, groups, requests] = await Promise.all([
    listPersonDirectory(seeAll ? null : companies.map((company) => company.id)),
    listGroups(),
    seeAll ? listOpenAccessRequests() : Promise.resolve([]),
  ]);
  const filtered = filterPersonDirectory(directory, filters);
  const page = Math.min(Math.max(1, Number(query.page) || 1), Math.max(1, Math.ceil(filtered.length / PAGE_SIZE)));
  const start = (page - 1) * PAGE_SIZE;
  const visible = filtered.slice(start, start + PAGE_SIZE);
  const returnTo = peopleListHref(filters, page);
  const help = (await getSetting(`help:${person.id}`)) !== "off";
  const inviteCompany = companies.some((company) => company.id === filters.organization) ? filters.organization : selected || companies[0]?.id || "";
  const inviteRank = await highestRoleRank(person.id);
  const inviteRoles = invitationRoleChoices(inviteRank);
  const inviteRole = defaultInvitationRole(inviteRank);
  const groupChoices = groups.filter((group) => !group.system_group);
  const end = Math.min(filtered.length, start + visible.length);
  return (
    <main>
      <h1 className="title-row">User Accounts <Help on={help} text="A pending or expired invitation with no account yet is included. Copy link copies the address. Resend sends the invitation email. Delete asks before it removes a pending or expired invitation. A deactivated account can be deleted, and Delete asks first. An active account has to be deactivated first." /></h1>
      {query.error ? <p className="error">{query.error}</p> : null}
      {query.sent ? <p>The invitation was sent.</p> : null}
      {requests.length ? (
        <section className="panel">
          <h2>Waiting requests</h2>
          <p>These came from the sign-in page. Close removes one from this list. An account request does not create the person. A username or password request does not create the reset link.</p>
          {requests.map((request) => (
            <div className="row-actions" key={request.id}>
              <span>{request.kind === "account" ? `Account request from ${request.name} (${request.email})` : `Username or password request for ${request.email}`}{request.note ? ` — ${request.note}` : ""}</span>
              <form action={closeAccessRequestAction}>
                <input type="hidden" name="id" value={request.id} />
                <input type="hidden" name="returnTo" value={returnTo} />
                <button className="secondary" type="submit">Close</button>
              </form>
            </div>
          ))}
        </section>
      ) : null}
      <form method="get" className="panel people-filters">
        <div>
          <label htmlFor="people-q">Name or email</label>
          <input id="people-q" name="q" defaultValue={filters.q} />
        </div>
        <div>
          <label htmlFor="people-status">Status</label>
          <select id="people-status" name="status" defaultValue={filters.status}>
            <option value="any">Any</option>
            <option value="active">Active</option>
            <option value="deactivated">Deactivated</option>
            <option value="invited">Invited</option>
          </select>
        </div>
        <div>
          <label htmlFor="people-organization">Organization</label>
          <select id="people-organization" name="organization" defaultValue={filters.organization}>
            <option value="any">Any</option>
            {seeAll ? <option value="none">No organization</option> : null}
            {companies.map((company) => <option key={company.id} value={company.id}>{company.name}{company.status === "active" ? "" : " (archived)"}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="people-group">Team</label>
          <select id="people-group" name="group" defaultValue={filters.group}>
            <option value="any">Any</option>
            {groupChoices.map((group) => <option key={group.id} value={group.id}>{group.name}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="people-invite">Invite status</label>
          <select id="people-invite" name="invite" defaultValue={filters.invite}>
            <option value="any">Any</option>
            <option value="none">None</option>
            <option value="pending">Pending</option>
            <option value="accepted">Accepted</option>
            <option value="expired">Expired</option>
          </select>
        </div>
        <p className="actions"><button type="submit">Filter</button> <a href="/admin/people/list">Reset</a></p>
      </form>
      <p className="people-count">{filtered.length ? `Showing ${start + 1}–${end} of ${filtered.length}` : "No people match."}</p>
      {visible.length ? (
        <StickyColumns><table className="data-table">
          <thead>
            <tr>
              <th>Name</th>
              <th>Email</th>
              <th>Status</th>
              <th>Organizations</th>
              <th>Role</th>
              <th>Teams</th>
              <th>Invite status</th>
              <th>Member since</th>
              <th>Operations</th>
            </tr>
          </thead>
          <tbody>
            {visible.map((member) => (
              <tr key={`${member.kind}-${member.id}`}>
                <td><TableClip text={member.name || "—"} cap /></td>
                <td><TableClip text={member.email} cap /></td>
                <td>{STATUS_LABEL[member.accountStatus]}</td>
                <td><TableClip text={member.organizationNames.join(", ") || "—"} cap /></td>
                <td>{member.roleName || "—"}</td>
                <td><TableClip text={member.groupNames.join(", ") || "—"} cap /></td>
                <td>{INVITE_LABEL[member.inviteStatus]}</td>
                <td>{joinedOn(member.createdAt)}</td>
                <td>
                  <div className="row-actions">
                    {member.kind === "person" ? <TableIcon kind="edit" label={`Edit ${member.name || member.email}`} href={`/admin/people/${member.id}`} /> : null}
                    {member.kind === "invite" && member.inviteStatus === "pending" ? <InviteActions id={member.id} email={member.email} returnTo={returnTo} /> : null}
                    {member.kind === "invite" && member.inviteStatus === "expired" ? <DeleteInvite id={member.id} email={member.email} returnTo={returnTo} /> : null}
                    <RowActions person={member} returnTo={returnTo} />
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table></StickyColumns>
      ) : null}
      {filtered.length > PAGE_SIZE ? (
        <p className="pager">
          {page > 1 ? <a href={peopleListHref(filters, page - 1)}>Previous</a> : <span>Previous</span>}
          {end < filtered.length ? <a href={peopleListHref(filters, page + 1)}>Next</a> : <span>Next</span>}
        </p>
      ) : null}
      <form action={inviteAction} className="panel">
        <input type="hidden" name="returnTo" value={returnTo} />
        <label htmlFor="invite-company">Organization</label>
        <select id="invite-company" name="companyId" defaultValue={inviteCompany}>
          {companies.filter((company) => company.status === "active").map((company) => <option key={company.id} value={company.id}>{company.name}</option>)}
        </select>
        <label htmlFor="invite-role">Role</label>
        <select id="invite-role" name="role" defaultValue={inviteRole}>
          {inviteRoles.map((key) => <option key={key} value={key}>{roleLabel(key)}</option>)}
        </select>
        <label htmlFor="email">Invite email</label>
        <input id="email" name="email" type="email" required />
        <p>This person joins the organization and receives this role when the invitation is used. Authenticated User is the lowest role. Staff is the highest, and it is selected. The invitation appears in the table as Pending until it is used or expires. Copy link, Resend, and Delete are on a pending row. Delete is also on an expired row. Delete asks before it removes the invitation. A person who creates their own account stays Unverified until the email is confirmed.</p>
        <p className="actions"><button type="submit">Create invitation</button></p>
      </form>
    </main>
  );
}
