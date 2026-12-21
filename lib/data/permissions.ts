export const ROLE_LADDER = ["anonymous", "authenticated", "author", "content-manager", "dashboard-manager", "user-manager", "admin"] as const;

export const ROLE_ADDS: Record<(typeof ROLE_LADDER)[number], string[]> = {
  anonymous: [],
  authenticated: ["portal.view", "files.use", "search.use", "support.use"],
  author: ["pages.author"],
  "content-manager": ["pages.draft", "pages.preview", "pages.publish", "files.manage", "documentation.read"],
  "dashboard-manager": ["dashboards.edit", "dashboards.arrange"],
  "user-manager": ["people.manage", "presets.assign"],
  admin: ["operators.manage", "install.settings"],
};

export const ASSIGNABLE_ROLES = ["staff", "admin", "user-manager", "dashboard-manager", "content-manager", "author"] as const;

export function roleLabel(key: string) {
  const labels: Record<string, string> = {
    staff: "Staff",
    admin: "Admin",
    "user-manager": "User Manager",
    "dashboard-manager": "Dashboard Manager",
    "content-manager": "Content Manager",
    author: "Author",
    authenticated: "Authenticated User",
    anonymous: "Anonymous User",
    unverified: "Unverified",
  };
  return labels[key] || "";
}

export function highestRoleKey(keys: string[]) {
  return keys.reduce((best, key) => roleRank(key) > roleRank(best) ? key : best, "");
}

export function assignableRoles(actorRank: number) {
  return ASSIGNABLE_ROLES.filter((key) => key === "staff" ? actorRank >= roleRank("staff") : roleRank(key) < actorRank);
}

export function accountRoleChoices(actorRank: number) {
  return [...assignableRoles(actorRank)].reverse();
}

export function invitationRoleChoices(actorRank: number) {
  return ["authenticated" as const, ...accountRoleChoices(actorRank)];
}

export function defaultInvitationRole(actorRank: number) {
  const choices = invitationRoleChoices(actorRank);
  return choices[choices.length - 1] || "authenticated";
}

export function readInvitationPresets(text: string) {
  try {
    const parsed = JSON.parse(text) as unknown;
    if (Array.isArray(parsed)) return parsed.filter((item): item is string => typeof item === "string");
    if (parsed && typeof parsed === "object" && Array.isArray((parsed as { presets?: unknown }).presets)) {
      return (parsed as { presets: unknown[] }).presets.filter((item): item is string => typeof item === "string");
    }
  } catch {
    return [];
  }
  return [];
}

export function readInvitationRole(text: string) {
  try {
    const parsed = JSON.parse(text) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return "";
    const role = (parsed as { role?: unknown }).role;
    return typeof role === "string" && (ASSIGNABLE_ROLES as readonly string[]).includes(role) ? role : "";
  } catch {
    return "";
  }
}

export function roleRank(key: string) {
  if (key === "staff") return ROLE_LADDER.length + 1;
  const index = ROLE_LADDER.indexOf(key as (typeof ROLE_LADDER)[number]);
  return index < 0 ? 0 : index + 1;
}

export function roleCapabilities(key: string) {
  const index = ROLE_LADDER.indexOf(key as (typeof ROLE_LADDER)[number]);
  if (index < 0) return [];
  return ROLE_LADDER.slice(0, index + 1).flatMap((role) => ROLE_ADDS[role]);
}

export const PRESETS: Record<string, string[]> = {
  "customer-member": ["portal.view", "files.use", "search.use", "support.use"],
  "company-administrator": ["portal.view", "files.use", "search.use", "support.use", "people.manage", "presets.assign", "documentation.read"],
  "content-editor": ["pages.draft", "files.manage", "documentation.read", "dashboards.edit"],
  "content-publisher": ["pages.preview", "pages.publish", "documentation.read"],
  "install-administrator": ["install.settings", "operators.manage", "documentation.read", "dashboards.edit"],
};

const STAFF_CAPABILITIES = ["install.settings", "operators.manage", "pages.draft", "pages.publish", "pages.author", "files.manage", "scripts.approve", "privacy.manage", "records.purge"];

export function isStaffCapability(caps: Set<string>) {
  return STAFF_CAPABILITIES.some((cap) => caps.has(cap));
}

export const COMPANY_PRESETS = ["customer-member", "company-administrator"];
export const STAFF_PRESETS = ["content-editor", "content-publisher"];
export const INSTALL_PRESETS = ["install-administrator"];
export const SEPARATE_CAPABILITIES = ["scripts.approve", "privacy.manage", "records.purge", "dashboards.arrange"];

export function expandPreset(key: string) {
  return PRESETS[key] ? [...PRESETS[key]] : [key];
}

export function allCapabilities() {
  const caps = new Set<string>();
  for (const key of Object.keys(PRESETS)) for (const cap of PRESETS[key]) caps.add(cap);
  for (const cap of Object.values(ROLE_ADDS).flat()) caps.add(cap);
  for (const cap of SEPARATE_CAPABILITIES) caps.add(cap);
  return [...caps];
}

export function presetLabel(key: string) {
  const labels: Record<string, string> = {
    "customer-member": "Customer Member",
    "company-administrator": "Company Administrator",
    "content-editor": "Content Editor",
    "content-publisher": "Content Publisher",
    "install-administrator": "Install Administrator",
    "scripts.approve": "Approve scripts",
    "privacy.manage": "Manage privacy",
    "records.purge": "Purge records",
    "dashboards.arrange": "Arrange dashboards",
  };
  return labels[key] || key;
}
