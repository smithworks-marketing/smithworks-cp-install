"use server";

import { redirect } from "next/navigation";
import { cloneDashboard, createDashboard, deleteDashboard, getDashboard, listDashboardRecords, publishDashboard, saveDashboardAudience, saveDashboardDraft } from "@/lib/data/dashboards";
import { ROLE_HOME_ORDER, saveRoleHomes } from "@/lib/role-home";
import { assertExtensionEnabled } from "@/lib/extension-state";
import { normalizeDoc } from "@/lib/dashboard-layout";
import { scopeCompanyIds } from "@/lib/data/operations";
import { requireStaff } from "@/lib/session";

async function editor() {
  const session = await requireStaff();
  if (!session.caps.has("dashboards.edit")) throw new Error("You cannot edit dashboards.");
  await assertExtensionEnabled("dashboards");
  return session;
}

export async function saveRoleHomesAction(form: FormData) {
  await editor();
  const published = new Set((await listDashboardRecords()).filter((row) => row.status === "published").map((row) => row.id));
  const homes: Record<string, string> = {};
  for (const key of ROLE_HOME_ORDER) homes[key] = String(form.get(`home-${key}`) || "");
  await saveRoleHomes(homes, published);
  redirect("/admin/dashboards");
}

export async function createDashboardAction() {
  await editor();
  const id = await createDashboard({ title: "Dashboard", companyId: null });
  redirect(`/admin/dashboards/${id}`);
}

export async function saveDashboardDraftAction(form: FormData) {
  const session = await editor();
  const id = String(form.get("id") || "");
  const dashboard = await getDashboard(id);
  if (!dashboard) redirect("/admin/dashboards");
  await saveDashboardDraft(id, titleOf(form), normalizeDoc(readDoc(form)));
  redirect(`/admin/dashboards/${id}`);
}

export async function publishDashboardAction(form: FormData) {
  const session = await editor();
  const id = String(form.get("id") || "");
  const dashboard = await getDashboard(id);
  if (!dashboard) redirect("/admin/dashboards");
  await publishDashboard({ id, title: titleOf(form), doc: normalizeDoc(readDoc(form)), actorId: session.person.id, companyId: dashboard.companyId });
  redirect(`/admin/dashboards/${id}`);
}

export async function saveDashboardAudienceAction(form: FormData) {
  const session = await editor();
  const id = String(form.get("id") || "");
  const dashboard = await getDashboard(id);
  if (!dashboard) redirect("/admin/dashboards");
  const requested = String(form.get("companyId") || "");
  const allowed = await scopeCompanyIds(session.person.id);
  const companyId = allowed.includes(requested) ? requested : null;
  const groups = form.getAll("groupId").map((value) => String(value)).filter((value) => /^[A-Za-z0-9-]{1,64}$/.test(value));
  await saveDashboardAudience({
    id,
    home: dashboard.home,
    companyId,
    groups,
    priority: dashboard.priority,
    personalizable: form.get("personalizable") === "on",
    actorId: session.person.id,
  });
  redirect(`/admin/dashboards/${id}`);
}

export async function cloneDashboardAction(form: FormData) {
  await editor();
  const id = await cloneDashboard(String(form.get("id") || ""));
  if (!id) redirect("/admin/dashboards");
  redirect(`/admin/dashboards/${id}`);
}

export async function deleteDashboardAction(form: FormData) {
  const session = await editor();
  const id = String(form.get("id") || "");
  await deleteDashboard(id, session.person.id);
  redirect("/admin/dashboards");
}

function titleOf(form: FormData) {
  const title = String(form.get("title") || "").trim().slice(0, 255);
  return title || "Dashboard";
}

function readDoc(form: FormData) {
  try {
    return JSON.parse(String(form.get("doc") || ""));
  } catch {
    return { v: 1, panels: [] };
  }
}
