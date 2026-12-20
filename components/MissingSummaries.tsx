"use client";

import { useMemo, useState } from "react";
import { saveSummaryTextChoiceAction } from "@/app/admin/pages/description-actions";
import { DescriptionAssist } from "@/components/DescriptionAssist";
import type { MissingSummary } from "@/lib/missing-descriptions";
import type { SummaryOption } from "@/lib/page-summary";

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

function groups(options: SummaryOption[]) {
  const rows: Array<{ group: string; options: SummaryOption[] }> = [];
  for (const option of options) {
    const last = rows[rows.length - 1];
    if (last?.group === option.group) last.options.push(option);
    else rows.push({ group: option.group, options: [option] });
  }
  return rows;
}

function SummaryRow({ row, ready }: { row: MissingSummary; ready: boolean }) {
  const [choice, setChoice] = useState(row.choice);
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);
  const known = choice === "custom" || choice === "meta" || row.options.some((option) => option.value === choice);

  async function change(value: string) {
    const previous = choice;
    setChoice(value);
    setPending(true);
    setMessage("");
    const result = await saveSummaryTextChoiceAction(row.id, value);
    setPending(false);
    if (!result.ok) {
      setChoice(previous);
      setMessage(result.message);
    }
  }

  return (
    <tr>
      <td>{row.title}</td>
      <td>{row.kind}</td>
      <td>
        <select aria-label={`Summary text for ${row.title}`} value={choice} disabled={pending} onChange={(event) => void change(event.target.value)}>
          <option value="custom">Your summary text</option>
          <option value="meta">Meta description</option>
          {known ? null : <option value={choice}>That field is no longer on this page</option>}
          {groups(row.options).map((group, index) => (
            <optgroup key={`${group.group}-${index}`} label={group.group}>
              {group.options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
            </optgroup>
          ))}
        </select>
        {message ? <p className="error">{message}</p> : null}
      </td>
      <td><a href={`/admin/pages/${row.id}`}>Open</a></td>
      <td>{ready && choice === "custom" ? <DescriptionAssist pageId={row.id} field="summary" commit="summary" label="Generate" /> : null}</td>
    </tr>
  );
}

export function MissingSummaries({ rows, ready }: { rows: MissingSummary[]; ready: boolean }) {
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

  if (!rows.length) return <p>Every page has summary text.</p>;
  return (
    <div className="table-scroll">
      <table className="data-table">
        <thead>
          <tr>
            <SortHeader label="Page" column="title" sort={sort} direction={direction} onSort={chooseSort} />
            <SortHeader label="Content type" column="kind" sort={sort} direction={direction} onSort={chooseSort} />
            <th>Summary text</th>
            <th></th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {ordered.map((row) => <SummaryRow key={row.id} row={row} ready={ready} />)}
        </tbody>
      </table>
    </div>
  );
}
