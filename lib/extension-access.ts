import { ROLE_LADDER, roleLabel, roleRank } from "@/lib/data/permissions";
import { extraExtensionAccess } from "@/lib/hooks/extension-access";

export type AccessSet = "permissions" | "configure" | "use" | "edit";

export type ExtensionAccessSet = {
  key: AccessSet;
  label: string;
  defaultRole: string;
};

export const ACCESS_ROLES = ["staff", "admin", "user-manager", "dashboard-manager", "content-manager", "authenticated"] as const;

const permissions = (role = "admin"): ExtensionAccessSet => ({ key: "permissions", label: "Configure extension permissions", defaultRole: role });
const configure = (role = "admin"): ExtensionAccessSet => ({ key: "configure", label: "Configure extension", defaultRole: role });
const use = (role: string): ExtensionAccessSet => ({ key: "use", label: "Use extension", defaultRole: role });
const edit = (role: string): ExtensionAccessSet => ({ key: "edit", label: "Edit extension", defaultRole: role });

export const EXTENSION_ACCESS: Record<string, ExtensionAccessSet[]> = {
  identity: [permissions(), configure()],
  companies: [permissions(), configure()],
  people: [permissions(), configure("user-manager")],
  permissions: [permissions(), configure()],
  admin: [permissions(), configure()],
  placement: [permissions(), configure("content-manager")],
  themes: [permissions(), configure()],
  pages: [permissions(), configure("content-manager")],
  cache: [permissions(), configure()],
  audit: [permissions(), configure()],
  files: [permissions(), configure(), use("authenticated"), edit("content-manager")],
  forms: [permissions(), configure(), edit("content-manager")],
  notifications: [permissions(), configure()],
  search: [permissions(), configure(), use("authenticated")],
  "five-star": [permissions(), configure(), { key: "use", label: "See ratings", defaultRole: "anonymous" }, { key: "edit", label: "Give a rating", defaultRole: "authenticated" }],
  "keep-alive": [permissions(), configure(), use("anonymous")],
  dashboards: [permissions(), configure("dashboard-manager"), use("authenticated"), edit("dashboard-manager")],
  "data-tables": [permissions(), configure("content-manager")],
  "management-api": [permissions(), configure()],
  resend: [permissions(), configure()],
  ai: [permissions(), configure()],
  "ai-meta-descriptions": [permissions(), configure(), use("content-manager")],
  crm: [
    permissions(),
    configure("content-manager"),
    { key: "use", label: "View contacts", defaultRole: "content-manager" },
    { key: "edit", label: "Manage contacts", defaultRole: "content-manager" },
  ],
  "get-help": [
    { key: "use", label: "Open Get help", defaultRole: "admin" },
  ],
};

export const HELP_EXTRA_ROLES = ["user-manager", "dashboard-manager", "content-manager", "authenticated"] as const;

export function helpAudienceRole(stored: ExtensionAccessMap) {
  return extensionSetRole(stored, "get-help", "use");
}

export function helpGrantedRoles(stored: ExtensionAccessMap) {
  const raw = stored["get-help"]?.use || "";
  if (raw.startsWith("roles:")) {
    return raw.slice("roles:".length).split(",").map((role) => role.trim()).filter((role): role is (typeof HELP_EXTRA_ROLES)[number] => (HELP_EXTRA_ROLES as readonly string[]).includes(role));
  }
  if ((HELP_EXTRA_ROLES as readonly string[]).includes(raw)) {
    const min = roleRank(raw);
    return HELP_EXTRA_ROLES.filter((role) => roleRank(role) >= min);
  }
  return [];
}

export function canOpenHelp(rank: number, stored: ExtensionAccessMap) {
  if (rank >= roleRank("admin")) return true;
  const key = ROLE_LADDER.find((role) => roleRank(role) === rank) || "";
  return helpGrantedRoles(stored).includes(key as (typeof HELP_EXTRA_ROLES)[number]);
}

export type ExtensionAccessMap = Record<string, Partial<Record<AccessSet, string>>>;

export function extensionAccessSets(id: string) {
  return extraExtensionAccess()[id] || EXTENSION_ACCESS[id] || [permissions(), configure()];
}

export function readExtensionAccess(raw: string | null): ExtensionAccessMap {
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    const map: ExtensionAccessMap = {};
    for (const [id, value] of Object.entries(parsed)) {
      if (!value || typeof value !== "object" || Array.isArray(value)) continue;
      const sets: Partial<Record<AccessSet, string>> = {};
      for (const [key, role] of Object.entries(value)) {
        if (id === "search" && key === "use" && role === "anonymous") sets.use = "anonymous";
        else if (id === "five-star" && key === "use" && role === "anonymous") sets.use = "anonymous";
        else if (id === "keep-alive" && key === "use" && role === "anonymous") sets.use = "anonymous";
        else if ((key === "permissions" || key === "configure" || key === "use" || key === "edit") && typeof role === "string" && accessRole(role)) sets[key] = role;
      }
      map[id] = sets;
    }
    return map;
  } catch {
    return {};
  }
}

export function accessRole(role: string) {
  return ACCESS_ROLES.includes(role as (typeof ACCESS_ROLES)[number]);
}

export function extensionSetRole(stored: ExtensionAccessMap, id: string, key: AccessSet) {
  const spec = extensionAccessSets(id).find((set) => set.key === key);
  const chosen = stored[id]?.[key];
  if (id === "get-help" && key === "permissions") return "admin";
  if (id === "get-help" && chosen === "staff") return "admin";
  if (id === "search" && key === "use" && chosen === "anonymous") return "anonymous";
  if (id === "five-star" && key === "use" && (!chosen || chosen === "anonymous")) return "anonymous";
  if (id === "keep-alive" && key === "use" && (!chosen || chosen === "anonymous")) return "anonymous";
  if (chosen && accessRole(chosen)) return chosen;
  return spec?.defaultRole || "staff";
}

export function extensionAllows(rank: number, role: string) {
  if (rank >= roleRank("staff")) return true;
  const required = roleRank(role);
  return required > 0 && rank >= required;
}

export function extensionAccessRows(stored: ExtensionAccessMap, id: string) {
  return extensionAccessSets(id).map((set) => {
    const role = extensionSetRole(stored, id, set.key);
    return { ...set, role, roleName: roleLabel(role) || "Staff" };
  });
}
