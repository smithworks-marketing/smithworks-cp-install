"use client";

import { useMemo, useState } from "react";
import { DeletePageDialog } from "@/components/DeletePageDialog";
import { PageKindDialog } from "@/components/PageKindDialog";
import { PageStatusDialog } from "@/components/PageStatusDialog";
import { TableClip } from "@/components/TableClip";
import { TableIcon } from "@/components/TableIcon";
import type { PageLinkUse } from "@/lib/page-link-label";

export type PageListRow = {
  id: string;
  title: string;
  status: string;
  homepage: boolean;
  publishDate: string;
  publishTime: string;
  unpublishDate: string;
  unpublishTime: string;
  template: string;
  templateId: string;
  templateTitle: string;
  kind: string;
  kindTitle: string;
  nid: number;
  address: string;
  liveHref: string;
  aliases: string;
  aliasList: Array<{ id: string; path: string }>;
  tags: string;
  links: PageLinkUse[];
  reasons: string[];
};

type PageSort = "title" | "status" | "kindTitle" | "template" | "address";
type Direction = "asc" | "desc";

export function PagesIndex({
  pages,
  types,
  initialType = "",
  canEdit,
  canDelete,
  canUnpublish,
  error,
}: {
  pages: PageListRow[];
  types: Array<{ key: string; title: string; templateIds: string[] }>;
  initialType?: string;
  canEdit: boolean;
  canDelete: boolean;
  canUnpublish: boolean;
  error?: string;
}) {
  const [query, setQuery] = useState("");
  const [type, setType] = useState(initialType);
  const [sort, setSort] = useState<PageSort>("title");
  const [direction, setDirection] = useState<Direction>("asc");
  const [deleteId, setDeleteId] = useState("");
  const [statusId, setStatusId] = useState("");
  const [kindId, setKindId] = useState("");
  const needle = query.trim().toLowerCase();
  const visible = useMemo(() => {
    const rows = pages.filter((page) => {
      if (type && page.kind !== type) return false;
      if (!needle) return true;
      return [page.title, page.status, page.kindTitle, page.template, `node/${page.nid}`, page.address, page.aliases, page.tags].join(" ").toLowerCase().includes(needle);
    });
    const factor = direction === "asc" ? 1 : -1;
    return rows.sort((a, b) => {
      const left = a[sort].toLowerCase();
      const right = b[sort].toLowerCase();
      return left < right ? -factor : left > right ? factor : 0;
    });
  }, [pages, needle, type, sort, direction]);
  const removing = pages.find((page) => page.id === deleteId);
  const scheduling = pages.find((page) => page.id === statusId);
  const changing = pages.find((page) => page.id === kindId);

  function chooseSort(next: PageSort) {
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
      <p><a className="button" href="/admin/pages/new">New page</a></p>
      <form className="panel" onSubmit={(event) => event.preventDefault()}>
        <label htmlFor="page-type">Type</label>
        <select id="page-type" value={type} onChange={(event) => setType(event.target.value)}>
          <option value="">All</option>
          {types.map((item) => <option key={item.key} value={item.key}>{item.title}</option>)}
        </select>
        <label htmlFor="page-search">Search</label>
        <input id="page-search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Title, type, URL, alias, or tag" />
      </form>
      {visible.length ? (
        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <SortHeader label="Title" column="title" sort={sort} direction={direction} onSort={chooseSort} />
                <SortHeader label="Status" column="status" sort={sort} direction={direction} onSort={chooseSort} />
                <SortHeader label="Type" column="kindTitle" sort={sort} direction={direction} onSort={chooseSort} />
                <SortHeader label="Template" column="template" sort={sort} direction={direction} onSort={chooseSort} />
                <SortHeader label="Address" column="address" sort={sort} direction={direction} onSort={chooseSort} />
                <th><span className="sr">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {visible.map((page) => (
                <tr key={page.id}>
                  <td><TableClip text={page.title} href={page.liveHref || undefined} /></td>
                  <td>{canUnpublish && page.status !== "archived" ? <button type="button" className="status-link" aria-label={`${page.status === "published" ? "Unpublish" : "Publish"} ${page.title}`} onClick={() => setStatusId(page.id)}>{page.status}</button> : page.status}</td>
                  <td>{canEdit ? <button type="button" className="status-link" aria-label={`Change the type of ${page.title}`} onClick={() => setKindId(page.id)}>{page.kindTitle}</button> : page.kindTitle}</td>
                  <td>{page.template}</td>
                  <td><TableClip text={page.address} /></td>
                  <td>
                    <div className="table-actions">
                      <TableIcon kind="edit" label={`Edit ${page.title}`} href={`/admin/pages/${page.id}`} />
                      {canDelete ? <TableIcon kind="delete" label={`Delete ${page.title}`} onClick={() => setDeleteId(page.id)} /> : null}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : <p>{pages.length ? "No pages match that search." : "No pages yet."}</p>}
      {changing ? (
        <PageKindDialog
          id={changing.id}
          title={changing.title}
          kind={changing.kind}
          templateId={changing.templateId}
          templateTitle={changing.templateTitle}
          types={types}
          onClose={() => setKindId("")}
        />
      ) : null}
      {scheduling ? (
        <PageStatusDialog
          id={scheduling.id}
          title={scheduling.title}
          status={scheduling.status}
          homepage={scheduling.homepage}
          date={scheduling.status === "published" ? scheduling.unpublishDate : scheduling.publishDate}
          time={scheduling.status === "published" ? scheduling.unpublishTime : scheduling.publishTime}
          onClose={() => setStatusId("")}
        />
      ) : null}
      {removing ? (
        <DeletePageDialog
          id={removing.id}
          title={removing.title}
          status={removing.status}
          links={removing.links}
          reasons={removing.reasons}
          aliases={removing.aliasList}
          canUnpublish={canUnpublish}
          returnTo="/admin/pages"
          onClose={() => setDeleteId("")}
        />
      ) : null}
    </>
  );
}

function SortHeader({ label, column, sort, direction, onSort }: { label: string; column: PageSort; sort: PageSort; direction: Direction; onSort: (column: PageSort) => void }) {
  const active = sort === column;
  return (
    <th aria-sort={active ? (direction === "asc" ? "ascending" : "descending") : "none"}>
      <button type="button" className="sort-button" onClick={() => onSort(column)}>{label}</button>
    </th>
  );
}
