"use client";

import { useState } from "react";
import { extensionAction } from "@/app/admin/extensions/actions";
import { EditorDialog } from "@/components/EditorDialog";

export function ExtensionPower({ id, name, mode, scope = "" }: { id: string; name: string; mode: "disable" | "enable"; scope?: string }) {
  const [open, setOpen] = useState(false);
  if (mode === "enable") {
    return (
      <form action={extensionAction} className="actions">
        <input type="hidden" name="id" value={id} />
        {scope ? <input type="hidden" name="scope" value={scope} /> : null}
        <button name="enabled" value="1" type="submit">Enable</button>
      </form>
    );
  }
  return (
    <>
      <p className="actions"><button type="button" onClick={() => setOpen(true)}>Disable</button></p>
      {open ? (
        <EditorDialog title={`Disable ${name}`} onClose={() => setOpen(false)}>
          <form action={extensionAction}>
            <input type="hidden" name="id" value={id} />
            {scope ? <input type="hidden" name="scope" value={scope} /> : null}
            <input type="hidden" name="enabled" value="0" />
            <p>Disable turns {name} off. It stays installed. Its screens and its documentation stay hidden. The files stay in place.</p>
            {id === "resend" ? <p>Disabling Resend also turns Notifications off.</p> : null}
            <p className="actions"><button type="submit">Disable</button></p>
          </form>
          <p className="actions"><button type="button" className="secondary" onClick={() => setOpen(false)}>Cancel</button></p>
        </EditorDialog>
      ) : null}
    </>
  );
}
