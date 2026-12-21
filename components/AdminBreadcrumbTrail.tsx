"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { loadAdminCrumbs } from "@/app/admin/crumb-actions";
import { showsAdminCrumbs, type AdminCrumbView } from "@/lib/admin-crumb-view";

export function AdminBreadcrumbTrail({ initialPath, initialCrumbs }: { initialPath: string; initialCrumbs: AdminCrumbView[] }) {
  const pathname = usePathname() || "";
  const [override, setOverride] = useState<{ path: string; crumbs: AdminCrumbView[] } | null>(null);
  useEffect(() => {
    if (!showsAdminCrumbs(pathname) || pathname === initialPath) return;
    if (override?.path === pathname) return;
    let cancel = false;
    loadAdminCrumbs(pathname).then((crumbs) => {
      if (!cancel) setOverride({ path: pathname, crumbs });
    });
    return () => {
      cancel = true;
    };
  }, [pathname, initialPath, override]);
  if (!showsAdminCrumbs(pathname)) return null;
  const crumbs = override?.path === pathname ? override.crumbs : pathname === initialPath ? initialCrumbs : null;
  return (
    <nav className="admin-crumbs" aria-label="Breadcrumb" aria-busy={crumbs ? undefined : true}>
      {crumbs?.length ? (
        <ol>
          {crumbs.map((crumb, index) => {
            const last = index === crumbs.length - 1;
            return (
              <li key={`${crumb.label}-${index}`}>
                {!last && crumb.href ? <Link href={crumb.href}>{crumb.label}</Link> : <span aria-current={last ? "page" : undefined}>{crumb.label}</span>}
              </li>
            );
          })}
        </ol>
      ) : null}
    </nav>
  );
}
