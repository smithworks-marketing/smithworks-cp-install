"use client";

import { useState } from "react";
import { DirtyForm, DirtySubmit } from "@/components/DirtyForm";
import type { ContactAccess } from "@/lib/contact-scope";

const VIEW_OPTIONS = [
  ["all", "All contacts", "Users can see every contact in an organization they belong to. Contacts with no owner are included."],
  ["team", "Their team's contacts", "Users can see contacts they own, and contacts owned by someone on their team. Contacts with no owner are left out."],
  ["own", "Their contacts", "Users can see contacts they own."],
] as const;

const ACTION_OPTIONS = [
  ["all", "All contacts"],
  ["team", "Their team's contacts"],
  ["own", "Their contacts"],
  ["none", "None"],
] as const;

const EDIT_HINTS: Record<string, string> = {
  all: "Users can edit every contact they can see.",
  team: "Users can edit contacts they own, and contacts owned by someone on their team, when they can see them.",
  own: "Users can edit contacts they own, when they can see them.",
  none: "Users cannot edit contacts.",
};

const DELETE_HINTS: Record<string, string> = {
  all: "Users can delete every contact they can see. Delete is separate from edit.",
  team: "Users can delete contacts they own, and contacts owned by someone on their team, when they can see them. Delete is separate from edit.",
  own: "Users can delete contacts they own, when they can see them. Delete is separate from edit.",
  none: "Users cannot delete contacts.",
};

export function ContactAccessForm({
  access,
  action,
}: {
  access: ContactAccess;
  action: (formData: FormData) => void | Promise<void>;
}) {
  const [view, setView] = useState(access.view);
  const [create, setCreate] = useState(access.create);
  const [edit, setEdit] = useState(access.edit);
  const [remove, setRemove] = useState(access.delete);
  return (
    <DirtyForm action={action} className="access-default">
      <div className="access-row">
        <label htmlFor="access-view">View</label>
        <div>
          <select id="access-view" name="view" value={view} onChange={(event) => setView(event.target.value as ContactAccess["view"])}>
            {VIEW_OPTIONS.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
          </select>
          <p className="muted">{VIEW_OPTIONS.find((item) => item[0] === view)?.[2]}</p>
        </div>
      </div>
      <div className="access-row">
        <label htmlFor="access-create">Create</label>
        <div>
          <label className="editor-check access-switch" htmlFor="access-create">
            <input id="access-create" type="checkbox" name="create" value="1" checked={create} onChange={(event) => setCreate(event.target.checked)} />
            On
          </label>
          <p className="muted">{create ? "Users can add a contact in an organization they belong to." : "Users cannot add a contact."}</p>
        </div>
      </div>
      <div className="access-row">
        <label htmlFor="access-edit">Edit</label>
        <div>
          <select id="access-edit" name="edit" value={edit} onChange={(event) => setEdit(event.target.value as ContactAccess["edit"])}>
            {ACTION_OPTIONS.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
          </select>
          <p className="muted">{EDIT_HINTS[edit]}</p>
        </div>
      </div>
      <div className="access-row">
        <label htmlFor="access-delete">Delete <span className="access-critical">Critical</span></label>
        <div>
          <select id="access-delete" name="delete" value={remove} onChange={(event) => setRemove(event.target.value as ContactAccess["delete"])}>
            {ACTION_OPTIONS.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
          </select>
          <p className="muted">{DELETE_HINTS[remove]}</p>
        </div>
      </div>
      <fieldset>
        <legend>They can also</legend>
        <label className="editor-check"><input type="checkbox" name="export" value="1" defaultChecked={access.export} /> Export those contacts</label>
        <label className="editor-check"><input type="checkbox" name="lists" value="1" defaultChecked={access.lists} /> Build lists from those contacts</label>
        <label className="editor-check"><input type="checkbox" name="send" value="1" defaultChecked={access.send} /> Email those contacts</label>
        <p className="muted">These stay inside the contacts they can see.</p>
      </fieldset>
      <DirtySubmit label="Save" />
    </DirtyForm>
  );
}
