"use client";

import { clearPageAliasesFormAction, purgePageFormAction, unpublishPageFormAction } from "@/app/admin/actions";
import { EditorDialog } from "@/components/EditorDialog";
import { pageLinkLabel, type PageLinkUse } from "@/lib/page-link-label";

export function DeletePageDialog({
  id,
  title,
  status,
  links,
  reasons,
  aliases,
  canUnpublish,
  returnTo,
  onClose,
}: {
  id: string;
  title: string;
  status: string;
  links: PageLinkUse[];
  reasons: string[];
  aliases: Array<{ id: string; path: string }>;
  canUnpublish: boolean;
  returnTo: string;
  onClose: () => void;
}) {
  const other = reasons.filter((reason) => !reason.startsWith("This page has an alias"));
  const blocked = other.length > 0 || aliases.length > 0;
  const aliasOnly = aliases.length > 0 && other.length === 0;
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
      {aliases.length ? (
        <>
          <p>This page has {aliases.length === 1 ? "an alias" : "aliases"}. Open one to remove it.</p>
          <ul>
            {aliases.map((alias) => (
              <li key={alias.id}>
                <a href={`/admin/pages/aliases/${alias.id}`} target="_blank" rel="noopener noreferrer">{alias.path}</a>
              </li>
            ))}
          </ul>
          <p>{aliasOnly ? "Delete aliases removes every alias for this page, then deletes the page." : "Delete aliases removes every alias for this page."}</p>
        </>
      ) : null}
      {other.length ? (
        <>
          <p>This page cannot be deleted.</p>
          <ul>
            {other.map((reason) => <li key={reason}>{reason}</li>)}
          </ul>
        </>
      ) : status === "published" && !aliases.length ? <p>This page is published. Delete removes the live page.</p> : null}
      <form className="actions">
        <button type="button" className="dialog-secondary" onClick={onClose}>Cancel</button>
        <input name="id" type="hidden" value={id} />
        <input name="returnTo" type="hidden" value={returnTo} />
        {status === "published" && canUnpublish ? <button formAction={unpublishPageFormAction} className="dialog-secondary" type="submit">Unpublish</button> : null}
        {aliases.length ? <button formAction={clearPageAliasesFormAction} className="dialog-primary" type="submit">Delete aliases</button> : null}
        {blocked ? null : <button formAction={purgePageFormAction} className="dialog-primary" type="submit">Delete</button>}
      </form>
    </EditorDialog>
  );
}
