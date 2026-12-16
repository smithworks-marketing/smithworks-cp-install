"use client";

import { useState } from "react";
import { deleteContentKindAction, saveContentKindAction } from "@/app/admin/content-types/actions";
import { EditorDialog } from "@/components/EditorDialog";
import { FieldHelp } from "@/components/FieldHelp";
import { TableDeleteConfirm, TableIcon } from "@/components/TableIcon";

type TemplateChoice = { id: string; title: string };
type TypeRow = {
  key: string;
  title: string;
  summary: string;
  pattern: string;
  pages: number;
  templates: TemplateChoice[];
};

export function ContentTypesTable({
  kinds,
  templates,
  canEdit,
}: {
  kinds: TypeRow[];
  templates: TemplateChoice[];
  canEdit: boolean;
}) {
  const [editing, setEditing] = useState("");
  const open = kinds.find((kind) => kind.key === editing);
  return (
    <div className="table-scroll">
      <table className="data-table">
        <thead>
          <tr>
            <th>Type</th>
            <th>Pattern</th>
            <th>Pages</th>
            <th>Templates</th>
            <th><span className="sr">Actions</span></th>
          </tr>
        </thead>
        <tbody>
          {kinds.map((kind) => (
            <tr key={kind.key}>
              <td>
                <a href={`/admin/pages?type=${kind.key}`}>{kind.title}</a>
                {kind.summary ? <div className="muted">{kind.summary}</div> : null}
              </td>
              <td>{kind.pattern}</td>
              <td>{kind.pages}</td>
              <td>{kind.templates.map((template) => <div key={template.id}><a href={`/admin/templates/${template.id}`}>{template.title}</a></div>)}</td>
              <td>
                <div className="table-actions">
                  {canEdit ? <TableIcon kind="edit" label={`Edit ${kind.title}`} onClick={() => setEditing(kind.key)} /> : null}
                  {canEdit && kinds.length > 1 ? (
                    <TableDeleteConfirm label={`Delete ${kind.title}`} title={`Delete ${kind.title}?`} message={deleteMessage(kind, kinds)} action={deleteContentKindAction}>
                      <input name="kind" type="hidden" value={kind.key} />
                    </TableDeleteConfirm>
                  ) : null}
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {open ? <TypeEditor kind={open} templates={templates} onClose={() => setEditing("")} /> : null}
    </div>
  );
}

function deleteMessage(kind: TypeRow, kinds: TypeRow[]) {
  const next = kinds.find((item) => item.key !== kind.key);
  if (!kind.pages || !next) return "This removes the type.";
  const pages = kind.pages === 1 ? "1 page uses this type. It becomes" : `${kind.pages} pages use this type. They become`;
  return `${pages} ${next.title}. A URL that follows the pattern follows that type. A URL you typed stays. The modules and the template stay.`;
}

function TypeEditor({ kind, templates, onClose }: { kind: TypeRow; templates: TemplateChoice[]; onClose: () => void }) {
  const chosen = new Set(kind.templates.map((template) => template.id));
  const [find, setFind] = useState("");
  const needle = find.trim().toLowerCase();
  return (
    <EditorDialog title={kind.title} onClose={onClose}>
      <form id="content-type-edit" action={saveContentKindAction}>
        <input name="kind" type="hidden" value={kind.key} />
        <div className="label-row"><label htmlFor="type-pattern">Pattern</label><FieldHelp label="Pattern" text="The address a new page uses when its URL is left blank. [node-title] is the page title. A URL you type stays as typed." /></div>
        <input id="type-pattern" name="pattern" defaultValue={kind.pattern} required />
        <label htmlFor="template-find">Templates</label>
        <input id="template-find" value={find} onChange={(event) => setFind(event.target.value)} placeholder="Find a template" />
        <div className="template-scan">
          {templates.map((template) => (
            <label key={template.id} hidden={needle !== "" && !template.title.toLowerCase().includes(needle)}>
              <input name="templateId" type="checkbox" value={template.id} defaultChecked={chosen.has(template.id)} /> {template.title}
            </label>
          ))}
        </div>
        <p className="muted">Check the templates a new page of this type can use. A page that already uses another template keeps it. A new template is added for its content type. Choose at least one.</p>
      </form>
      <p className="actions">
        <button type="button" className="dialog-secondary" onClick={onClose}>Cancel</button>
        <button type="submit" form="content-type-edit" className="dialog-primary">Save</button>
      </p>
    </EditorDialog>
  );
}
