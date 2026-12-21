import { HeadingHelp } from "@/components/HeadingHelp";
import { PermissionsTabs } from "@/components/PermissionsTabs";
import { requirePeopleManager } from "@/lib/session";

const ROLES = [
  ["Staff", "Every permission, including approving scripts, managing privacy, and purging records. Every contact."],
  ["Admin", "Organizations, theme and appearance, site information, extensions, status, cache, API keys, and app analytics. Every contact."],
  ["User Manager", "User accounts, and placing people in a lower role."],
  ["Dashboard Manager", "Dashboards and panels, including arranging a dashboard."],
  ["Content Manager", "Pages, templates, modules, menus, files, forms, announcements, and contacts, including publish."],
  ["Author", "Their own pages, and only the content types chosen on Authors. A higher role can create every type. They can publish those pages."],
  ["Authenticated User", "The signed-in home, search, support, and files they can use."],
  ["Anonymous User", "Public pages."],
  ["Unverified", "A signed-in person without a verified email. The same public pages as Anonymous User."],
] as const;

export default async function PermissionsPage({ searchParams }: { searchParams: Promise<{ error?: string; saved?: string }> }) {
  const query = await searchParams;
  await requirePeopleManager();
  return (
    <main>
      <HeadingHelp title="Permissions and Roles" text="A role includes every role below it. A person's role is set on their account. A team's role is set on the team. Authors chooses content types for authors and for teams. Contact access is the default for every user." />
      <PermissionsTabs current="roles" />
      {query.error ? <p className="error">{query.error}</p> : null}
      {query.saved ? <p>Saved.</p> : null}
      <div className="table-scroll permissions-roles"><table className="data-table">
        <thead><tr><th>Role</th><th>Access</th></tr></thead>
        <tbody>
          {ROLES.map(([role, accessText]) => (
            <tr key={role}>
              <td>{role}</td>
              <td>{accessText}</td>
            </tr>
          ))}
        </tbody>
      </table></div>
    </main>
  );
}
