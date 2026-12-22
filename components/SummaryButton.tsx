"use client";

import { useEffect, useId, useState } from "react";
import { createPortal } from "react-dom";

export function SummaryButton({ title, summary }: { title: string; summary: string }) {
  const [open, setOpen] = useState(false);
  const titleId = useId();
  useEffect(() => {
    if (!open) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);
  if (!summary.trim()) return null;
  return (
    <>
      <button type="button" className="secondary" onClick={() => setOpen(true)}>Summary</button>
      {open ? createPortal(
        <div className="modal-backdrop" onMouseDown={() => setOpen(false)}>
          <div className="modal summary-modal" role="dialog" aria-modal="true" aria-labelledby={titleId} onMouseDown={(event) => event.stopPropagation()}>
            <h2 id={titleId}>{title}</h2>
            <div className="summary-modal-body">{summary}</div>
            <p className="actions"><button type="button" className="secondary" onClick={() => setOpen(false)}>Close</button></p>
          </div>
        </div>,
        document.body,
      ) : null}
    </>
  );
}
