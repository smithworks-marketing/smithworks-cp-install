"use client";

import { useState } from "react";

type TemplateChoice = { id: string; title: string };

export function TemplateChoices({
  templates,
  selected,
  idPrefix,
}: {
  templates: TemplateChoice[];
  selected: string[];
  idPrefix: string;
}) {
  const [picked, setPicked] = useState(selected);
  const [find, setFind] = useState("");
  const needle = find.trim().toLowerCase();
  const pickedSet = new Set(picked);
  const chosen = templates.filter((template) => pickedSet.has(template.id));
  const matches = needle ? templates.filter((template) => !pickedSet.has(template.id) && template.title.toLowerCase().includes(needle)) : [];

  function toggle(id: string, on: boolean) {
    setPicked((current) => (on ? (current.includes(id) ? current : [...current, id]) : current.filter((item) => item !== id)));
  }

  return (
    <div>
      <label htmlFor={`${idPrefix}-template-find`}>Templates</label>
      <p className="muted">These are the templates a new page of this type can start from. Choose at least one. A page that already uses a template keeps it.</p>
      <input id={`${idPrefix}-template-find`} value={find} onChange={(event) => setFind(event.target.value)} placeholder="Find a template" />
      {chosen.length ? (
        <div className="template-scan">
          {chosen.map((template) => <Choice key={template.id} template={template} checked onChange={toggle} />)}
        </div>
      ) : <p className="muted">None selected.</p>}
      {needle ? (
        <div className="template-scan">
          {matches.length ? matches.map((template) => <Choice key={template.id} template={template} checked={false} onChange={toggle} />) : <p className="muted">No template has that name.</p>}
        </div>
      ) : null}
    </div>
  );
}

function Choice({ template, checked, onChange }: { template: TemplateChoice; checked: boolean; onChange: (id: string, on: boolean) => void }) {
  return (
    <label>
      <input name="templateId" type="checkbox" value={template.id} checked={checked} onChange={(event) => onChange(template.id, event.target.checked)} /> {template.title}
    </label>
  );
}
