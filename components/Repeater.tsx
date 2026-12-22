"use client";

import { useRef, useState, type ReactNode } from "react";
import { EditorDialog } from "@/components/EditorDialog";
import { useGroupOpen } from "@/components/ModuleGroup";

export function Repeater<T>({ title, id, help, addLabel, items, blank, label, onChange, editor, footer, max }: {
  title: string;
  id?: string;
  help: string;
  addLabel: string;
  items: T[];
  blank: T;
  label: (item: T) => string;
  onChange: (items: T[]) => void;
  editor: (item: T, update: (item: T) => void) => ReactNode;
  footer?: ReactNode;
  max?: number;
}) {
  const group = id || title.toLowerCase().replace(/\s+/g, "-");
  const { open: shown, toggle } = useGroupOpen(group);
  const [open, setOpen] = useState<number | null>(null);
  const [draft, setDraft] = useState<T | null>(null);
  const baseline = useRef("");
  function move(from: number, to: number) {
    if (to < 0 || to >= items.length || from === to) return;
    const copy = items.slice();
    const [item] = copy.splice(from, 1);
    copy.splice(to, 0, item);
    onChange(copy);
    setOpen((current) => current === from ? to : current);
  }
  function editAt(index: number, item: T) {
    const copy = structuredClone(item);
    baseline.current = JSON.stringify(copy);
    setDraft(copy);
    setOpen(index);
  }
  function closeEditor() {
    setOpen(null);
    setDraft(null);
  }
  const dirty = draft !== null && JSON.stringify(draft) !== baseline.current;
  return (
    <section className="module-group repeater is-main">
      <div className="group-head">
        <button type="button" className="group-toggle" aria-expanded={shown} onClick={toggle}>
          <span className="group-caret" aria-hidden="true" />
          {title}
        </button>
        <span className="file-help is-up">
          <button type="button" className="file-help-button" aria-label={`${title} help`}>?</button>
          <span className="file-help-tip" role="tooltip">{help}</span>
        </span>
        <button type="button" className="repeater-add" disabled={max !== undefined && items.length >= max} onClick={() => { if (max !== undefined && items.length >= max) return; const next = structuredClone(blank); onChange([...items, next]); editAt(items.length, next); if (!shown) toggle(); }}>{addLabel}</button>
      </div>
      {shown ? (
        <div className="group-body">
        {items.length ? (
          <ul className="repeater-list">
            {items.map((item, index) => (
              <li key={index} draggable onDragStart={(event) => event.dataTransfer.setData("text/plain", String(index))} onDragOver={(event) => event.preventDefault()} onDrop={(event) => { event.preventDefault(); move(Number(event.dataTransfer.getData("text/plain")), index); }}>
                <span className="repeater-grip" aria-hidden="true" />
                <span className="repeater-label">{label(item)}</span>
                <button type="button" className="repeater-icon" aria-label={`Edit ${label(item)}`} onClick={() => editAt(index, item)}>Edit</button>
                <button type="button" className="repeater-icon" aria-label={`Duplicate ${label(item)}`} disabled={max !== undefined && items.length >= max} onClick={() => { if (max !== undefined && items.length >= max) return; const copy = items.slice(); copy.splice(index + 1, 0, structuredClone(item)); onChange(copy); }}>Duplicate</button>
                <button type="button" className="repeater-icon" aria-label={`Remove ${label(item)}`} onClick={() => { onChange(items.filter((_, itemIndex) => itemIndex !== index)); if (open === index) closeEditor(); }}>Remove</button>
              </li>
            ))}
          </ul>
        ) : <p className="editor-note">None yet.</p>}
        {footer ? <div className="repeater-foot">{footer}</div> : null}
        </div>
      ) : null}
      {draft !== null && open !== null ? (
        <EditorDialog title={label(draft)} dirty={dirty} onClose={closeEditor}>
          {editor(draft, setDraft)}
          <p className="actions">
            <button type="button" className="dialog-secondary" onClick={closeEditor}>Cancel</button>
            <button type="button" className="dialog-primary" data-dialog-save disabled={!dirty} onClick={() => { onChange(items.map((entry, index) => index === open ? draft : entry)); closeEditor(); }}>Save</button>
          </p>
        </EditorDialog>
      ) : null}
    </section>
  );
}
