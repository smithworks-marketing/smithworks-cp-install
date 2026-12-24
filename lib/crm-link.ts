export type CrmSearchRow = {
  id: string;
  email: string;
  name: string;
  company: string;
  city: string;
  jobTitle: string;
  lists: string[];
};

export function filterContacts(rows: CrmSearchRow[], input: { q: string; list: string }) {
  const q = input.q.trim().toLowerCase();
  return rows.filter((row) => {
    if (input.list && !row.lists.includes(input.list)) return false;
    if (!q) return true;
    return [row.name, row.email, row.company, row.city, row.jobTitle].join("\n").toLowerCase().includes(q);
  });
}

export function crmHref(input: { id?: string; q?: string; list?: string; tab?: string; fresh?: boolean; error?: string; saved?: string } = {}) {
  const params = new URLSearchParams();
  if (input.q) params.set("q", input.q);
  if (input.list) params.set("list", input.list);
  if (input.tab === "activity") params.set("tab", "activity");
  if (input.fresh) params.set("new", "1");
  else if (input.id) params.set("id", input.id);
  if (input.error) params.set("error", input.error);
  if (input.saved) params.set("saved", input.saved);
  const query = params.toString();
  return query ? `/admin/crm?${query}` : "/admin/crm";
}
