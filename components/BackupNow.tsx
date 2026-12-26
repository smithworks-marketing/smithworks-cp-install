"use client";

import { useState } from "react";

export function BackupNow({ action, running }: { action: (formData: FormData) => void | Promise<void>; running: boolean }) {
  const [pending, setPending] = useState(false);
  const busy = running || pending;
  return (
    <form action={action} className="actions backup-now" onSubmit={() => setPending(true)}>
      <button type="submit" disabled={busy}>Back up now</button>
      {pending && !running ? <span className="backup-running" role="status"><span className="backup-spin" aria-hidden="true" />Saving</span> : null}
    </form>
  );
}
