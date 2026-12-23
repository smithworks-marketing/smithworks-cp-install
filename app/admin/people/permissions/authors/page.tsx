import { HeadingHelp } from "@/components/HeadingHelp";
import { PermissionsTabs } from "@/components/PermissionsTabs";
import { listAuthorAssignments, listAuthorUsers } from "@/lib/author-scope";
import { listContentKinds } from "@/lib/data/content-kinds";
import { listGroups } from "@/lib/data/operations";
import { requirePeopleManager } from "@/lib/session";
import { saveAuthorScopeAction } from "../actions";

export default async function AuthorPermissionsPage({ searchParams }: { searchParams: Promise<{ error?: string; saved?: string }> }) {
  const query = await searchParams;
  await requirePeopleManager();
  const [people, groups, kinds, assignments] = await Promise.all([
    listAuthorUsers(),
    listGroups(),
    listContentKinds(),
    listAuthorAssignments(),
  ]);
  const teams = groups.filter((group) => !group.system_group);
  const titles = new Map(kinds.map((kind) => [kind.kind_key, kind.title]));
  return (
    <main>
      <HeadingHelp title="Permissions and Roles" text="Choose content types for a user whose role is Author, or for a team. Only an Author picks up those types. A higher role can create every type of content." />
      <PermissionsTabs current="authors" />
      {query.error ? <p className="error">{query.error}</p> : null}
      {query.saved ? <p>Saved.</p> : null}
      <form action={saveAuthorScopeAction} className="panel">
        <label htmlFor="author-target">User or team</label>
        <select id="author-target" name="target" required>
          <option value="">Choose</option>
          <optgroup label="Users">
            {people.length ? people.map((person) => <option key={person.id} value={`person:${person.id}`}>{person.name || person.email}</option>) : <option value="" disabled>No authors yet</option>}
          </optgroup>
          <optgroup label="Teams">
            {teams.map((team) => <option key={team.id} value={`group:${team.id}`}>{team.name}</option>)}
          </optgroup>
        </select>
        <fieldset>
          <legend>Content types</legend>
          {kinds.map((kind) => (
            <label key={kind.kind_key} htmlFor={`author-kind-${kind.kind_key}`}>
              <input id={`author-kind-${kind.kind_key}`} type="checkbox" name="kind" value={kind.kind_key} />
              {kind.title}
            </label>
          ))}
        </fieldset>
        <p className="muted">The user list is people whose role is Author. Set that role on the account first. Every team is listed. A team’s types apply only to members whose role is Author. A higher role can create every type. Remove clears the types and leaves the role.</p>
        <p className="actions"><button type="submit">Save</button></p>
      </form>
      {assignments.length ? (
        <div className="table-scroll"><table className="data-table">
          <thead><tr><th>Who</th><th></th><th>Content types</th><th></th></tr></thead>
          <tbody>
            {assignments.map((row) => (
              <tr key={row.target}>
                <td>{row.label}</td>
                <td>{row.kind === "team" ? "Team" : "User"}</td>
                <td>{row.types.map((key) => titles.get(key) || key).join(", ")}</td>
                <td>
                  <form action={saveAuthorScopeAction}>
                    <input type="hidden" name="target" value={row.target} />
                    <input type="hidden" name="remove" value="1" />
                    <button type="submit">Remove</button>
                  </form>
                </td>
              </tr>
            ))}
          </tbody>
        </table></div>
      ) : <p>No content types assigned yet.</p>}
    </main>
  );
}
