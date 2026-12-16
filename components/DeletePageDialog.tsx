"use client";

import { purgePageFormAction, unpublishPageFormAction } from "@/app/admin/actions";
import { EditorDialog } from "@/components/EditorDialog";
import { pageLinkLabel, type PageLinkUse } from "@/lib/page-link-label";

export function DeletePageDialog({
  id,
  title,
  status,
  links,
  reasons,
  canUnpublish,
  returnTo,
  onClose,
}: {
  id: string;
  title: string;
  status: string;
  links: PageLinkUse[];
  reasons: string[];
  canUnpublish: boolean;
  returnTo: string;
  onClose: () => void;
}) {
  const blocked = reasons.length > 0;
  return (
    <EditorDialog title="Delete this page?" onClose={onClose}>
      <p>Delete {title}?</p>
      {links.length ? (
        <>
          <p>These choices select this page. A menu item that selects it is removed with the page.</p>
          <ul>
            {links.map((link) => <li key={`${link.place}-${link.label}`}>{pageLinkLabel(link)}</li>)}
          </ul>
        </>
      ) : <p>No page choice selects this page.</p>}
      {blocked ? (
        <>
          <p>This page cannot be deleted.</p>
          <ul>
            {reasons.map((reason) => <li key={reason}>{reason}</li>)}
          </ul>
        </>
      ) : status === "published" ? <p>This page is published. Delete removes the live page.</p> : null}
      <form className="actions">
        <button type="button" className="dialog-secondary" onClick={onClose}>Cancel</button>
        <input name="id" type="hidden" value={id} />
        <input name="returnTo" type="hidden" value={returnTo} />
        {status === "published" && canUnpublish ? <button formAction={unpublishPageFormAction} className="dialog-secondary" type="submit">Unpublish</button> : null}
        {blocked ? null : <button formAction={purgePageFormAction} className="dialog-primary" type="submit">Delete</button>}
      </form>
    </EditorDialog>
  );
}
