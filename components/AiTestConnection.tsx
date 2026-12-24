"use client";

import { useState, type ReactNode } from "react";

const REQUIRED = "A successful test is required to enable the AI function of this extension.";
const READY = "The model replied. The buttons can appear on pages.";

export function AiTestConnection({
  canTest,
  passed = false,
  children,
  action,
}: {
  canTest: boolean;
  passed?: boolean;
  children?: ReactNode;
  action: () => Promise<{ ok: boolean; message: string }>;
}) {
  const [message, setMessage] = useState("");
  const [ok, setOk] = useState(false);
  const [busy, setBusy] = useState(false);
  const failed = Boolean(message) && !ok;
  const ready = ok || (passed && !failed);
  const text = failed ? message : ready ? READY : REQUIRED;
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
            setMessage(result.ok ? READY : result.message);
            setBusy(false);
          });
        }}
      >
        Test
      </button>
      <span className={ready ? "ai-test-status is-ready" : "ai-test-status"} role="status">{text}</span>
    </p>
  );
}
