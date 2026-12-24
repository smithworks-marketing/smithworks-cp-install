import Link from "next/link";
import { notFound } from "next/navigation";
import { HeadingHelp } from "@/components/HeadingHelp";
import { masqueradeAction } from "@/app/admin/masquerade/actions";
import { directPersonRole, findPersonById, highestRoleRank, listGroups, personCustomGroupIds } from "@/lib/data/operations";
import { enabledExtensionIds } from "@/lib/extension-state";
import { meetingLinkVisible } from "@/lib/sales";
import { accountRoleChoices, roleLabel, roleRank } from "@/lib/data/permissions";
import { currentSession, requireStaff } from "@/lib/session";
import { savePersonMeetingAction } from "@/app/admin/hubspot/actions";
import { query } from "@/lib/data/db";
import { savePersonAccessAction } from "../../actions";

export default async function PersonEditPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string }> }) {
  const { id } = await params;
  const { error } = await searchParams;
  const { person, caps } = await requireStaff();
  const account = await findPersonById(id);
  if (!account) notFound();
  const canManage = caps.has("presets.assign") || caps.has("operators.manage");
  const [role, memberships, groups, rank, enabled, session] = await Promise.all([
    directPersonRole(account.id),
    personCustomGroupIds(account.id),
    listGroups(),
    highestRoleRank(person.id),
    enabledExtensionIds(),
    currentSession(),
  ]);
  const meeting = await query<Array<{ meeting_url: string }>>("SELECT meeting_url FROM people WHERE id = ? LIMIT 1", [account.id]);
  const choices = accountRoleChoices(rank);
  const custom = groups.filter((group) => !group.system_group);
  const selected = new Set(memberships);
  return (
    <main>
      <p><Link href="/admin/people/list">User Accounts</Link></p>
      <HeadingHelp title={account.name || account.email} text="The role is this person's own role. A team can add another role, and the account table shows the highest. Teams here are for page and menu access." />
      {error ? <p className="error">{error}</p> : null}
      <p>{account.email}</p>
      {canManage ? (
        <form action={savePersonAccessAction} className="panel">
          <input type="hidden" name="id" value={account.id} />
          <label htmlFor="person-role">Role</label>
          <select id="person-role" name="role" defaultValue={role}>
            <option value="">Authenticated User</option>
            {role && !choices.includes(role as (typeof choices)[number]) ? <option value={role}>{roleLabel(role)}</option> : null}
            {choices.map((key) => <option key={key} value={key}>{roleLabel(key)}</option>)}
          </select>
          <fieldset>
            <legend>Teams</legend>
            {custom.length ? custom.map((group) => (
              <label key={group.id} htmlFor={`group-${group.id}`}>
                <input id={`group-${group.id}`} type="checkbox" name="groupId" value={group.id} defaultChecked={selected.has(group.id)} />
                {group.name}{group.role_key ? ` (${roleLabel(group.role_key)})` : ""}
              </label>
            )) : <p>No teams yet.</p>}
          </fieldset>
          <p className="actions"><button type="submit">Save</button></p>
        </form>
      ) : <p>You cannot change this account.</p>}
      {canManage && meetingLinkVisible(enabled) ? (
        <form action={savePersonMeetingAction} className="panel">
          <input type="hidden" name="id" value={account.id} />
          <label htmlFor="meeting-url">Meeting link</label>
          <input id="meeting-url" name="meetingUrl" type="url" defaultValue={meeting[0]?.meeting_url || ""} placeholder="https://" />
          <p className="muted">One HubSpot meetings link or one Calendly link. Staff and Admin can edit a booked HubSpot meeting on the contact. A user can see it and cannot change it.</p>
          <p className="actions"><button type="submit">Save meeting link</button></p>
        </form>
      ) : null}
      {canManage && rank >= roleRank("staff") && enabled.has("masquerade") && account.status === "active" && account.id !== person.id && !session?.actorId ? (
        <form action={masqueradeAction} className="panel">
          <input type="hidden" name="id" value={account.id} />
          <p>Sign in as this person and use the site with their role. The admin bar switches you back.</p>
          <p className="actions"><button type="submit">Sign in as this person</button></p>
        </form>
      ) : null}
    </main>
  );
}
