"use client";

import { useMemo, useState } from "react";
import { createDashboardAction, deleteDashboardAction } from "@/app/admin/dashboards/actions";
import { EditorDialog } from "@/components/EditorDialog";
import { TableIcon } from "@/components/TableIcon";

export type DashboardListRow = {
  id: string;
  title: string;
  panels: number;
  status: string;
  viewHref: string;
};

type DashboardSort = "title" | "panels" | "status";
type Direction = "asc" | "desc";

export function DashboardsIndex({ dashboards, error }: { dashboards: DashboardListRow[]; error?: string }) {
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<DashboardSort>("title");
  const [direction, setDirection] = useState<Direction>("asc");
  const [deleteId, setDeleteId] = useState("");
  const needle = query.trim().toLowerCase();
  const visible = useMemo(() => {
    const rows = dashboards.filter((dashboard) => {
      if (!needle) return true;
      return [dashboard.title, String(dashboard.panels), dashboard.status].join(" ").toLowerCase().includes(needle);
    });
    const factor = direction === "asc" ? 1 : -1;
    return rows.sort((a, b) => {
      if (sort === "panels") return (a.panels - b.panels) * factor;
      const left = a[sort].toLowerCase();
      const right = b[sort].toLowerCase();
      return left < right ? -factor : left > right ? factor : 0;
    });
  }, [dashboards, needle, sort, direction]);
  const removing = dashboards.find((dashboard) => dashboard.id === deleteId);

  function chooseSort(next: DashboardSort) {
    if (sort === next) {
      setDirection(direction === "asc" ? "desc" : "asc");
      return;
    }
    setSort(next);
    setDirection("asc");
  }

  return (
    <>
      {error ? <p className="error">{error}</p> : null}
      <form action={createDashboardAction}><p><button type="submit">New dashboard</button></p></form>
      <form className="panel" onSubmit={(event) => event.preventDefault()}>
        <label htmlFor="dashboard-search">Search</label>
        <input id="dashboard-search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Name or status" />
      </form>
      {visible.length ? (
        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <SortHeader label="Name" column="title" sort={sort} direction={direction} onSort={chooseSort} />
                <SortHeader label="Panels" column="panels" sort={sort} direction={direction} onSort={chooseSort} />
                <SortHeader label="Status" column="status" sort={sort} direction={direction} onSort={chooseSort} />
                <th><span className="sr">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {visible.map((dashboard) => (
                <tr key={dashboard.id}>
                  <td>{dashboard.viewHref ? <a href={dashboard.viewHref}>{dashboard.title}</a> : dashboard.title}</td>
                  <td>{dashboard.panels}</td>
                  <td>{dashboard.status}</td>
                  <td>
                    <div className="table-actions">
                      <TableIcon kind="edit" label={`Edit ${dashboard.title}`} href={`/admin/dashboards/${dashboard.id}`} />
                      <TableIcon kind="delete" label={`Delete ${dashboard.title}`} onClick={() => setDeleteId(dashboard.id)} />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : <p>{dashboards.length ? "No dashboards match that search." : "No dashboards yet. New dashboard is where an admin sets the signed-in home."}</p>}
      {removing ? (
        <EditorDialog title="Delete this dashboard?" onClose={() => setDeleteId("")}>
          <p>Delete {removing.title}? This removes the dashboard and any personal arrangements.</p>
          <form action={deleteDashboardAction} className="actions">
            <input name="id" type="hidden" value={removing.id} />
            <button type="button" className="dialog-secondary" onClick={() => setDeleteId("")}>Cancel</button>
            <button type="submit">Delete</button>
          </form>
        </EditorDialog>
      ) : null}
    </>
  );
}

function SortHeader({ label, column, sort, direction, onSort }: { label: string; column: DashboardSort; sort: DashboardSort; direction: Direction; onSort: (column: DashboardSort) => void }) {
  const active = sort === column;
  return (
    <th aria-sort={active ? direction === "asc" ? "ascending" : "descending" : "none"}>
      <button type="button" className="sort-button" onClick={() => onSort(column)}>{label}</button>
    </th>
  );
}
