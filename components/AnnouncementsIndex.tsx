"use client";

import { useMemo, useState } from "react";
import { TableDeleteConfirm, TableIcon } from "@/components/TableIcon";
import { deleteAnnouncementAction } from "@/app/admin/announcements/actions";

export type AnnouncementListRow = {
  id: string;
  title: string;
  summary: string;
  surface: string;
  published: string;
  publishedSort: string;
  starts: string;
  startsSort: string;
  ends: string;
  endsSort: string;
};

type Sort = "title" | "surface" | "published" | "starts" | "ends";
type Direction = "asc" | "desc";

export function AnnouncementsIndex({ rows, error }: { rows: AnnouncementListRow[]; error?: string }) {
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<Sort>("published");
  const [direction, setDirection] = useState<Direction>("desc");
  const needle = query.trim().toLowerCase();
  const visible = useMemo(() => {
    const found = rows.filter((row) => {
      if (!needle) return true;
      return [row.title, row.summary, row.surface].join(" ").toLowerCase().includes(needle);
    });
    const factor = direction === "asc" ? 1 : -1;
    return found.sort((a, b) => {
      const left = sort === "published" ? a.publishedSort : sort === "starts" ? a.startsSort : sort === "ends" ? a.endsSort : a[sort].toLowerCase();
      const right = sort === "published" ? b.publishedSort : sort === "starts" ? b.startsSort : sort === "ends" ? b.endsSort : b[sort].toLowerCase();
      return left < right ? -factor : left > right ? factor : 0;
    });
  }, [rows, needle, sort, direction]);

  function chooseSort(next: Sort) {
    if (sort === next) {
      setDirection(direction === "asc" ? "desc" : "asc");
      return;
    }
    setSort(next);
    setDirection(next === "title" || next === "surface" ? "asc" : "desc");
  }

  return (
    <>
      {error ? <p className="error">{error}</p> : null}
      <p><a className="button" href="/admin/announcements/new">New announcement</a></p>
      <form className="panel" onSubmit={(event) => event.preventDefault()}>
        <label htmlFor="announcement-search">Search</label>
        <input id="announcement-search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Title, summary, or surface" />
      </form>
      {visible.length ? (
        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <SortHeader label="Title" column="title" sort={sort} direction={direction} onSort={chooseSort} />
                <SortHeader label="Surface" column="surface" sort={sort} direction={direction} onSort={chooseSort} />
                <SortHeader label="Published" column="published" sort={sort} direction={direction} onSort={chooseSort} />
                <SortHeader label="Starts" column="starts" sort={sort} direction={direction} onSort={chooseSort} />
                <SortHeader label="Ends" column="ends" sort={sort} direction={direction} onSort={chooseSort} />
                <th><span className="sr">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {visible.map((row) => (
                <tr key={row.id}>
                  <td>{row.title}</td>
                  <td>{row.surface}</td>
                  <td>{row.published}</td>
                  <td>{row.starts}</td>
                  <td>{row.ends}</td>
                  <td>
                    <div className="table-actions">
                      <TableIcon kind="edit" label={`Edit ${row.title}`} href={`/admin/announcements/${row.id}`} />
                      <TableDeleteConfirm label={`Delete ${row.title}`} title="Delete announcement" message={`Delete ${row.title}? The banner and the panel both lose it.`} action={deleteAnnouncementAction}>
                        <input type="hidden" name="id" value={row.id} />
                      </TableDeleteConfirm>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : <p>{rows.length ? "No announcements match that search." : "No announcements yet."}</p>}
    </>
  );
}

function SortHeader({ label, column, sort, direction, onSort }: { label: string; column: Sort; sort: Sort; direction: Direction; onSort: (column: Sort) => void }) {
  const active = sort === column;
  return (
    <th aria-sort={active ? (direction === "asc" ? "ascending" : "descending") : "none"}>
      <button type="button" className="sort-button" onClick={() => onSort(column)}>{label}</button>
    </th>
  );
}
