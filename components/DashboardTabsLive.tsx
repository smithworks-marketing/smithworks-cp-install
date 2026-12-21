"use client";

import { cloneDashboardAction, deleteDashboardAction } from "@/app/admin/dashboards/actions";
import { ConfirmAction } from "@/components/ConfirmAction";

export function DashboardTabsLive({ id, title, current, viewHref }: { id: string; title: string; current: "view" | "edit"; viewHref: string }) {
  return (
    <div className="bar-page">
      <button type="button" className="bar-page-toggle" aria-label="Dashboard menu" aria-expanded="false" aria-controls="dashboard-menu">
        <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
          <path fill="currentColor" d="M4 4h7v7H4V4zm9 0h7v7h-7V4zM4 13h7v7H4v-7zm9 0h7v7h-7v-7z" />
        </svg>
      </button>
      <nav className="page-tabs" id="dashboard-menu" aria-label="Dashboard">
        <a aria-current={current === "view" ? "page" : undefined} href={viewHref}>View</a>
        <a aria-current={current === "edit" ? "page" : undefined} href={`/admin/dashboards/${id}`}>Edit</a>
        <form action={cloneDashboardAction}>
          <input name="id" type="hidden" value={id} />
          <button type="submit">Clone</button>
        </form>
        <ConfirmAction label="Delete" title="Delete this dashboard?" message={`Delete ${title}? This removes the dashboard and any personal arrangements.`} confirmLabel="Delete" action={deleteDashboardAction}>
          <input name="id" type="hidden" value={id} />
        </ConfirmAction>
      </nav>
    </div>
  );
}
