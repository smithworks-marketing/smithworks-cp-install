"use client";

import { useState } from "react";
import { deleteContentKindAction, saveContentKindAction } from "@/app/admin/content-types/actions";
import { EditorDialog } from "@/components/EditorDialog";
import { FieldHelp } from "@/components/FieldHelp";
import { TableDeleteConfirm, TableIcon } from "@/components/TableIcon";
import { TemplateChoices } from "@/components/TemplateChoices";

type TemplateChoice = { id: string; title: string };
type TypeRow = {
  key: string;
  title: string;
  summary: string;
  pattern: string;
  requireTags: boolean;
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
  return (
    <EditorDialog title={kind.title} onClose={onClose}>
      <form id="content-type-edit" action={saveContentKindAction}>
        <input name="kind" type="hidden" value={kind.key} />
        <div className="label-row"><label htmlFor="type-pattern">Pattern</label><FieldHelp label="Pattern" text="The address a new page uses when its URL is left blank. [node-title] is the page title. A URL you type stays as typed." /></div>
        <input id="type-pattern" name="pattern" defaultValue={kind.pattern} required />
        <label>
          <input name="requireTags" type="checkbox" value="1" defaultChecked={kind.requireTags} /> Require tags
        </label>
        <p className="muted">Starts off. When it is on, a page of this type needs at least one tag before Publish. Save draft can still store a page with no tags. A page that is already live with no tags stays live. The next Publish waits for a tag. A template has no Tags field, and this setting does not apply to a template.</p>
        <TemplateChoices idPrefix="type-edit" templates={templates} selected={kind.templates.map((template) => template.id)} />
      </form>
      <p className="actions">
        <button type="button" className="dialog-secondary" onClick={onClose}>Cancel</button>
        <button type="submit" form="content-type-edit" className="dialog-primary">Save</button>
      </p>
    </EditorDialog>
  );
}
