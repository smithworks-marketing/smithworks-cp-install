"use client";

import { useState } from "react";
import { pageScriptMode, type PageScriptMode } from "@/lib/page-scripts";

export function PageScriptsFields({ mode, header, footer, canApprove }: { mode: string; header: string; footer: string; canApprove: boolean }) {
  const [choice, setChoice] = useState<PageScriptMode>(pageScriptMode(mode));
  if (!canApprove) {
    const label = choice === "add" ? "Add on this page" : choice === "none" ? "None from the site" : "Use this type";
    return (
      <>
        <p>{label}. Changing this code requires Approve scripts.</p>
        {header ? <pre className="script-code">{header}</pre> : null}
        {footer ? <pre className="script-code">{footer}</pre> : null}
      </>
    );
  }
  return (
    <>
      <label htmlFor="script-mode">This page</label>
      <select id="script-mode" name="scriptMode" value={choice} onChange={(event) => setChoice(pageScriptMode(event.target.value))}>
        <option value="type">Use this type</option>
        <option value="add">Add on this page</option>
        <option value="none">None from the site</option>
      </select>
      {choice === "type" ? <p>This page prints the header and footer from Site scripts for its content type.</p> : null}
      {choice === "none" ? <p>The site and type code is skipped. The boxes below still print on this page.</p> : null}
      {choice === "add" ? <p>The type code prints first. The boxes below are added after it.</p> : null}
      <label htmlFor="page-header-scripts" hidden={choice === "type"}>Header</label>
      <textarea id="page-header-scripts" name="headerScripts" className="script-code" defaultValue={header} hidden={choice === "type"} />
      <label htmlFor="page-footer-scripts" hidden={choice === "type"}>Footer</label>
      <textarea id="page-footer-scripts" name="footerScripts" className="script-code" defaultValue={footer} hidden={choice === "type"} />
    </>
  );
}
