import { capabilities, getSetting, personRoleKeys, setSetting } from "@/lib/data/operations";
import { listDashboardRecords } from "@/lib/data/dashboards";
import { chooseDashboard, dashboardViewPath, type DashboardChoice, type DashboardHome } from "@/lib/dashboard-layout";
import { viewerGroupIds } from "@/lib/menu";
import { membershipCompanyIds } from "@/lib/data/operations";

export const ROLE_HOME_ORDER = ["staff", "admin", "user-manager", "dashboard-manager", "content-manager", "authenticated"] as const;

export const ROLE_HOME_LABELS: Record<(typeof ROLE_HOME_ORDER)[number], string> = {
  staff: "Staff",
  admin: "Admin",
  "user-manager": "User Manager",
  "dashboard-manager": "Dashboard Manager",
  "content-manager": "Content Manager",
  authenticated: "Authenticated User",
};

type HomeDashboard = DashboardChoice & { status: "draft" | "published" };

export function readRoleHomes(raw: string | null) {
  const homes: Record<string, string> = {};
  if (!raw) return homes;
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    for (const key of ROLE_HOME_ORDER) {
      const id = String(parsed[key] || "");
      if (/^[0-9a-f-]{36}$/i.test(id)) homes[key] = id;
    }
  } catch {
    return {};
  }
  return homes;
}

export function resolveRoleHome(input: {
  held: string[];
  homes: Record<string, string>;
  dashboards: HomeDashboard[];
  companyId: string | null;
  companyIds?: string[];
  groups: string[];
  canEdit: boolean;
}) {
  const held = new Set(input.held);
  for (const key of ROLE_HOME_ORDER) {
    if (!held.has(key)) continue;
    const id = input.homes[key];
    if (!id) continue;
    const dashboard = input.dashboards.find((row) => row.id === id);
    if (!dashboard || dashboard.status !== "published") continue;
    if (!input.canEdit && !chooseDashboard([dashboard], input)) continue;
    return dashboardViewPath(id);
  }
  return "";
}

export function visibleDashboards<T extends DashboardChoice & { status: string; title: string }>(rows: T[], input: { companyId: string | null; companyIds?: string[]; groups: string[] }) {
  return rows
    .filter((row) => row.status === "published" && chooseDashboard([row], input))
    .sort((a, b) => a.title.localeCompare(b.title) || a.id.localeCompare(b.id));
}

export function resolveViewerHome(pin: string, availableIds: string[], rolePath: string) {
  if (pin && availableIds.includes(pin)) return dashboardViewPath(pin);
  return rolePath;
}

export function dashboardIdFromPath(path: string) {
  return path.match(/\/dashboard\/view\/([0-9a-f-]{36})/i)?.[1] || "";
}

export async function signedInHomePath(personId: string) {
  try {
    const [raw, pin, dashboards, held, companyIds, groups, caps] = await Promise.all([
      getSetting("role_homes"),
      getSetting(`dashboard_home:${personId}`),
      listDashboardRecords(),
      personRoleKeys(personId),
      membershipCompanyIds(personId),
      viewerGroupIds(personId),
      capabilities(personId, null),
    ]);
    const rows = dashboards.map((row) => ({
      id: row.id,
      companyId: row.companyId,
      home: row.home as DashboardHome,
      priority: row.priority,
      groups: row.groups,
      status: row.status,
      title: row.title,
    }));
    const available = visibleDashboards(rows, { companyId: companyIds[0] || null, companyIds, groups: [...groups] });
    const rolePath = resolveRoleHome({
      held,
      homes: readRoleHomes(raw),
      dashboards: dashboards.map((row) => ({
        id: row.id,
        companyId: row.companyId,
        home: row.home as DashboardHome,
        priority: row.priority,
        groups: row.groups,
        status: row.status,
      })),
      companyId: companyIds[0] || null,
      companyIds,
      groups: [...groups],
      canEdit: caps.has("dashboards.edit"),
    });
    const pinId = /^[0-9a-f-]{36}$/i.test(pin || "") ? String(pin) : "";
    return resolveViewerHome(pinId, available.map((row) => row.id), rolePath);
  } catch {
    return "";
  }
}

export function landingPath(rolePath: string) {
  return rolePath || "/";
}

export function loginUsesSignedInHome(returnTo: string) {
  const path = returnTo.split("?")[0];
  return path === "/dashboard" || path === "/dashboard/staff";
}

export async function signedInLandingPath(personId: string) {
  return landingPath(await signedInHomePath(personId));
}

export async function dashboardSwitcherState(personId: string, dashboardId: string, input: { companyIds: string[]; groups: string[]; enabled?: boolean }) {
  const [raw, pin, dashboards, held, caps] = await Promise.all([
    getSetting("role_homes"),
    getSetting(`dashboard_home:${personId}`),
    listDashboardRecords(),
    personRoleKeys(personId),
    capabilities(personId, null),
  ]);
  const companyIds = input.companyIds;
  const groups = input.groups;
  const rows = dashboards.map((row) => ({
    id: row.id,
    companyId: row.companyId,
    home: row.home as DashboardHome,
    priority: row.priority,
    groups: row.groups,
    status: row.status,
    title: row.title,
  }));
  const available = visibleDashboards(rows, { companyId: companyIds[0] || null, companyIds, groups });
  const rolePath = resolveRoleHome({
    held,
    homes: readRoleHomes(raw),
    dashboards: rows,
    companyId: companyIds[0] || null,
    companyIds,
    groups,
    canEdit: caps.has("dashboards.edit"),
  });
  const pinId = /^[0-9a-f-]{36}$/i.test(pin || "") ? String(pin) : "";
  const resolvedId = dashboardIdFromPath(resolveViewerHome(pinId, available.map((row) => row.id), rolePath));
  const roleId = dashboardIdFromPath(rolePath);
  const options = available.map((row) => ({ id: row.id, title: row.title }));
  if (dashboardId && !options.some((row) => row.id === dashboardId)) {
    const current = rows.find((row) => row.id === dashboardId);
    if (current) options.unshift({ id: current.id, title: current.title });
  }
  return {
    options,
    currentId: dashboardId,
    isDefault: resolvedId === dashboardId,
    canClear: Boolean(pinId && pinId === dashboardId && pinId !== roleId),
    enabled: input.enabled !== false,
  };
}

export async function saveRoleHomes(raw: Record<string, string>, publishedIds: Set<string>) {
  const homes: Record<string, string> = {};
  for (const key of ROLE_HOME_ORDER) {
    const id = raw[key] || "";
    if (id && publishedIds.has(id)) homes[key] = id;
  }
  await setSetting("role_homes", JSON.stringify(homes));
}
