import { headers } from "next/headers";
import { DashboardTabsLive } from "@/components/DashboardTabsLive";
import { dashboardForViewer, getDashboard } from "@/lib/data/dashboards";
import { dashboardTabRoute, dashboardTabViewPath } from "@/lib/dashboard-layout";
import { viewerGroupIds } from "@/lib/menu";
import { currentPerson, personCapabilities } from "@/lib/session";

export async function DashboardTabs() {
  const list = await headers();
  const route = dashboardTabRoute(list.get("x-pathname") || "");
  if (!route) return null;
  const person = await currentPerson();
  if (!person) return null;
  const { caps, companyIds } = await personCapabilities(person.id);
  if (!caps.has("dashboards.edit")) return null;
  let id = route.id;
  if (!id && route.home) {
    const record = await dashboardForViewer({ home: route.home, companyId: companyIds[0] || null, companyIds, groups: [...await viewerGroupIds(person.id)] });
    id = record?.id || "";
  }
  if (!id) return null;
  const dashboard = await getDashboard(id);
  if (!dashboard) return null;
  return <DashboardTabsLive id={dashboard.id} title={dashboard.title} current={route.current} viewHref={dashboardTabViewPath(route, dashboard.id)} />;
}
