import { saveRoleHomesAction } from "@/app/admin/dashboards/actions";
import { DashboardsIndex } from "@/components/DashboardsIndex";
import { HeadingHelp } from "@/components/HeadingHelp";
import { listDashboardRecords } from "@/lib/data/dashboards";
import { getSetting } from "@/lib/data/operations";
import { dashboardViewPath } from "@/lib/dashboard-layout";
import { assertExtensionEnabled } from "@/lib/extension-state";
import { readRoleHomes, ROLE_HOME_LABELS, ROLE_HOME_ORDER } from "@/lib/role-home";
import { requireStaff } from "@/lib/session";

export default async function DashboardsPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { caps } = await requireStaff();
  if (!caps.has("dashboards.edit")) throw new Error("You cannot edit dashboards.");
  await assertExtensionEnabled("dashboards");
  const params = await searchParams;
  const dashboards = await listDashboardRecords();
  const homes = readRoleHomes(await getSetting("role_homes"));
  const published = dashboards.filter((dashboard) => dashboard.status === "published");
  return (
    <main>
      <HeadingHelp title="Dashboards" text="Logged-in home sets the dashboard for each role. The home icon and the header logo use it when that person can open the dashboard. A higher role is used first. Delete asks first." />
      <form action={saveRoleHomesAction} className="panel role-homes">
        <h2>Logged-in home</h2>
        <div className="role-homes-grid">
          {ROLE_HOME_ORDER.map((key) => (
            <label key={key} htmlFor={`home-${key}`}>
              {ROLE_HOME_LABELS[key]}
              <select id={`home-${key}`} name={`home-${key}`} defaultValue={homes[key] || ""}>
                <option value="">Site home</option>
                {published.map((dashboard) => <option key={dashboard.id} value={dashboard.id}>{dashboard.title}</option>)}
              </select>
            </label>
          ))}
        </div>
        <p className="actions"><button type="submit">Save homes</button></p>
      </form>
      <DashboardsIndex
        error={params.error}
        dashboards={dashboards.map((dashboard) => ({
          id: dashboard.id,
          title: dashboard.title,
          panels: dashboard.draft.panels.length,
          status: dashboard.status === "published" ? "Published" : "Draft",
          viewHref: dashboardViewPath(dashboard.id),
        }))}
      />
    </main>
  );
}
