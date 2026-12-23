"use client";

import { useState } from "react";
import { inviteLinkAction } from "@/app/admin/actions";

export function CopyInviteLink({ id }: { id: string }) {
  const [label, setLabel] = useState("Copy link");
  const [url, setUrl] = useState("");
  return (
    <span className="invite-copy">
      <button
        className="secondary"
        type="button"
        onClick={async () => {
          try {
            const next = url || await inviteLinkAction(id);
            setUrl(next);
            await navigator.clipboard.writeText(next);
            setLabel("Copied");
          } catch {
            setLabel(url ? "Copy link" : "Could not copy");
          }
        }}
      >
        {label}
      </button>
      {url && label !== "Copied" ? <input readOnly value={url} aria-label="Invite link" onFocus={(event) => event.currentTarget.select()} /> : null}
    </span>
  );
}
