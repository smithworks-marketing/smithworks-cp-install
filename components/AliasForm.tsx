"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { removeAliasAdminFormAction } from "@/app/admin/actions";
import { EditorDialog } from "@/components/EditorDialog";
import type { AliasPageChoice } from "@/lib/alias-list";

export type { AliasPageChoice };

export function AliasForm({
  action,
  pages,
  alias,
}: {
  action: (form: FormData) => void | Promise<void>;
  pages: AliasPageChoice[];
  alias?: { id: string; path: string; pageId: string; destinationUrl: string; redirectStatus: number };
}) {
  const router = useRouter();
  const [kind, setKind] = useState(alias?.destinationUrl ? "url" : "page");
  const [confirming, setConfirming] = useState(false);
  return (
    <form action={action} className="record">
      {alias ? <input name="aliasId" type="hidden" value={alias.id} /> : null}
      <label htmlFor="alias">Path</label>
      <input id="alias" name="alias" defaultValue={alias?.path || ""} placeholder="/old-path" required />
      <label htmlFor="destination">Destination</label>
      <select id="destination" name="destination" value={kind} onChange={(event) => setKind(event.target.value)}>
        <option value="page">Page</option>
        <option value="url">Off-site URL</option>
      </select>
      {kind === "page" ? (
        <>
          <label htmlFor="pageId">Page</label>
          <select id="pageId" name="pageId" defaultValue={alias?.pageId || pages[0]?.id || ""} required>
            {pages.map((page) => (
              <option key={page.id} value={page.id}>{page.title} ({page.address}){page.status && page.status !== "published" ? ", unpublished" : ""}</option>
            ))}
          </select>
        </>
      ) : (
        <>
          <label htmlFor="destinationUrl">Off-site URL</label>
          <input id="destinationUrl" name="destinationUrl" type="url" defaultValue={alias?.destinationUrl || ""} placeholder="https://" required />
        </>
      )}
      <label htmlFor="redirectStatus">Redirect</label>
      <select id="redirectStatus" name="redirectStatus" defaultValue={String(alias?.redirectStatus === 302 ? 302 : 301)}>
        <option value="301">301 Permanent</option>
        <option value="302">302 Temporary</option>
      </select>
      <p className="actions">
        <button type="submit">{alias ? "Save" : "Add alias"}</button>
        {alias ? <button type="button" className="secondary" onClick={() => router.push("/admin/pages/aliases")}>Cancel</button> : null}
        {alias ? <button type="button" className="secondary" onClick={() => setConfirming(true)}>Delete</button> : null}
      </p>
      {alias && confirming ? (
        <EditorDialog title="Delete this alias?" onClose={() => setConfirming(false)}>
          <p>Delete {alias.path}? The page stays.</p>
          <form action={removeAliasAdminFormAction} className="actions">
            <input name="aliasId" type="hidden" value={alias.id} />
            <button type="button" className="dialog-secondary" onClick={() => setConfirming(false)}>Cancel</button>
            <button type="submit" className="dialog-primary">Delete</button>
          </form>
        </EditorDialog>
      ) : null}
    </form>
  );
}
