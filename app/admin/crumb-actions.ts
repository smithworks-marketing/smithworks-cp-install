"use server";

import { resolveAdminCrumbs } from "@/lib/admin-crumb-labels";
import { showsAdminCrumbs, type AdminCrumbView } from "@/lib/admin-crumb-view";
import { requirePerson, requireStaff } from "@/lib/session";

export async function loadAdminCrumbs(pathname: string): Promise<AdminCrumbView[]> {
  const path = pathname.split("?")[0] || "/";
  if (!showsAdminCrumbs(path)) return [];
  if (path.startsWith("/admin")) await requireStaff();
  else await requirePerson();
  return resolveAdminCrumbs(path);
}
