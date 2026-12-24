"use client";

import { useMemo, useState } from "react";
import { EditorDialog } from "@/components/EditorDialog";
import { TableIcon } from "@/components/TableIcon";
import { deleteFormAction, deleteSubmissionAction, formAction, retryNotificationAction } from "@/app/admin/actions";

export type FormListRow = {
  id: string;
  title: string;
  created: string;
  updated: string;
  createdSort: string;
  updatedSort: string;
  pages: Array<{ pageId: string; title: string; href: string; status: string }>;
};

export type SubmissionListRow = {
  id: string;
  formId: string;
  form: string;
  when: string;
  day: string;
  createdSort: string;
  first: string;
  last: string;
  email: string;
  delivery: string;
  retry: boolean;
};

type FormSort = "title" | "pages" | "created" | "updated";
type SubmissionSort = "when" | "form" | "first" | "last" | "email";
type Direction = "asc" | "desc";

export function FormsIndex({
  forms,
  submissions,
  zone,
  initialTab,
  error,
}: {
  forms: FormListRow[];
  submissions: SubmissionListRow[];
  zone: string;
  initialTab: "forms" | "submissions";
  error: string;
}) {
  const [tab, setTab] = useState(initialTab);
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<FormSort>("title");
  const [direction, setDirection] = useState<Direction>("asc");
  const [pagesFor, setPagesFor] = useState("");
  const [deleteFormId, setDeleteFormId] = useState("");
  const [submissionSort, setSubmissionSort] = useState<SubmissionSort>("when");
  const [submissionDirection, setSubmissionDirection] = useState<Direction>("desc");
  const [formFilter, setFormFilter] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [deleteSubmissionId, setDeleteSubmissionId] = useState("");
  const openPages = forms.find((form) => form.id === pagesFor) || null;
  const removingForm = forms.find((form) => form.id === deleteFormId) || null;
  const removingSubmission = submissions.find((row) => row.id === deleteSubmissionId) || null;
  const visibleForms = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const rows = forms.filter((form) => !needle || form.title.toLowerCase().includes(needle));
    const factor = direction === "asc" ? 1 : -1;
    return rows.sort((a, b) => {
      if (sort === "pages") return (a.pages.length - b.pages.length) * factor;
      if (sort === "created") return a.createdSort.localeCompare(b.createdSort) * factor;
      if (sort === "updated") return a.updatedSort.localeCompare(b.updatedSort) * factor;
      return a.title.localeCompare(b.title) * factor;
    });
  }, [forms, query, sort, direction]);
  const start = from && to && from > to ? to : from;
  const end = from && to && from > to ? from : to;
  const visibleSubmissions = useMemo(() => {
    const rows = submissions.filter((row) => {
      if (formFilter && row.formId !== formFilter) return false;
      if (start && row.day < start) return false;
      if (end && row.day > end) return false;
      return true;
    });
    const factor = submissionDirection === "asc" ? 1 : -1;
    const value = (row: SubmissionListRow) => {
      if (submissionSort === "when") return row.createdSort;
      if (submissionSort === "form") return row.form;
      if (submissionSort === "first") return row.first;
      if (submissionSort === "last") return row.last;
      return row.email;
    };
    return rows.sort((a, b) => value(a).localeCompare(value(b)) * factor);
  }, [submissions, formFilter, start, end, submissionSort, submissionDirection]);

  function chooseSubmissionSort(next: SubmissionSort) {
    if (submissionSort === next) {
      setSubmissionDirection(submissionDirection === "asc" ? "desc" : "asc");
      return;
    }
    setSubmissionSort(next);
    setSubmissionDirection(next === "when" ? "desc" : "asc");
  }

  function chooseSort(next: FormSort) {
    if (sort === next) {
      setDirection(direction === "asc" ? "desc" : "asc");
      return;
    }
    setSort(next);
    setDirection(next === "created" || next === "updated" ? "desc" : "asc");
  }

  return (
    <>
      <div className="admin-tabs" role="tablist" aria-label="Forms">
        <button type="button" role="tab" aria-selected={tab === "forms"} aria-current={tab === "forms" ? "page" : undefined} onClick={() => setTab("forms")}>Forms</button>
        <button type="button" role="tab" aria-selected={tab === "submissions"} aria-current={tab === "submissions" ? "page" : undefined} onClick={() => setTab("submissions")}>Submissions</button>
      </div>
      {error ? <p className="error">{error}</p> : null}
      {tab === "forms" ? (
        <>
          <form action={formAction} className="panel">
            <label htmlFor="title">Title</label>
            <input id="title" name="title" required />
            <p className="actions"><button type="submit">Create form</button></p>
          </form>
          <form className="panel" onSubmit={(event) => event.preventDefault()}>
            <label htmlFor="form-search">Search</label>
            <input id="form-search" className="forms-search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Form name" />
          </form>
          {visibleForms.length ? (
            <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <SortHeader label="Form name" column="title" sort={sort} direction={direction} onSort={chooseSort} />
                  <SortHeader label="Pages" column="pages" sort={sort} direction={direction} onSort={chooseSort} />
                  <SortHeader label="Date created" column="created" sort={sort} direction={direction} onSort={chooseSort} />
                  <SortHeader label="Date last updated" column="updated" sort={sort} direction={direction} onSort={chooseSort} />
                  <th><span className="sr">Actions</span></th>
                </tr>
              </thead>
              <tbody>
                {visibleForms.map((form) => (
                  <tr key={form.id}>
                    <td><a href={`/admin/forms/${form.id}`}>{form.title}</a></td>
                    <td><button type="button" className="count-button" onClick={() => setPagesFor(form.id)}>{form.pages.length}</button></td>
                    <td>{form.created}</td>
                    <td>{form.updated}</td>
                    <td>
                      <div className="table-actions">
                        <TableIcon kind="edit" label={`Edit ${form.title}`} href={`/admin/forms/${form.id}`} />
                        <TableIcon kind="delete" label={`Delete ${form.title}`} onClick={() => setDeleteFormId(form.id)} />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            </div>
          ) : <p>{forms.length ? "No forms match that name." : "No forms yet."}</p>}
        </>
      ) : (
        <>
          <p>Times use {zone}. <a href="/admin/settings/site">Site information</a>.</p>
          <div className="forms-filters">
            <div>
              <label htmlFor="submission-form">Form</label>
              <select id="submission-form" value={formFilter} onChange={(event) => setFormFilter(event.target.value)}>
                <option value="">All forms</option>
                {forms.map((form) => <option key={form.id} value={form.id}>{form.title}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="submission-from">From</label>
              <input id="submission-from" type="date" value={from} onChange={(event) => setFrom(event.target.value)} />
            </div>
            <div>
              <label htmlFor="submission-to">To</label>
              <input id="submission-to" type="date" value={to} onChange={(event) => setTo(event.target.value)} />
            </div>
          </div>
          {visibleSubmissions.length ? (
            <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <SortHeader label="Date" column="when" sort={submissionSort} direction={submissionDirection} onSort={chooseSubmissionSort} />
                  <SortHeader label="Form" column="form" sort={submissionSort} direction={submissionDirection} onSort={chooseSubmissionSort} />
                  <SortHeader label="First name" column="first" sort={submissionSort} direction={submissionDirection} onSort={chooseSubmissionSort} />
                  <SortHeader label="Last name" column="last" sort={submissionSort} direction={submissionDirection} onSort={chooseSubmissionSort} />
                  <SortHeader label="Email" column="email" sort={submissionSort} direction={submissionDirection} onSort={chooseSubmissionSort} />
                  <th>Email delivery</th>
                  <th><span className="sr">Actions</span></th>
                </tr>
              </thead>
              <tbody>
                {visibleSubmissions.map((row) => (
                  <tr key={row.id}>
                    <td>{row.when}</td>
                    <td><a href={`/admin/forms/${row.formId}`}>{row.form}</a></td>
                    <td>{row.first}</td>
                    <td>{row.last}</td>
                    <td>{row.email}</td>
                    <td>{row.delivery}</td>
                    <td>
                      <div className="table-actions">
                        {row.retry ? (
                          <form action={retryNotificationAction}>
                            <input type="hidden" name="id" value={row.id} />
                            <button type="submit">Retry</button>
                          </form>
                        ) : null}
                        <TableIcon kind="delete" label={`Delete submission from ${row.form}`} onClick={() => setDeleteSubmissionId(row.id)} />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            </div>
          ) : <p>{submissions.length ? "No submissions match those filters." : "No submissions yet."}</p>}
        </>
      )}
      {openPages ? (
        <EditorDialog title={openPages.title} onClose={() => setPagesFor("")}>
          {openPages.pages.length ? (
            <ul className="form-page-list">
              {openPages.pages.map((page) => (
                <li key={page.pageId}><a href={page.href}>{page.title}</a> <span>{page.status}</span></li>
              ))}
            </ul>
          ) : <p>This form is not on a page.</p>}
          <p className="actions"><button type="button" className="dialog-secondary" onClick={() => setPagesFor("")}>Close</button></p>
        </EditorDialog>
      ) : null}
      {removingForm ? (
        <EditorDialog title="Delete form" onClose={() => setDeleteFormId("")}>
          <p>Delete {removingForm.title}? Saved submissions for this form are deleted too. Pages that used it will no longer show it.</p>
          <form action={deleteFormAction} className="actions">
            <button type="button" className="dialog-secondary" onClick={() => setDeleteFormId("")}>Cancel</button>
            <input type="hidden" name="id" value={removingForm.id} />
            <button type="submit" className="dialog-primary">Delete</button>
          </form>
        </EditorDialog>
      ) : null}
      {removingSubmission ? (
        <EditorDialog title="Delete submission" onClose={() => setDeleteSubmissionId("")}>
          <p>Delete this submission from {removingSubmission.form}? This cannot be undone.</p>
          <form action={deleteSubmissionAction} className="actions">
            <button type="button" className="dialog-secondary" onClick={() => setDeleteSubmissionId("")}>Cancel</button>
            <input type="hidden" name="id" value={removingSubmission.id} />
            <button type="submit" className="dialog-primary">Delete</button>
          </form>
        </EditorDialog>
      ) : null}
    </>
  );
}

function SortHeader<T extends string>({ label, column, sort, direction, onSort }: { label: string; column: T; sort: T; direction: Direction; onSort: (column: T) => void }) {
  const active = sort === column;
  return (
    <th aria-sort={active ? (direction === "asc" ? "ascending" : "descending") : "none"}>
      <button type="button" className="sort-button" onClick={() => onSort(column)}>{label}</button>
    </th>
  );
}
