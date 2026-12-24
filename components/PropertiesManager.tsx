"use client";

import { useMemo, useState } from "react";
import { EditorDialog } from "@/components/EditorDialog";
import { TableIcon } from "@/components/TableIcon";
import { FieldHelp } from "@/components/FieldHelp";
import { propertyAction } from "@/app/admin/actions";
import { FORM_FIELD_TYPES } from "@/lib/form-fields";

const CHOICES = new Set(["select", "radio", "checkbox"]);

type PropertyFormUse = { id: string; title: string };

type PropertyRow = {
  property_key: string;
  label: string;
  system_property: number;
  field_type: string;
  options: string[];
  archived: boolean;
  forms: PropertyFormUse[];
};

type PropertySort = "label" | "key" | "type";
type Direction = "asc" | "desc";
type PropertyView = "active" | "archived";

function typeLabel(id: string) {
  return FORM_FIELD_TYPES.find((item) => item.id === id)?.label || "Text";
}

export function PropertiesManager({ properties, error, formId = "" }: { properties: PropertyRow[]; error?: string; formId?: string }) {
  const [draft, setDraft] = useState<null | { key: string; label: string; type: string; options: string[] }>(null);
  const [deleteKey, setDeleteKey] = useState("");
  const [query, setQuery] = useState("");
  const [view, setView] = useState<PropertyView>("active");
  const [sort, setSort] = useState<PropertySort>("label");
  const [direction, setDirection] = useState<Direction>("asc");
  const opened = draft?.key ? properties.find((item) => item.property_key === draft.key) : null;
  const builtInDraft = Number(opened?.system_property) === 1;
  const dirty = Boolean(draft && (!opened || draft.label !== opened.label || (!builtInDraft && (draft.type !== opened.field_type || JSON.stringify(draft.options) !== JSON.stringify(opened.options)))));
  const needle = query.trim().toLowerCase();
  const visible = useMemo(() => {
    const rows = properties.filter((item) => {
      if (item.archived !== (view === "archived")) return false;
      if (!needle) return true;
      return [item.label, item.property_key, typeLabel(item.field_type)].join(" ").toLowerCase().includes(needle);
    });
    const factor = direction === "asc" ? 1 : -1;
    return rows.sort((a, b) => {
      const left = (sort === "key" ? a.property_key : sort === "type" ? typeLabel(a.field_type) : a.label).toLowerCase();
      const right = (sort === "key" ? b.property_key : sort === "type" ? typeLabel(b.field_type) : b.label).toLowerCase();
      return left < right ? -factor : left > right ? factor : 0;
    });
  }, [properties, needle, view, sort, direction]);
  const removing = properties.find((item) => item.property_key === deleteKey);

  function chooseSort(next: PropertySort) {
    if (sort === next) {
      setDirection(direction === "asc" ? "desc" : "asc");
      return;
    }
    setSort(next);
    setDirection("asc");
  }

  function openEdit(item: PropertyRow) {
    setDeleteKey("");
    setDraft({ key: item.property_key, label: item.label, type: item.field_type, options: [...item.options] });
  }

  return (
    <>
      {error ? <p className="error">{error}</p> : null}
      <p className="actions"><button type="button" onClick={() => { setDeleteKey(""); setDraft({ key: "", label: "", type: "text", options: [] }); }}>Add property</button></p>
      <div className="page-subtabs" role="tablist" aria-label="Property list">
        <button type="button" role="tab" aria-selected={view === "active"} onClick={() => setView("active")}>Active</button>
        <button type="button" role="tab" aria-selected={view === "archived"} onClick={() => setView("archived")}>Archived</button>
      </div>
      <form className="panel" onSubmit={(event) => event.preventDefault()}>
        <label htmlFor="property-search">Search</label>
        <input id="property-search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Label, key, or type" />
      </form>
      {visible.length ? (
        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <SortHeader label="Label" column="label" sort={sort} direction={direction} onSort={chooseSort} />
                <SortHeader label="Key" column="key" sort={sort} direction={direction} onSort={chooseSort} />
                <SortHeader label="Type" column="type" sort={sort} direction={direction} onSort={chooseSort} />
                <th><span className="sr">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {visible.map((item) => {
                const builtIn = Number(item.system_property) === 1;
                return (
                  <tr key={item.property_key}>
                    <td>{item.label}</td>
                    <td>{item.property_key}</td>
                    <td>{typeLabel(item.field_type)}</td>
                    <td>
                      <div className="table-actions">
                        <TableIcon kind="edit" label={`Edit ${item.label}`} onClick={() => openEdit(item)} />
                        {builtIn ? <span>Built in</span> : (
                          <>
                            <TableIcon kind="delete" label={`Delete ${item.label}`} onClick={() => { setDraft(null); setDeleteKey(item.property_key); }} />
                            <form action={propertyAction}>
                              <input type="hidden" name="form" value={formId} />
                              <input type="hidden" name="key" value={item.property_key} />
                              {item.archived ? <button className="secondary" type="submit" name="action" value="restore">Restore</button> : <TableIcon kind="archive" label={`Archive ${item.label}`} type="submit" name="action" value="archive" />}
                            </form>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : <p>{needle ? "No properties match that search." : view === "archived" ? "No archived properties." : "No properties yet."}</p>}
      {draft ? (
        <EditorDialog title={draft.key ? "Edit property" : "Add property"} dirty={dirty} onClose={() => setDraft(null)}>
          <form id="property-editor" action={propertyAction}>
            <input type="hidden" name="form" value={formId} />
            <input type="hidden" name="key" value={draft.key} />
            <input type="hidden" name="options" value={JSON.stringify(draft.options)} />
            {builtInDraft ? <input type="hidden" name="type" value={draft.type} /> : null}
            <p className="label-row"><label htmlFor="property-label">Label</label><FieldHelp label="Label" text="The name shown when a form connects to this property. The key is made from the label and does not change." /></p>
            <input id="property-label" name="label" value={draft.label} onChange={(event) => setDraft({ ...draft, label: event.target.value })} />
            <p className="label-row"><label htmlFor="property-type">Field type</label><FieldHelp label="Field type" text={builtInDraft ? "A built-in property keeps this field type." : "A form field connected to this property uses this type. A drop list, radio, or checkbox also uses these options."} /></p>
            <select id="property-type" name={builtInDraft ? undefined : "type"} value={draft.type} disabled={builtInDraft} onChange={(event) => {
              const type = event.target.value;
              setDraft({ ...draft, type, options: CHOICES.has(type) ? (draft.options.length ? draft.options : ["First", "Second"]) : [] });
            }}>
              {FORM_FIELD_TYPES.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
            </select>
            {!builtInDraft && CHOICES.has(draft.type) ? (
              <>
                <p className="label-row">Options <FieldHelp label="Options" text="Each line is one choice. Add option starts another line. Remove drops that choice." /></p>
                <ul className="field-options">
                  {draft.options.map((option, index) => (
                    <li key={`${draft.key}-${index}`}>
                      <input aria-label={`Option ${index + 1}`} value={option} onChange={(event) => {
                        const options = draft.options.slice();
                        options[index] = event.target.value;
                        setDraft({ ...draft, options });
                      }} />
                      <button type="button" className="dialog-secondary" onClick={() => setDraft({ ...draft, options: draft.options.filter((_, optionIndex) => optionIndex !== index) })}>Remove</button>
                    </li>
                  ))}
                </ul>
                <p className="field-option-add"><button type="button" className="dialog-secondary" onClick={() => setDraft({ ...draft, options: [...draft.options, ""] })}>Add option</button></p>
              </>
            ) : null}
          </form>
          <p className="actions">
            <button type="button" className="dialog-secondary" onClick={() => setDraft(null)}>Cancel</button>
            <button type="submit" className="dialog-primary" form="property-editor" name="action" value={draft.key ? "update" : "create"} data-dialog-save>{draft.key ? "Save" : "Add property"}</button>
          </p>
        </EditorDialog>
      ) : null}
      {removing ? (
        <EditorDialog title="Delete this property?" onClose={() => setDeleteKey("")}>
          <p>Delete {removing.label}?</p>
          <p>Saved answers for this property are removed.</p>
          {removing.forms.length ? (
            <>
              <p>These forms use this property. Delete removes that field from each form.</p>
              <ul>
                {removing.forms.map((form) => <li key={form.id}>{form.title}</li>)}
              </ul>
            </>
          ) : <p>No form uses this property.</p>}
          <p>Archive hides this property and keeps the saved answers.</p>
          <form className="actions" action={propertyAction}>
            <input type="hidden" name="form" value={formId} />
            <input type="hidden" name="key" value={removing.property_key} />
            <button type="button" className="dialog-secondary" onClick={() => setDeleteKey("")}>Cancel</button>
            {removing.archived ? null : <button type="submit" className="dialog-secondary" name="action" value="archive">Archive</button>}
            <button type="submit" className="dialog-primary" name="action" value="delete">Delete</button>
          </form>
        </EditorDialog>
      ) : null}
    </>
  );
}

function SortHeader({ label, column, sort, direction, onSort }: { label: string; column: PropertySort; sort: PropertySort; direction: Direction; onSort: (column: PropertySort) => void }) {
  const active = sort === column;
  return (
    <th aria-sort={active ? (direction === "asc" ? "ascending" : "descending") : "none"}>
      <button type="button" className="sort-button" onClick={() => onSort(column)}>{label}</button>
    </th>
  );
}
