"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { removeAliasAdminFormAction } from "@/app/admin/actions";
import { EditorDialog } from "@/components/EditorDialog";
import { FieldHelp } from "@/components/FieldHelp";
import { SYSTEM_ALIAS_DESTINATIONS, isSystemAliasDestination } from "@/lib/alias-destinations";
import type { AliasPageChoice } from "@/lib/alias-list";

export type { AliasPageChoice };

function destinationKind(alias?: { pageId: string; destinationUrl: string }) {
  const url = String(alias?.destinationUrl || "");
  if (isSystemAliasDestination(url)) return "system";
  if (url) return "url";
  return "page";
}

export function AliasForm({
  action,
  pages,
  alias,
}: {
  action: (form: FormData) => void | Promise<void>;
  pages: AliasPageChoice[];
  alias?: { id: string; path: string; pageId: string; destinationUrl: string; redirectStatus: number; skipIfPage: boolean };
}) {
  const router = useRouter();
  const [kind, setKind] = useState(destinationKind(alias));
  const [confirming, setConfirming] = useState(false);
  const groups = useMemo(() => {
    const ordered: Array<{ title: string; pages: AliasPageChoice[] }> = [];
    for (const page of pages) {
      const title = page.kindTitle || "Page";
      const group = ordered.find((item) => item.title === title);
      if (group) group.pages.push(page);
      else ordered.push({ title, pages: [page] });
    }
    return ordered;
  }, [pages]);
  return (
    <form action={action} className="record">
      {alias ? <input name="aliasId" type="hidden" value={alias.id} /> : null}
      <label htmlFor="alias">Path</label>
      <input id="alias" name="alias" defaultValue={alias?.path || ""} placeholder="/old-path" required />
      <label htmlFor="destination">Destination</label>
      <select id="destination" name="destination" value={kind} onChange={(event) => setKind(event.target.value)}>
        <option value="page">Page</option>
        <option value="system">System pages</option>
        <option value="url">Off-site URL</option>
      </select>
      {kind === "page" ? (
        <>
          <label htmlFor="pageId">Page</label>
          <select id="pageId" name="pageId" defaultValue={alias?.pageId || pages[0]?.id || ""} required>
            {groups.map((group) => (
              <optgroup key={group.title} label={group.title}>
                {group.pages.map((page) => (
                  <option key={page.id} value={page.id}>{page.title} ({page.address}){page.status && page.status !== "published" ? ", unpublished" : ""}</option>
                ))}
              </optgroup>
            ))}
          </select>
        </>
      ) : kind === "system" ? (
        <>
          <label htmlFor="systemPath">System page</label>
          <select id="systemPath" name="systemPath" defaultValue={isSystemAliasDestination(alias?.destinationUrl || "") ? alias?.destinationUrl : SYSTEM_ALIAS_DESTINATIONS[0].path} required>
            {SYSTEM_ALIAS_DESTINATIONS.map((page) => (
              <option key={page.path} value={page.path}>{page.title} ({page.path})</option>
            ))}
          </select>
        </>
      ) : (
        <>
          <label htmlFor="destinationUrl">Off-site URL</label>
          <input id="destinationUrl" name="destinationUrl" type="url" defaultValue={alias?.destinationUrl && !isSystemAliasDestination(alias.destinationUrl) ? alias.destinationUrl : ""} placeholder="https://" required />
        </>
      )}
      <label htmlFor="redirectStatus">Redirect</label>
      <select id="redirectStatus" name="redirectStatus" defaultValue={String(alias?.redirectStatus === 302 ? 302 : 301)}>
        <option value="301">301 Permanent</option>
        <option value="302">302 Temporary</option>
      </select>
      <div className="label-row">
        <label htmlFor="skipIfPage">
          <input id="skipIfPage" name="skipIfPage" type="checkbox" value="1" defaultChecked={Boolean(alias?.skipIfPage)} />
          Disable redirect if a page exists at the request URL
        </label>
        <FieldHelp label="Disable redirect if a page exists at the request URL" text="When this is on, a published page at that path is shown and the alias runs when that page is missing. When this is off, the alias runs even when a page is there. A published homepage page is the page at /." />
      </div>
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
