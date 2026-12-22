"use client";

import { useState } from "react";
import { saveSiteScriptsAction } from "@/app/admin/scripts/actions";
import type { KindScripts } from "@/lib/data/scripts";
import { slotMode } from "@/lib/page-scripts";

export function SiteScriptsForm({ enabled, header, footer, kinds, canApprove }: { enabled: boolean; header: string; footer: string; kinds: KindScripts[]; canApprove: boolean }) {
  const [on, setOn] = useState(enabled);
  const [rows, setRows] = useState(kinds);
  function patch(key: string, next: Partial<KindScripts>) {
    setRows((current) => current.map((row) => row.key === key ? { ...row, ...next } : row));
  }
  return (
    <form action={saveSiteScriptsAction} className="panel">
      <label><input name="enabled" type="checkbox" checked={on} onChange={(event) => setOn(event.target.checked)} disabled={!canApprove} /> Site scripts are on</label>
      <p>Header code prints in the document head. Footer code prints before the closing body tag. A content type can use that code, add its own after it, replace it, or use none. Add to and Replace still print when Site scripts are off. Login, account, admin, and the editor stay empty. Saving applies this to live content pages. Privacy decides whether this code waits for a visitor choice.</p>
      <label htmlFor="site-header">Header</label>
      <textarea id="site-header" name="header" className="script-code" defaultValue={header} disabled={!canApprove} />
      <label htmlFor="site-footer">Footer</label>
      <textarea id="site-footer" name="footer" className="script-code" defaultValue={footer} disabled={!canApprove} />
      <h2>Content types</h2>
      {rows.map((row) => (
        <fieldset key={row.key}>
          <legend>{row.title}</legend>
          <label htmlFor={`${row.key}-header-mode`}>Header</label>
          <select id={`${row.key}-header-mode`} name={`headerMode-${row.key}`} value={row.headerMode} disabled={!canApprove} onChange={(event) => patch(row.key, { headerMode: slotMode(event.target.value) })}>
            <option value="inherit">Inherit</option>
            <option value="add">Add to</option>
            <option value="replace">Replace</option>
            <option value="disable">None</option>
          </select>
          {row.headerMode === "add" || row.headerMode === "replace" ? <textarea name={`headerCode-${row.key}`} className="script-code" value={row.headerCode} disabled={!canApprove} aria-label={`${row.title} header code`} onChange={(event) => patch(row.key, { headerCode: event.target.value })} /> : <input name={`headerCode-${row.key}`} type="hidden" value={row.headerCode} />}
          <label htmlFor={`${row.key}-footer-mode`}>Footer</label>
          <select id={`${row.key}-footer-mode`} name={`footerMode-${row.key}`} value={row.footerMode} disabled={!canApprove} onChange={(event) => patch(row.key, { footerMode: slotMode(event.target.value) })}>
            <option value="inherit">Inherit</option>
            <option value="add">Add to</option>
            <option value="replace">Replace</option>
            <option value="disable">None</option>
          </select>
          {row.footerMode === "add" || row.footerMode === "replace" ? <textarea name={`footerCode-${row.key}`} className="script-code" value={row.footerCode} disabled={!canApprove} aria-label={`${row.title} footer code`} onChange={(event) => patch(row.key, { footerCode: event.target.value })} /> : <input name={`footerCode-${row.key}`} type="hidden" value={row.footerCode} />}
        </fieldset>
      ))}
      {canApprove ? <p className="actions"><button type="submit">Save</button></p> : <p>Changing this code requires Approve scripts.</p>}
    </form>
  );
}
