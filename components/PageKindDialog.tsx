"use client";

import { useState } from "react";
import { convertPageKindAction } from "@/app/admin/content-types/actions";
import { EditorDialog } from "@/components/EditorDialog";

export function PageKindDialog({
  id,
  title,
  kind,
  templateId,
  templateTitle,
  types,
  onClose,
}: {
  id: string;
  title: string;
  kind: string;
  templateId: string;
  templateTitle: string;
  types: Array<{ key: string; title: string; templateIds: string[] }>;
  onClose: () => void;
}) {
  const [next, setNext] = useState(kind);
  const chosen = types.find((item) => item.key === next);
  const kept = Boolean(templateId) && next !== kind && chosen && !chosen.templateIds.includes(templateId);
  return (
    <EditorDialog title={`Change the type of ${title}?`} onClose={onClose}>
      <p>The modules and the template stay as they are. If the URL still follows the pattern, it follows the new type. A URL you typed stays.</p>
      {kept ? <p>This page uses {templateTitle || "a template"} that is not offered for {chosen?.title}. The page keeps it. Reset defaults can switch to a template for {chosen?.title}.</p> : null}
      <form id="page-kind" action={convertPageKindAction}>
        <input name="id" type="hidden" value={id} />
        <label htmlFor="page-kind-select">Content type</label>
        <select id="page-kind-select" name="kind" value={next} onChange={(event) => setNext(event.target.value)}>
          {types.map((item) => <option key={item.key} value={item.key}>{item.title}</option>)}
        </select>
      </form>
      <p className="actions">
        <button type="button" className="dialog-secondary" onClick={onClose}>Cancel</button>
        <button className="dialog-primary" type="submit" form="page-kind" disabled={next === kind}>Change type</button>
      </p>
    </EditorDialog>
  );
}
