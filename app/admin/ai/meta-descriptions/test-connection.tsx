"use client";

import { useState, type ReactNode } from "react";
import { testMetaConnectionAction } from "./actions";

export function TestConnection({
  canTest,
  children,
  action = testMetaConnectionAction,
}: {
  canTest: boolean;
  children?: ReactNode;
  action?: () => Promise<{ ok: boolean; message: string }>;
}) {
  const [message, setMessage] = useState("");
  const [ok, setOk] = useState(false);
  const [busy, setBusy] = useState(false);
  return (
    <p className="actions">
      {children}
      <button
        type="button"
        disabled={!canTest || busy}
        onClick={() => {
          setBusy(true);
          setMessage("");
          void action().then((result) => {
            setOk(result.ok);
            setMessage(result.ok ? "The model replied. The buttons can appear on pages." : result.message);
            setBusy(false);
          });
        }}
      >
        Test
      </button>
      {message ? <span className={ok ? undefined : "error"}>{message}</span> : null}
    </p>
  );
}
