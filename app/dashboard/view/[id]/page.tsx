import Link from "next/link";
import { notFound } from "next/navigation";
import { arrangeDashboardAction, canArrange } from "@/app/dashboard/actions";
import { DashboardBoard } from "@/components/DashboardBoard";
import { DashboardPageFrame } from "@/components/DashboardPageFrame";
import { getDashboard, readPersonArrangement } from "@/lib/data/dashboards";
import { capabilities } from "@/lib/data/operations";
import { chooseDashboard } from "@/lib/dashboard-layout";
import { analyticsRanges } from "@/lib/analytics-panel";
import { loadBoard } from "@/lib/dashboard-view";
import { isStaffCapability } from "@/lib/data/permissions";
import { viewerGroupIds } from "@/lib/menu";
import { dashboardSwitcherState } from "@/lib/role-home";
import { SystemPage } from "@/components/SystemPage";
import { personCapabilities, requirePerson } from "@/lib/session";

export default async function DashboardViewPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const person = await requirePerson();
  const { id } = await params;
  const query = await searchParams;
  const dashboard = await getDashboard(id);
  if (!dashboard) notFound();
  const [{ caps, companyIds }, installCaps, groups] = await Promise.all([
    personCapabilities(person.id),
    capabilities(person.id, null),
    viewerGroupIds(person.id),
  ]);
  const companyId = companyIds[0] || null;
  const groupList = [...groups];
  const canEdit = caps.has("dashboards.edit") || installCaps.has("dashboards.edit");
  if (!canEdit) {
    if (dashboard.status !== "published") notFound();
    const match = chooseDashboard([{
      id: dashboard.id,
      companyId: dashboard.companyId,
      home: dashboard.home,
      priority: dashboard.priority,
      groups: dashboard.groups,
    }], { companyId, companyIds, groups: groupList });
    if (!match) notFound();
  }
  const doc = dashboard.status === "published" ? dashboard.published : dashboard.draft;
  const staff = isStaffCapability(installCaps) || caps.has("people.manage") || caps.has("presets.assign");
  const allowed = dashboard.status === "published" && dashboard.personalizable && await canArrange(person.id, companyId);
  const arrange = allowed && query.arrange === "1";
  const arrangement = allowed ? await readPersonArrangement(dashboard.id, person.id) : null;
  const hidden = (arrangement?.hidden || []).filter((panelId) => dashboard.published.panels.some((panel) => panel.id === panelId && !panel.essential));
  const [panels, switcher] = await Promise.all([
    loadBoard(doc, { personId: person.id, companyId, staff, verified: true, ranges: analyticsRanges(query) }),
    dashboardSwitcherState(person.id, dashboard.id, { companyIds, groups: groupList }).catch(() => undefined),
  ]);
  return (
    <SystemPage templateKey="dashboard">
      <main className="dashboard-page">
        <h1 className="visually-hidden">{dashboard.title}</h1>
        <DashboardPageFrame page={doc.page}>
          {allowed ? (
            <p className="dashboard-shell">
              {arrange ? <Link href={`/dashboard/view/${dashboard.id}`}>Done</Link> : <Link href={`/dashboard/view/${dashboard.id}?arrange=1`}>Arrange</Link>}
            </p>
          ) : null}
          <DashboardBoard panels={panels} switcher={switcher} arrange={arrange ? { dashboardId: dashboard.id } : undefined} />
          {arrange ? (
            <>
              <form action={arrangeDashboardAction}>
                <input type="hidden" name="dashboardId" value={dashboard.id} />
                <button className="secondary" type="submit" name="intent" value="restore">Restore default</button>
              </form>
              {hidden.length ? (
                <div>
                  <p className="dashboard-panel-title">Hidden panels</p>
                  <ul>
                    {hidden.map((panelId) => {
                      const panel = dashboard.published.panels.find((item) => item.id === panelId);
                      return (
                        <li key={panelId}>
                          <form action={arrangeDashboardAction}>
                            <input type="hidden" name="dashboardId" value={dashboard.id} />
                            <input type="hidden" name="panelId" value={panelId} />
                            <span>{panel?.heading || "Panel"}</span>
                            <button className="secondary" type="submit" name="intent" value="show">Show</button>
                          </form>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ) : null}
            </>
          ) : null}
        </DashboardPageFrame>
      </main>
    </SystemPage>
  );
}
