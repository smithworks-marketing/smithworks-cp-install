"use client";

import { useMemo, useState } from "react";
import { TableClip } from "@/components/TableClip";
import { TableIcon } from "@/components/TableIcon";

export type ExtensionRow = {
  id: string;
  name: string;
  summary: string;
  status: string;
  requiredBy: string;
  category: string;
  update: boolean;
};

type Sort = "name" | "summary" | "status" | "category" | "requiredBy";
type Direction = "asc" | "desc";

export function ExtensionsIndex({ rows }: { rows: ExtensionRow[] }) {
  const [sort, setSort] = useState<Sort>("name");
  const [direction, setDirection] = useState<Direction>("asc");
  const visible = useMemo(() => {
    const factor = direction === "asc" ? 1 : -1;
    return [...rows].sort((a, b) => compare(a[sort], b[sort]) * factor);
  }, [rows, sort, direction]);

  function chooseSort(next: Sort) {
    if (sort === next) {
      setDirection(direction === "asc" ? "desc" : "asc");
      return;
    }
    setSort(next);
    setDirection("asc");
  }

  return (
    <div className="table-scroll"><table className="data-table">
      <thead>
        <tr>
          <SortHeader label="Name" column="name" sort={sort} direction={direction} onSort={chooseSort} />
          <SortHeader label="Category" column="category" sort={sort} direction={direction} onSort={chooseSort} />
          <SortHeader label="Summary" column="summary" sort={sort} direction={direction} onSort={chooseSort} />
          <SortHeader label="Status" column="status" sort={sort} direction={direction} onSort={chooseSort} />
          <SortHeader label="Required by" column="requiredBy" sort={sort} direction={direction} onSort={chooseSort} />
          <th></th>
        </tr>
      </thead>
      <tbody>
        {visible.length ? visible.map((extension) => (
          <tr key={extension.id}>
            <td>{extension.name}</td>
            <td>{extension.category}</td>
            <td><TableClip text={extension.summary} cap /></td>
            <td>{extension.update ? <a href="/admin/status">{extension.status}</a> : extension.status}</td>
            <td>{extension.requiredBy}</td>
            <td><div className="row-actions"><TableIcon kind="edit" label={`Edit ${extension.name}`} href={`/admin/extensions/${extension.id}`} /></div></td>
          </tr>
        )) : (
          <tr><td colSpan={6}>No extensions match.</td></tr>
        )}
      </tbody>
    </table></div>
  );
}

function compare(left: string, right: string) {
  const a = left === "—" ? "" : left;
  const b = right === "—" ? "" : right;
  return a.localeCompare(b, "en", { sensitivity: "base" });
}

function SortHeader({ label, column, sort, direction, onSort }: { label: string; column: Sort; sort: Sort; direction: Direction; onSort: (column: Sort) => void }) {
  const active = sort === column;
  return (
    <th aria-sort={active ? (direction === "asc" ? "ascending" : "descending") : "none"}>
      <button type="button" className="sort-button" onClick={() => onSort(column)}>{label}</button>
    </th>
  );
}
