"use client";

import { useState } from "react";
import { EditorDialog } from "@/components/EditorDialog";

export function KeyScopes({ name, scopes }: { name: string; scopes: string[] }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className="secondary" onClick={() => setOpen(true)}>Scopes</button>
      {open ? (
        <EditorDialog title={name} onClose={() => setOpen(false)}>
          <h2>Scopes</h2>
          <ul>
            {scopes.map((scope) => <li key={scope}>{scope}</li>)}
          </ul>
          <p className="actions"><button type="button" className="dialog-primary" onClick={() => setOpen(false)}>Done</button></p>
        </EditorDialog>
      ) : null}
    </>
  );
}
