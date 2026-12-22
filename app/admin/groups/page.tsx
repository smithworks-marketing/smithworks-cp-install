import Link from "next/link";
import { HeadingHelp } from "@/components/HeadingHelp";
import { TableIcon } from "@/components/TableIcon";
import { listGroups } from "@/lib/data/operations";
import { roleLabel } from "@/lib/data/permissions";
import { requireStaff } from "@/lib/session";
import { groupAction } from "../actions";

export default async function GroupsPage() {
  const { caps } = await requireStaff();
  const canManage = caps.has("presets.assign") || caps.has("operators.manage");
  const groups = (await listGroups()).filter((group) => !group.system_group);
  return (
    <main>
      <HeadingHelp title="Teams" text="A team is for page and menu access. Its role is separate. The pencil opens that team, and that is where the role is set. User Accounts shows each person's role." />
      {canManage ? (
        <form action={groupAction} className="panel">
          <label htmlFor="name">Team name</label>
          <input id="name" name="name" required />
          <p className="actions"><button type="submit">Create team</button></p>
        </form>
      ) : null}
      <div className="table-scroll"><table className="data-table">
        <thead>
          <tr>
            <th>Name</th>
            <th>Role</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {groups.length ? groups.map((group) => (
            <tr key={group.id}>
              <td>{group.name}</td>
              <td>{roleLabel(group.role_key || "") || "—"}</td>
              <td>
                <div className="row-actions">
                  {canManage ? <TableIcon kind="edit" label={`Edit ${group.name}`} href={`/admin/groups/${group.id}`} /> : null}
                </div>
              </td>
            </tr>
          )) : (
            <tr><td colSpan={3}>No teams yet.</td></tr>
          )}
        </tbody>
      </table></div>
      <p><Link href="/admin/people/list">User Accounts</Link></p>
    </main>
  );
}
