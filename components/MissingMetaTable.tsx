"use client";

import { useMemo, useState } from "react";
import { DescriptionAssist } from "@/components/DescriptionAssist";

type Row = { id: string; title: string; kind: string };
type Column = "title" | "kind";
type Direction = "asc" | "desc";

function SortHeader({ label, column, sort, direction, onSort }: { label: string; column: Column; sort: Column; direction: Direction; onSort: (column: Column) => void }) {
  const active = sort === column;
  return (
    <th aria-sort={active ? (direction === "asc" ? "ascending" : "descending") : "none"}>
      <button type="button" className="sort-button" onClick={() => onSort(column)}>{label}</button>
    </th>
  );
}

export function MissingMetaTable({ rows, ready }: { rows: Row[]; ready: boolean }) {
  const [sort, setSort] = useState<Column>("title");
  const [direction, setDirection] = useState<Direction>("asc");
  const ordered = useMemo(() => {
    const factor = direction === "asc" ? 1 : -1;
    return [...rows].sort((left, right) => left[sort].localeCompare(right[sort], "en", { sensitivity: "base" }) * factor);
  }, [rows, sort, direction]);

  function chooseSort(column: Column) {
    if (sort === column) {
      setDirection(direction === "asc" ? "desc" : "asc");
      return;
    }
    setSort(column);
    setDirection("asc");
  }

  if (!rows.length) return <p>Every page has a meta description.</p>;
  return (
    <div className="table-scroll">
      <table className="data-table">
        <thead>
          <tr>
            <SortHeader label="Page" column="title" sort={sort} direction={direction} onSort={chooseSort} />
            <SortHeader label="Content type" column="kind" sort={sort} direction={direction} onSort={chooseSort} />
            <th></th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {ordered.map((row) => (
            <tr key={row.id}>
              <td>{row.title}</td>
              <td>{row.kind}</td>
              <td><a href={`/admin/pages/${row.id}`}>Open</a></td>
              <td>{ready ? <DescriptionAssist pageId={row.id} field="meta" commit="meta" label="Generate" /> : null}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
