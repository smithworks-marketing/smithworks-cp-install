"use client";

import { useState } from "react";
import { deleteCrmContactAction } from "@/app/admin/crm/actions";
import { EditorDialog } from "@/components/EditorDialog";

export function CrmDelete({ id, q, name }: { id: string; q: string; name: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="crm-delete">
      <button type="button" className="danger" onClick={() => setOpen(true)}>Delete</button>
      {open ? (
        <EditorDialog title="Delete this contact?" onClose={() => setOpen(false)}>
          <p>This removes {name || "this contact"}, the saved properties, the list membership, and the activity.</p>
          <form id="crm-delete" action={deleteCrmContactAction}>
            <input type="hidden" name="id" value={id} />
            <input type="hidden" name="q" value={q} />
          </form>
          <p className="actions">
            <button type="button" className="dialog-secondary" onClick={() => setOpen(false)}>Cancel</button>
            <button type="submit" className="dialog-primary" form="crm-delete">Delete</button>
          </p>
        </EditorDialog>
      ) : null}
    </div>
  );
}
