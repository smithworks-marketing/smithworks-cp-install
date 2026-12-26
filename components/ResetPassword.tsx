"use client";

import { useState } from "react";
import { passwordResetLinkAction, sendPasswordResetAction } from "@/app/admin/actions";
import { EditorDialog } from "@/components/EditorDialog";

export function ResetPassword({ id }: { id: string }) {
  const [open, setOpen] = useState(false);
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState("Copy link");
  const [notice, setNotice] = useState("");
  const [failed, setFailed] = useState(false);

  async function openReset() {
    setBusy(true);
    setNotice("");
    setFailed(false);
    setCopied("Copy link");
    const result = await passwordResetLinkAction(id);
    setBusy(false);
    if ("error" in result) {
      setUrl("");
      setNotice(result.error || "That person cannot reset a password.");
      setFailed(true);
    } else {
      setUrl(result.url || "");
    }
    setOpen(true);
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied("Copied");
    } catch {
      setCopied("Could not copy");
    }
  }

  async function send() {
    setBusy(true);
    const failure = await sendPasswordResetAction(id, url);
    setBusy(false);
    setFailed(Boolean(failure));
    setNotice(failure || "The password reset email was sent.");
  }

  return (
    <>
      <button className="secondary" type="button" disabled={busy && !open} onClick={openReset}>Reset password</button>
      {open ? (
        <EditorDialog title="Reset password" onClose={() => setOpen(false)}>
          <p>Send this link to the person who needs the reset.</p>
          {url ? (
            <div className="reset-link-row">
              <input readOnly value={url} aria-label="Reset link" onFocus={(event) => event.currentTarget.select()} />
              <button className="secondary" type="button" onClick={copy}>{copied}</button>
            </div>
          ) : null}
          {notice ? <p className={failed ? "error" : undefined}>{notice}</p> : null}
          <p className="actions">
            <button type="button" className="dialog-primary" disabled={!url || busy} onClick={send}>Send password reset</button>
          </p>
        </EditorDialog>
      ) : null}
    </>
  );
}
