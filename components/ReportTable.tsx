"use client";

import { useState, useTransition, type ReactNode } from "react";
import { saveReportLayout } from "@/app/admin/analytics/actions";
import type { ReportLayout } from "@/lib/report-layout";
import { moveReportColumn } from "@/lib/report-layout";

export type ReportColumn<T> = {
  key: string;
  label: string;
  sort: (row: T) => string | number;
  cell: (row: T) => ReactNode;
};

export function ReportTable<T>({
  report,
  layout,
  rows,
  columns,
  empty,
  search = false,
  searchLabel = "",
  haystack,
  rowKey,
}: {
  report: string;
  layout: ReportLayout;
  rows: T[];
  columns: Array<ReportColumn<T>>;
  empty: string;
  search?: boolean;
  searchLabel?: string;
  haystack?: (row: T) => string;
  rowKey?: (row: T, index: number) => string;
}) {
  const [current, setCurrent] = useState(layout);
  const [query, setQuery] = useState("");
  const [, startTransition] = useTransition();
  const labels = new Map(columns.map((column) => [column.key, column.label]));
  const visibleKeys = current.order.filter((key) => !current.hidden.includes(key) && labels.has(key));
  const visibleColumns = visibleKeys.flatMap((key) => {
    const column = columns.find((item) => item.key === key);
    return column ? [column] : [];
  });
  const needle = query.trim().toLowerCase();
  const shown = rows.filter((row) => !needle || !haystack || haystack(row).toLowerCase().includes(needle));
  const sortColumn = visibleColumns.find((column) => column.key === current.sort) || visibleColumns[0];
  const factor = current.direction === "asc" ? 1 : -1;
  if (sortColumn) {
    shown.sort((a, b) => {
      const left = sortColumn.sort(a);
      const right = sortColumn.sort(b);
      if (typeof left === "number" && typeof right === "number") return (left - right) * factor;
      return String(left).toLowerCase() < String(right).toLowerCase() ? -factor : String(left).toLowerCase() > String(right).toLowerCase() ? factor : 0;
    });
  }

  function commit(next: ReportLayout) {
    setCurrent(next);
    startTransition(() => saveReportLayout(report, next));
  }

  function chooseSort(key: string) {
    const column = columns.find((item) => item.key === key);
    const sample = rows[0] && column ? column.sort(rows[0]) : "";
    const direction = current.sort === key ? (current.direction === "asc" ? "desc" : "asc") : typeof sample === "number" ? "desc" : "asc";
    commit({ ...current, sort: key, direction });
  }

  function toggle(key: string) {
    const hidden = new Set(current.hidden);
    if (hidden.has(key)) hidden.delete(key);
    else if (current.order.filter((item) => !hidden.has(item)).length > 1) hidden.add(key);
    commit({ ...current, hidden: [...hidden] });
  }

  return (
    <>
      <details className="report-columns">
        <summary>Columns</summary>
        <ol>
          {current.order.filter((key) => labels.has(key)).map((key) => (
            <li key={key}>
              <label><input type="checkbox" checked={!current.hidden.includes(key)} onChange={() => toggle(key)} /> {labels.get(key)}</label>
              <button type="button" className="secondary" onClick={() => commit({ ...current, order: moveReportColumn(current.order, key, -1) })}>Up</button>
              <button type="button" className="secondary" onClick={() => commit({ ...current, order: moveReportColumn(current.order, key, 1) })}>Down</button>
            </li>
          ))}
        </ol>
      </details>
      {search ? (
        <form className="panel" onSubmit={(event) => event.preventDefault()}>
          <label htmlFor={`${report}-search`}>Search</label>
          <input id={`${report}-search`} value={query} onChange={(event) => setQuery(event.target.value)} placeholder={searchLabel} />
        </form>
      ) : null}
      {shown.length && visibleColumns.length ? (
        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                {visibleColumns.map((column) => (
                  <th key={column.key} aria-sort={current.sort === column.key ? (current.direction === "asc" ? "ascending" : "descending") : "none"}>
                    <button type="button" className="sort-button" onClick={() => chooseSort(column.key)}>{column.label}</button>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {shown.map((row, index) => (
                <tr key={rowKey ? rowKey(row, index) : index}>
                  {visibleColumns.map((column) => <td key={column.key}>{column.cell(row)}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : <p>{rows.length && search ? "Nothing matches that search." : empty}</p>}
    </>
  );
}
