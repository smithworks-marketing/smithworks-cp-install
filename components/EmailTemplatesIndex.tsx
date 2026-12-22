"use client";

import { useMemo, useState } from "react";
import { archiveEmailTemplateAction, createEmailTemplateAction, deleteEmailTemplateAction } from "@/app/admin/emails/actions";
import { EditorDialog } from "@/components/EditorDialog";
import { TableIcon } from "@/components/TableIcon";

type EmailTemplateRow = {
  id: string;
  title: string;
  modules: number;
  status: string;
};

type TemplateSort = "title" | "modules" | "status";
type Direction = "asc" | "desc";

export function EmailTemplatesIndex({ templates, error }: { templates: EmailTemplateRow[]; error?: string }) {
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<TemplateSort>("title");
  const [direction, setDirection] = useState<Direction>("asc");
  const [ask, setAsk] = useState<{ id: string; mode: "archive" | "delete" } | null>(null);
  const needle = query.trim().toLowerCase();
  const visible = useMemo(() => {
    const rows = templates.filter((template) => {
      if (!needle) return true;
      return [template.title, String(template.modules), template.status].join(" ").toLowerCase().includes(needle);
    });
    const factor = direction === "asc" ? 1 : -1;
    return rows.sort((a, b) => {
      if (sort === "modules") return (a.modules - b.modules) * factor;
      const left = a[sort].toLowerCase();
      const right = b[sort].toLowerCase();
      return left < right ? -factor : left > right ? factor : 0;
    });
  }, [templates, needle, sort, direction]);
  const chosen = templates.find((template) => template.id === ask?.id);

  function chooseSort(next: TemplateSort) {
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
      <form action={createEmailTemplateAction}><p><button type="submit">New template</button></p></form>
      <form className="panel" onSubmit={(event) => event.preventDefault()}>
        <label htmlFor="email-template-search">Search</label>
        <input id="email-template-search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Name or status" />
      </form>
      {visible.length ? (
        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <SortHeader label="Name" column="title" sort={sort} direction={direction} onSort={chooseSort} />
                <SortHeader label="Modules" column="modules" sort={sort} direction={direction} onSort={chooseSort} />
                <SortHeader label="Status" column="status" sort={sort} direction={direction} onSort={chooseSort} />
                <th><span className="sr">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {visible.map((template) => (
                <tr key={template.id}>
                  <td>{template.title}</td>
                  <td>{template.modules}</td>
                  <td>{template.status}</td>
                  <td>
                    <div className="table-actions">
                      <TableIcon kind="edit" label={`Edit ${template.title}`} href={`/admin/templates/email/${template.id}`} />
                      <TableIcon kind="archive" label={`Archive ${template.title}`} onClick={() => setAsk({ id: template.id, mode: "archive" })} />
                      <TableIcon kind="delete" label={`Delete ${template.title}`} onClick={() => setAsk({ id: template.id, mode: "delete" })} />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : <p>{templates.length ? "No templates match that search." : "No templates yet."}</p>}
      {chosen && ask ? (
        <EditorDialog title={ask.mode === "archive" ? "Archive this template?" : "Delete this template?"} onClose={() => setAsk(null)}>
          <p>{ask.mode === "archive" ? `Archive ${chosen.title}? It leaves this list. Emails keep the copy they already have.` : `Delete ${chosen.title}? Emails keep the copy they already have.`}</p>
          <form action={ask.mode === "archive" ? archiveEmailTemplateAction : deleteEmailTemplateAction} className="actions">
            <input name="id" type="hidden" value={chosen.id} />
            <button type="button" className="dialog-secondary" onClick={() => setAsk(null)}>Cancel</button>
            <button type="submit" className="dialog-primary">{ask.mode === "archive" ? "Archive" : "Delete"}</button>
          </form>
        </EditorDialog>
      ) : null}
    </>
  );
}

function SortHeader({ label, column, sort, direction, onSort }: { label: string; column: TemplateSort; sort: TemplateSort; direction: Direction; onSort: (column: TemplateSort) => void }) {
  const active = sort === column;
  return (
    <th aria-sort={active ? (direction === "asc" ? "ascending" : "descending") : "none"}>
      <button type="button" className="sort-button" onClick={() => onSort(column)}>{label}</button>
    </th>
  );
}
