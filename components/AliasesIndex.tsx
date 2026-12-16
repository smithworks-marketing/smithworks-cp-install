"use client";

import { useMemo, useState } from "react";
import { TableClip } from "@/components/TableClip";
import { TableDeleteConfirm, TableIcon } from "@/components/TableIcon";
import { removeAliasAdminFormAction } from "@/app/admin/actions";
import type { AliasListRow } from "@/lib/alias-list";

export type { AliasListRow };

type AliasSort = "path" | "destination" | "redirect";
type Direction = "asc" | "desc";

export function AliasesIndex({ aliases }: { aliases: AliasListRow[] }) {
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<AliasSort>("path");
  const [direction, setDirection] = useState<Direction>("asc");
  const needle = query.trim().toLowerCase();
  const visible = useMemo(() => {
    const rows = aliases.filter((alias) => {
      if (!needle) return true;
      return [alias.path, alias.destination, alias.redirect].join(" ").toLowerCase().includes(needle);
    });
    const factor = direction === "asc" ? 1 : -1;
    return rows.sort((a, b) => {
      if (sort === "redirect") return (a.redirectStatus - b.redirectStatus) * factor;
      const left = a[sort].toLowerCase();
      const right = b[sort].toLowerCase();
      return left < right ? -factor : left > right ? factor : 0;
    });
  }, [aliases, needle, sort, direction]);

  function chooseSort(next: AliasSort) {
    if (sort === next) {
      setDirection(direction === "asc" ? "desc" : "asc");
      return;
    }
    setSort(next);
    setDirection("asc");
  }

  return (
    <>
      <form className="panel" onSubmit={(event) => event.preventDefault()}>
        <label htmlFor="alias-search">Search</label>
        <input id="alias-search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Path, destination, or redirect" />
      </form>
      {visible.length ? (
        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <SortHeader label="Path" column="path" sort={sort} direction={direction} onSort={chooseSort} />
                <SortHeader label="Destination" column="destination" sort={sort} direction={direction} onSort={chooseSort} />
                <SortHeader label="Redirect" column="redirect" sort={sort} direction={direction} onSort={chooseSort} />
                <th><span className="sr">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {visible.map((alias) => (
                <tr key={alias.id}>
                  <td><TableClip text={alias.path} href={alias.path} cap /></td>
                  <td><TableClip text={alias.destination} href={alias.destinationHref || undefined} cap /></td>
                  <td>{alias.redirect}</td>
                  <td>
                    <div className="table-actions">
                      <TableIcon kind="edit" label={`Edit ${alias.path}`} href={`/admin/pages/aliases/${alias.id}`} />
                      <TableDeleteConfirm label={`Delete ${alias.path}`} title="Delete this alias?" message={`Delete ${alias.path}? The page stays.`} action={removeAliasAdminFormAction}>
                        <input name="aliasId" type="hidden" value={alias.id} />
                      </TableDeleteConfirm>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : <p>{aliases.length ? "No aliases match that search." : "No aliases yet."}</p>}
    </>
  );
}

function SortHeader({ label, column, sort, direction, onSort }: { label: string; column: AliasSort; sort: AliasSort; direction: Direction; onSort: (column: AliasSort) => void }) {
  const active = sort === column;
  return (
    <th aria-sort={active ? (direction === "asc" ? "ascending" : "descending") : "none"}>
      <button type="button" className="sort-button" onClick={() => onSort(column)}>{label}</button>
    </th>
  );
}
