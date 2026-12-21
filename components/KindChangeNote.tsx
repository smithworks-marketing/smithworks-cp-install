"use client";

import { useState } from "react";

export function KindChangeNote({
  kindKey,
  templateId,
  templateTitle,
  kinds,
}: {
  kindKey: string;
  templateId: string;
  templateTitle: string;
  kinds: Array<{ key: string; title: string; templateIds: string[] }>;
}) {
  const [kind, setKind] = useState(kindKey);
  const chosen = kinds.find((item) => item.key === kind);
  const kept = Boolean(templateId) && chosen && !chosen.templateIds.includes(templateId);
  return (
    <>
      <select id="kind" name="kind" value={kind} onChange={(event) => setKind(event.target.value)}>
        {kinds.map((item) => <option key={item.key} value={item.key}>{item.title}</option>)}
      </select>
      {kept ? <p className="muted">This page uses {templateTitle || "a template"} that is not offered for {chosen?.title}. The page keeps it. Reset defaults can switch to a template for {chosen?.title}.</p> : null}
    </>
  );
}
