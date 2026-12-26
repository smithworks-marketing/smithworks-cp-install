"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";

export function DocShare({ link, action }: { link: string; action: () => void | Promise<void> }) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!open) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", onKey);
    document.getElementById("doc-share")?.focus();
    return () => {
      document.body.style.overflow = previous;
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);
  return (
    <>
      <p className="actions"><button type="button" onClick={() => { setCopied(false); setOpen(true); }}>API Share Link</button></p>
      <p>Use this link to let your own AI read how this site works. A person can use the link too, but it is made for an AI. The link works while this account can open the documentation. Replace link creates a new link and stops the old one.</p>
      {open ? createPortal(
        <div className="modal-backdrop" onClick={() => setOpen(false)}>
          <div className="modal doc-share-modal" role="dialog" aria-modal="true" aria-labelledby="doc-share-label" onClick={(event) => event.stopPropagation()}>
            <form action={action}>
              <label id="doc-share-label" htmlFor="doc-share">API Share Link</label>
              <input id="doc-share" readOnly value={link} onFocus={(event) => event.currentTarget.select()} />
              <div className="doc-share-actions">
                <button type="button" onClick={async () => {
                  const field = document.getElementById("doc-share") as HTMLInputElement | null;
                  field?.focus();
                  field?.select();
                  let ok = false;
                  try {
                    await navigator.clipboard.writeText(link);
                    ok = true;
                  } catch {
                    ok = document.execCommand("copy");
                  }
                  if (ok) setCopied(true);
                }}>{copied ? "Copied" : "Copy"}</button>
                <button className="secondary" type="submit">Replace link</button>
              </div>
            </form>
          </div>
        </div>,
        document.body,
      ) : null}
    </>
  );
}
