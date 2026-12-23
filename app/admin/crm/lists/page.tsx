import { HeadingHelp } from "@/components/HeadingHelp";
import { ConfirmSubmit } from "@/components/ConfirmSubmit";
import { createCrmListAction, deleteCrmListAction, updateCrmListAction } from "../actions";
import { requireCrm } from "@/lib/crm-access";
import { contactChoices, crmViewer, listCrmLists } from "@/lib/data/crm";
import type { ListShareName } from "@/lib/contact-scope";

function ShareFields({
  prefix,
  siteAdmin,
  organizations,
  teams,
}: {
  prefix: string;
  siteAdmin: boolean;
  organizations: Array<{ id: string; name: string }>;
  teams: Array<{ id: string; name: string }>;
}) {
  if (siteAdmin) {
    return (
      <>
        <label htmlFor={`${prefix}-share`}>Who can open it</label>
        <select id={`${prefix}-share`} name="share" defaultValue="site">
          <option value="site">Entire site</option>
          <option value="organizations">Organizations</option>
          <option value="teams">Teams</option>
          <option value="private">Private</option>
        </select>
        <fieldset>
          <legend>Organizations</legend>
          {organizations.map((item) => (
            <label key={item.id} className="editor-check">
              <input type="checkbox" name="audience" value={item.id} />
              {item.name}
            </label>
          ))}
          <p className="muted">Used when who can open it is Organizations.</p>
        </fieldset>
        <fieldset>
          <legend>Teams</legend>
          {teams.map((item) => (
            <label key={item.id} className="editor-check">
              <input type="checkbox" name="team" value={item.id} />
              {item.name}
            </label>
          ))}
          <p className="muted">Used when who can open it is Teams. Private stays with the person who created the list.</p>
        </fieldset>
      </>
    );
  }
  return (
    <>
      {organizations.length > 1 ? (
        <>
          <label htmlFor={`${prefix}-organization`}>Organization</label>
          <select id={`${prefix}-organization`} name="organizationId" defaultValue={organizations[0]?.id || ""}>
            {organizations.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select>
        </>
      ) : organizations[0] ? <input type="hidden" name="organizationId" value={organizations[0].id} /> : null}
      <label htmlFor={`${prefix}-share`}>Who can open it</label>
      <select id={`${prefix}-share`} name="share" defaultValue={organizations.length ? "organization" : "private"}>
        {organizations.length ? <option value="organization">Entire organization</option> : null}
        {teams.length ? <option value="teams">A team</option> : null}
        <option value="private">Private</option>
      </select>
      {teams.length ? (
        <>
          <label htmlFor={`${prefix}-team`}>Team</label>
          <select id={`${prefix}-team`} name="team" defaultValue={teams[0]?.id || ""}>
            {teams.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select>
          <p className="muted">The team applies when who can open it is A team.</p>
        </>
      ) : null}
    </>
  );
}

export default async function CrmListsPage({ searchParams }: { searchParams: Promise<{ error?: string; saved?: string }> }) {
  const query = await searchParams;
  const { manage, person } = await requireCrm("use");
  const viewer = await crmViewer(person.id);
  const [lists, choices] = await Promise.all([listCrmLists(viewer), contactChoices()]);
  const organizationName = (id: string) => (id ? choices.organizations.find((item) => item.id === id)?.name || "Organization" : "This site");
  const teamName = (id: string) => choices.teams.find((item) => item.id === id)?.name || "Team";
  const shareText = (share: ListShareName, organizationId: string, audiences: string[], teamIds: string[]) => {
    if (share === "private") return "Private";
    if (share === "site") return "Entire site";
    if (share === "organization") return organizationName(organizationId);
    if (share === "organizations") return audiences.map(organizationName).join(", ") || "Organizations";
    return teamIds.map(teamName).join(", ") || "Teams";
  };
  const ownOrganizations = choices.organizations.filter((item) => viewer.organizationIds.includes(item.id));
  const ownTeams = choices.teams.filter((item) => viewer.teamIds.includes(item.id));
  const canBuild = viewer.full || (manage && viewer.access.lists);
  const manageable = lists.filter((item) => item.canManage);
  return (
    <main>
      <HeadingHelp title="Lists" text="A person in an organization can share a list with that organization, with one team they belong to, or keep it private. Staff and Admin can share a list with the whole site, with chosen organizations, with chosen teams, or keep it private. The number is how many contacts the person looking can see." />
      {query.error ? <p className="error">{query.error}</p> : null}
      {query.saved ? <p>Saved.</p> : null}
      {canBuild ? (
        <form action={createCrmListAction} className="panel">
          <label htmlFor="list-name">Name</label>
          <input id="list-name" name="name" required />
          <ShareFields prefix="list" siteAdmin={viewer.siteAdmin} organizations={viewer.siteAdmin ? choices.organizations : ownOrganizations} teams={viewer.siteAdmin ? choices.teams : ownTeams} />
          <p className="actions"><button type="submit">Add list</button></p>
        </form>
      ) : null}
      {lists.length ? (
        <div className="table-scroll"><table className="data-table">
          <thead><tr><th>Name</th><th>Who can open it</th><th>Contacts</th>{canBuild ? <th></th> : null}</tr></thead>
          <tbody>
            {lists.map((item) => (
              <tr key={item.id}>
                <td>{item.name}</td>
                <td>{shareText(item.share, item.organizationId, item.audiences, item.teamIds)}</td>
                <td>{item.count}</td>
                {canBuild ? <td>{item.canManage ? <ConfirmSubmit action={deleteCrmListAction} id={item.id} label="Delete" question={`Delete ${item.name}? The contacts stay.`} danger /> : null}</td> : null}
              </tr>
            ))}
          </tbody>
        </table></div>
      ) : <p className="muted">No lists yet.</p>}
      {canBuild && manageable.length ? (
        <form action={updateCrmListAction} className="panel">
          <h2>Change who can open a list</h2>
          <label htmlFor="share-list">List</label>
          <select id="share-list" name="id" defaultValue={manageable[0]?.id || ""}>
            {manageable.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select>
          <ShareFields prefix="share" siteAdmin={viewer.siteAdmin} organizations={viewer.siteAdmin ? choices.organizations : ownOrganizations} teams={viewer.siteAdmin ? choices.teams : ownTeams} />
          <p className="actions"><button type="submit">Save share</button></p>
        </form>
      ) : null}
    </main>
  );
}
