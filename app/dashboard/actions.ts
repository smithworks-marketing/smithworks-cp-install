"use server";

import { redirect } from "next/navigation";
import { clearPersonArrangement, getDashboard, listDashboardRecords, readPersonArrangement, savePersonArrangement, viewDocument } from "@/lib/data/dashboards";
import { capabilities, membershipCompanyIds, setSetting } from "@/lib/data/operations";
import type { Arrangement, PanelSpan } from "@/lib/dashboard-layout";
import { dashboardViewPath, PANEL_SPANS } from "@/lib/dashboard-layout";
import { viewerGroupIds } from "@/lib/menu";
import { signedInHomePath, visibleDashboards } from "@/lib/role-home";
import { requirePerson, selectedCompanyId } from "@/lib/session";

export async function arrangeDashboardAction(form: FormData) {
  const person = await requirePerson();
  const companyId = await selectedCompanyId(person.id);
  const caps = await capabilities(person.id, companyId);
  const install = await capabilities(person.id, null);
  if (!caps.has("dashboards.arrange") && !install.has("dashboards.arrange")) redirect("/dashboard");
  const dashboard = await getDashboard(String(form.get("dashboardId") || ""));
  if (!dashboard || !dashboard.personalizable || dashboard.status !== "published") redirect("/dashboard");
  const intent = String(form.get("intent") || "");
  const back = dashboardViewPath(dashboard.id);
  if (intent === "restore") {
    await clearPersonArrangement(dashboard.id, person.id);
    redirect(`${back}?arrange=1`);
  }
  const current = await readPersonArrangement(dashboard.id, person.id);
  const viewed = viewDocument(dashboard, current, true);
  const order = viewed.panels.map((panel) => panel.id);
  const hidden = new Set(current?.hidden || []);
  const spans = { ...(current?.spans || {}) };
  const panelId = String(form.get("panelId") || "");
  const index = order.indexOf(panelId);
  if (intent === "show") hidden.delete(panelId);
  if (intent === "hide" && index >= 0 && !viewed.panels[index].essential) hidden.add(panelId);
  if (intent === "up" && index > 0) {
    const [item] = order.splice(index, 1);
    order.splice(index - 1, 0, item);
  }
  if (intent === "down" && index >= 0 && index < order.length - 1) {
    const [item] = order.splice(index, 1);
    order.splice(index + 1, 0, item);
  }
  if (intent === "span") {
    const span = Number(form.get("span"));
    if (PANEL_SPANS.includes(span as PanelSpan)) spans[panelId] = span as PanelSpan;
  }
  const next: Arrangement = { order, hidden: [...hidden], spans };
  await savePersonArrangement(dashboard.id, person.id, next);
  redirect(`${back}?arrange=1`);
}

export async function chooseDashboardHomeAction(form: FormData) {
  const person = await requirePerson();
  const id = String(form.get("dashboardId") || "");
  if (String(form.get("intent") || "") === "clear") {
    await setSetting(`dashboard_home:${person.id}`, "");
    redirect(await signedInHomePath(person.id) || "/");
  }
  const [records, companyIds, groups] = await Promise.all([
    listDashboardRecords(),
    membershipCompanyIds(person.id),
    viewerGroupIds(person.id),
  ]);
  const allowed = visibleDashboards(records, { companyId: companyIds[0] || null, companyIds, groups: [...groups] });
  if (!allowed.some((row) => row.id === id)) redirect("/dashboard");
  await setSetting(`dashboard_home:${person.id}`, id);
  redirect(dashboardViewPath(id));
}

export async function canArrange(personId: string, companyId: string | null) {
  const caps = await capabilities(personId, companyId);
  const install = await capabilities(personId, null);
  return caps.has("dashboards.arrange") || install.has("dashboards.arrange");
}
