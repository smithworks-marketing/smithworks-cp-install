"use client";

import { useMemo, useState } from "react";
import { EditorDialog } from "@/components/EditorDialog";
import { TableClip } from "@/components/TableClip";
import type { AliasPageChoice } from "@/lib/alias-list";
import { missDateWindow, missMatchesWindow } from "@/lib/missed-path";

type MissRow = { path: string; hits: number; seen: string; lastSeen: string };
type Sort = "path" | "hits" | "lastSeen";
type Direction = "asc" | "desc";
type DateChoice = "any" | "30" | "90" | "custom";

const DATE_CHOICES: Array<[DateChoice, string]> = [
  ["any", "Any time"],
  ["30", "Last 30 days"],
  ["90", "Last 90 days"],
  ["custom", "Custom"],
];

export function MissedPaths({
  rows,
  pages,
  action,
  now,
  zone,
}: {
  rows: MissRow[];
  pages: AliasPageChoice[];
  action: (form: FormData) => void | Promise<void>;
  now: string;
  zone: string;
}) {
  const [query, setQuery] = useState("");
  const [dates, setDates] = useState<DateChoice>("any");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [sort, setSort] = useState<Sort>("lastSeen");
  const [direction, setDirection] = useState<Direction>("desc");
  const [path, setPath] = useState("");
  const needle = query.trim().toLowerCase();
  const period = missDateWindow(dates, from, to, now);
  const dated = useMemo(() => {
    if (period.kind === "invalid") return [];
    return rows.filter((row) => missMatchesWindow(row.lastSeen, period, zone));
  }, [rows, period, zone]);
  const visible = useMemo(() => {
    const matched = dated.filter((row) => !needle || row.path.toLowerCase().includes(needle));
    const factor = direction === "asc" ? 1 : -1;
    return matched.sort((a, b) => {
      if (sort === "hits") return (a.hits - b.hits) * factor;
      const left = a[sort].toLowerCase();
      const right = b[sort].toLowerCase();
      return left < right ? -factor : left > right ? factor : 0;
    });
  }, [dated, needle, sort, direction]);

  function chooseSort(next: Sort) {
    if (sort === next) {
      setDirection(direction === "asc" ? "desc" : "asc");
      return;
    }
    setSort(next);
    setDirection(next === "path" ? "asc" : "desc");
  }

  return (
    <>
      <form className="panel" onSubmit={(event) => event.preventDefault()}>
        <label htmlFor="miss-search">Search</label>
        <input id="miss-search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Address" />
        <div className="miss-dates" role="group" aria-label="Dates">
          {DATE_CHOICES.map(([choice, label]) => (
            <button type="button" key={choice} aria-pressed={dates === choice} onClick={() => setDates(choice)}>{label}</button>
          ))}
        </div>
        {dates === "custom" ? (
          <div className="miss-custom">
            <div>
              <label htmlFor="miss-from">Start</label>
              <input id="miss-from" type="date" value={from} onChange={(event) => setFrom(event.target.value)} />
            </div>
            <div>
              <label htmlFor="miss-to">End</label>
              <input id="miss-to" type="date" value={to} onChange={(event) => setTo(event.target.value)} />
            </div>
          </div>
        ) : null}
      </form>
      {visible.length ? (
        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <SortHeader label="Address" column="path" sort={sort} direction={direction} onSort={chooseSort} />
                <SortHeader label="Hits" column="hits" sort={sort} direction={direction} onSort={chooseSort} />
                <SortHeader label="Last seen" column="lastSeen" sort={sort} direction={direction} onSort={chooseSort} />
                <th><span className="sr">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {visible.map((row) => (
                <tr key={row.path}>
                  <td><TableClip text={row.path} cap /></td>
                  <td>{row.hits}</td>
                  <td>{row.seen}</td>
                  <td>
                    <div className="table-actions">
                      {pages.length ? <button type="button" onClick={() => setPath(row.path)}>Add alias</button> : null}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : <p>{period.kind === "invalid" ? "The start date is after the end date." : dated.length ? "No addresses match that search." : rows.length ? "No addresses were last seen in that period." : "No missed addresses."}</p>}
      {rows.length && !pages.length ? <p>Publish a page before sending an address to one.</p> : null}
      {path ? (
        <EditorDialog title="Add alias" onClose={() => setPath("")}>
          <p>Send {path} to a published page.</p>
          <form action={action}>
            <input name="path" type="hidden" value={path} />
            <label htmlFor="pageId">Page</label>
            <select id="pageId" name="pageId" defaultValue={pages[0]?.id || ""} required>
              {pages.map((page) => (
                <option key={page.id} value={page.id}>{page.title} ({page.address})</option>
              ))}
            </select>
            <label htmlFor="redirectStatus">Redirect</label>
            <select id="redirectStatus" name="redirectStatus" defaultValue="301">
              <option value="301">301 Permanent</option>
              <option value="302">302 Temporary</option>
            </select>
            <p className="actions">
              <button type="button" className="dialog-secondary" onClick={() => setPath("")}>Cancel</button>
              <button type="submit" className="dialog-primary">Add alias</button>
            </p>
          </form>
        </EditorDialog>
      ) : null}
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
