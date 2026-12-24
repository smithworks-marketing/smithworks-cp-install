"use client";

import { useRouter } from "next/navigation";
import { CopyField } from "@/components/CopyField";
import { EditorDialog } from "@/components/EditorDialog";

export function KeyCreated({ token, scopes }: { token: string; scopes: string[] }) {
  const router = useRouter();
  function close() {
    router.replace("/account?tab=keys");
  }
  return (
    <EditorDialog title="API key" onClose={close}>
      <CopyField id="new-api-key" label="Copy this key now. It will not be shown again." value={token} />
      <h2>Scopes</h2>
      <ul>
        {scopes.map((scope) => <li key={scope}>{scope}</li>)}
      </ul>
      <p className="actions"><button type="button" className="dialog-primary" onClick={close}>Done</button></p>
    </EditorDialog>
  );
}
