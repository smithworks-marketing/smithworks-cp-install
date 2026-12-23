"use client";

import { useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

export function ConfirmAction({
  label,
  title,
  message,
  confirmLabel,
  danger = false,
  action,
  children,
}: {
  label: string;
  title: string;
  message: string;
  confirmLabel: string;
  danger?: boolean;
  action: (form: FormData) => void | Promise<void>;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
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
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>{label}</button>
      {open ? createPortal(
        <div className="modal-backdrop">
          <div className="modal" role="dialog" aria-modal="true" aria-labelledby="confirm-title">
            <h2 id="confirm-title">{title}</h2>
            <p>{message}</p>
            <form action={action}>
              {children}
              <p className="actions">
                <button className="secondary" type="button" onClick={() => setOpen(false)}>Cancel</button>
                <button className={danger ? "danger" : ""} type="submit">{confirmLabel}</button>
              </p>
            </form>
          </div>
        </div>,
        document.body,
      ) : null}
    </>
  );
}
