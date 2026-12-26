"use client";

import { useState } from "react";
import { usePathname } from "next/navigation";
import { archivePageFormAction, clonePageFormAction } from "@/app/admin/actions";
import { savePageAsTemplateAction } from "@/app/admin/templates/actions";
import { ConfirmAction } from "@/components/ConfirmAction";
import { DeletePageDialog } from "@/components/DeletePageDialog";
import { usePublishedPageTab, type PageTabMark } from "@/components/PageTabState";
import type { PageLinkUse } from "@/lib/page-link-label";

export type PageTabInitial = PageTabMark & { current: "view" | "edit" | "versions"; status: string; reasons: string[]; aliases: Array<{ id: string; path: string }> };

export function PageTabsLive({
  initial,
  canEdit,
  canPurge,
  canUnpublish,
  links,
}: {
  initial: PageTabInitial | null;
  canEdit: boolean;
  canPurge: boolean;
  canUnpublish: boolean;
  links: PageLinkUse[];
}) {
  const pathname = usePathname() || "";
  const published = usePublishedPageTab();
  const [deleting, setDeleting] = useState(false);
  const [savingTemplate, setSavingTemplate] = useState(false);
  if (!canEdit) return null;
  const editor = pathname.match(/^\/admin\/pages\/([0-9a-f-]{36})$/i);
  let page: PageTabInitial | null = null;
  if (editor) {
    const source = published?.id === editor[1] ? published : initial?.id === editor[1] ? initial : null;
    if (source) page = { ...source, status: initial?.id === source.id ? initial.status : "published", current: initial?.id === editor[1] ? initial.current : "edit", reasons: initial?.id === source.id ? initial.reasons : [], aliases: initial?.id === source.id ? initial.aliases : [] };
  } else if (!pathname.startsWith("/admin")) {
    page = initial;
  }
  if (!page) return null;
  const viewHref = page.homepage ? "/" : `/${page.slug}`;
  return (
    <div className="bar-page">
      <button type="button" className="bar-page-toggle" aria-label="Page menu" aria-expanded="false" aria-controls="page-menu">
        <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
          <path fill="currentColor" d="M6 2h9l5 5v15H6V2zm2 2v2h7V4H8zm0 6h8v2H8v-2zm0 4h8v2H8v-2z" />
        </svg>
      </button>
      <nav className="page-tabs" id="page-menu" aria-label="Page">
        <a aria-current={page.current === "view" ? "page" : undefined} href={viewHref}>View</a>
        <a aria-current={page.current === "edit" ? "page" : undefined} href={`/admin/pages/${page.id}`}>Edit</a>
        <button type="button" onClick={() => setSavingTemplate(true)}>Save as template</button>
        <form action={clonePageFormAction}>
          <input name="id" type="hidden" value={page.id} />
          <button type="submit">Clone</button>
        </form>
        <a aria-current={page.current === "versions" ? "page" : undefined} href={`/admin/pages/${page.id}?tab=versions`}>Versions</a>
        <ConfirmAction
          label="Archive"
          title="Archive this page?"
          message="Archive hides this page from the active list and removes the live copy."
          confirmLabel="Archive"
          action={archivePageFormAction}
        >
          <input name="id" type="hidden" value={page.id} />
        </ConfirmAction>
        {canPurge ? <button type="button" onClick={() => setDeleting(true)}>Delete</button> : null}
      </nav>
      {savingTemplate ? (
        <form action={savePageAsTemplateAction} className="modal-backdrop">
          <div className="modal" role="dialog" aria-modal="true" aria-labelledby="save-template-title">
            <h2 id="save-template-title">Save as template</h2>
            <p>This copies the saved page. The page itself stays as it is.</p>
            <input name="id" type="hidden" value={page.id} />
            <label htmlFor="template-name">Template name</label>
            <input id="template-name" name="templateName" required />
            <p className="actions">
              <button type="button" className="secondary" onClick={() => setSavingTemplate(false)}>Cancel</button>
              <button type="submit">Save as template</button>
            </p>
          </div>
        </form>
      ) : null}
      {deleting && canPurge ? (
        <DeletePageDialog
          id={page.id}
          title="this page"
          status={page.status}
          links={page.id === initial?.id ? links : []}
          reasons={page.id === initial?.id ? initial.reasons : []}
          aliases={page.id === initial?.id ? initial.aliases : []}
          canUnpublish={canUnpublish}
          returnTo="/admin/pages"
          onClose={() => setDeleting(false)}
        />
      ) : null}
    </div>
  );
}
