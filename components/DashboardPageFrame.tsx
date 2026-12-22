import type { CSSProperties, ReactNode } from "react";
import { dashboardPageStyle, type DashboardPage } from "@/lib/dashboard-page";

export function DashboardPageFrame({ page, children }: { page: DashboardPage; children: ReactNode }) {
  return (
    <div className={`dashboard-page-outer sw-width-${page.outer.width}`} style={dashboardPageStyle(page, "outer") as CSSProperties}>
      <div className={`dashboard-page-inner sw-width-${page.inner.width}`} style={dashboardPageStyle(page, "inner") as CSSProperties}>
        {children}
      </div>
    </div>
  );
}
