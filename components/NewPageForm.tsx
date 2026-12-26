"use client";

import { useState } from "react";
import { createPageAction } from "@/app/admin/actions";
import { applyPathPattern } from "@/lib/path-pattern";

export function NewPageForm({
  templates,
  kinds,
}: {
  templates: Array<{ id: string; title: string }>;
  kinds: Array<{ key: string; title: string; pattern: string; templateIds: string[] }>;
}) {
  const pageKind = kinds.find((kind) => kind.key === "page")?.key || kinds[0]?.key || "page";
  const firstFor = (key: string) => {
    const ids = new Set(kinds.find((kind) => kind.key === key)?.templateIds || []);
    return templates.find((template) => ids.has(template.id))?.id || "";
  };
  const [kind, setKind] = useState(pageKind);
  const [templateId, setTemplateId] = useState(firstFor(pageKind));

  function chooseKind(next: string) {
    setKind(next);
    const ids = new Set(kinds.find((item) => item.key === next)?.templateIds || []);
    setTemplateId((current) => ids.has(current) ? current : firstFor(next));
  }

  const available = templates.filter((template) => (kinds.find((item) => item.key === kind)?.templateIds || []).includes(template.id));
  const pattern = kinds.find((item) => item.key === kind)?.pattern || "/[node-title]";
  const [title, setTitle] = useState("");
  const [url, setUrl] = useState("");
  const generated = applyPathPattern(pattern, title || "page title");

  return (
    <form action={createPageAction}>
      <label htmlFor="title">Page title</label>
      <input id="title" name="title" value={title} onChange={(event) => setTitle(event.target.value)} required />
      <label htmlFor="slug">URL</label>
      <input id="slug" name="slug" value={url} onChange={(event) => setUrl(event.target.value)} placeholder={generated} />
      <p className="muted">Leave blank to use {pattern}. A typed URL stays as typed. Use / to make this the homepage.</p>
      <label htmlFor="kind">Content type</label>
      <select id="kind" name="kind" value={kind} onChange={(event) => chooseKind(event.target.value)}>
        {kinds.map((item) => <option key={item.key} value={item.key}>{item.title}</option>)}
      </select>
      <label htmlFor="templateId">Template</label>
      <select id="templateId" name="templateId" value={templateId} onChange={(event) => setTemplateId(event.target.value)}>
        {available.map((template) => <option key={template.id} value={template.id}>{template.title}</option>)}
      </select>
      <p className="muted">These are the templates for this type.</p>
      <label htmlFor="contentType">Surface</label>
      <select id="contentType" name="contentType">
        <option value="public">Public page</option>
        <option value="customer">Customer portal page</option>
        <option value="staff">Staff page</option>
      </select>
      <p className="actions"><button type="submit">Create draft</button></p>
    </form>
  );
}
