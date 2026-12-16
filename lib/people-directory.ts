export type DirectoryPerson = {
  id: string;
  kind: "person" | "invite";
  name: string;
  email: string;
  accountStatus: "active" | "deactivated" | "invited";
  organizationIds: string[];
  organizationNames: string[];
  groupIds: string[];
  groupNames: string[];
  roleKey: string;
  roleName: string;
  inviteStatus: "none" | "pending" | "accepted" | "expired";
  createdAt: string;
};

export type DirectoryFilters = {
  q?: string;
  status?: string;
  organization?: string;
  group?: string;
  invite?: string;
};

export function filterPersonDirectory(rows: DirectoryPerson[], filters: DirectoryFilters) {
  const q = (filters.q || "").trim().toLowerCase();
  return rows.filter((row) => {
    if (q && !`${row.name} ${row.email}`.toLowerCase().includes(q)) return false;
    if (filters.status && filters.status !== "any" && row.accountStatus !== filters.status) return false;
    if (filters.organization === "none" && row.organizationIds.length > 0) return false;
    if (filters.organization && filters.organization !== "any" && filters.organization !== "none" && !row.organizationIds.includes(filters.organization)) return false;
    if (filters.group && filters.group !== "any" && !row.groupIds.includes(filters.group)) return false;
    if (filters.invite && filters.invite !== "any" && row.inviteStatus !== filters.invite) return false;
    return true;
  });
}

export function peopleListHref(filters: DirectoryFilters, page = 1) {
  const params = new URLSearchParams();
  if (filters.q) params.set("q", filters.q);
  if (filters.status && filters.status !== "any") params.set("status", filters.status);
  if (filters.organization && filters.organization !== "any") params.set("organization", filters.organization);
  if (filters.group && filters.group !== "any") params.set("group", filters.group);
  if (filters.invite && filters.invite !== "any") params.set("invite", filters.invite);
  if (page > 1) params.set("page", String(page));
  const query = params.toString();
  return query ? `/admin/people/list?${query}` : "/admin/people/list";
}
