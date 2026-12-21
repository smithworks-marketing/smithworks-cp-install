import Link from "next/link";
import { notFound } from "next/navigation";
import { HeadingHelp } from "@/components/HeadingHelp";
import { getGroup, highestRoleRank } from "@/lib/data/operations";
import { assignableRoles, roleLabel } from "@/lib/data/permissions";
import { requireStaff } from "@/lib/session";
import { saveGroupRoleAction } from "../../actions";

export default async function GroupEditPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string }> }) {
  const { id } = await params;
  const { error } = await searchParams;
  const { person, caps } = await requireStaff();
  const group = await getGroup(id);
  if (!group || group.system_group) notFound();
  const canManage = caps.has("presets.assign") || caps.has("operators.manage");
  const choices = assignableRoles(await highestRoleRank(person.id));
  const current = group.role_key || "";
  return (
    <main>
      <p><Link href="/admin/groups">Teams</Link></p>
      <HeadingHelp title={group.name} text="The role is what this team can do. People in the team receive it. Page and menu access still comes from the team itself." />
      {error ? <p className="error">{error}</p> : null}
      {canManage ? (
        <form action={saveGroupRoleAction} className="panel">
          <input type="hidden" name="id" value={group.id} />
          <label htmlFor="group-name">Name</label>
          <input id="group-name" name="name" defaultValue={group.name} required />
          <label htmlFor="group-role">Role</label>
          <select id="group-role" name="role" defaultValue={current}>
            <option value="">None</option>
            {current && !choices.includes(current as (typeof choices)[number]) ? <option value={current}>{roleLabel(current)}</option> : null}
            {choices.map((key) => <option key={key} value={key}>{roleLabel(key)}</option>)}
          </select>
          <p className="actions"><button type="submit">Save</button></p>
        </form>
      ) : <p>You cannot change this team.</p>}
    </main>
  );
}
