import { headers } from "next/headers";
import { AdminBreadcrumbTrail } from "@/components/AdminBreadcrumbTrail";
import { resolveAdminCrumbs } from "@/lib/admin-crumb-labels";
import { showsAdminCrumbs } from "@/lib/admin-crumb-view";

export async function AdminBreadcrumbs() {
  const pathname = (await headers()).get("x-pathname") || "";
  if (!showsAdminCrumbs(pathname)) return null;
  const crumbs = await resolveAdminCrumbs(pathname);
  if (!crumbs.length) return null;
  return <AdminBreadcrumbTrail initialPath={pathname} initialCrumbs={crumbs} />;
}
