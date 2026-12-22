"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

export function ConfirmModal({
  title,
  message,
  confirmLabel,
  danger = false,
  confirmClassName,
  onCancel,
  onConfirm,
  formId,
  formAction,
}: {
  title: string;
  message?: string;
  confirmLabel: string;
  danger?: boolean;
  confirmClassName?: string;
  onCancel: () => void;
  onConfirm?: () => void;
  formId?: string;
  formAction?: (form: FormData) => void | Promise<void>;
}) {
  const titleId = useId();
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") onCancel();
    }
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      document.removeEventListener("keydown", onKey);
    };
  }, [onCancel]);
  const className = confirmClassName || (danger ? "danger" : undefined);
  return createPortal(
    <div className="modal-backdrop">
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby={titleId}>
        <h2 id={titleId}>{title}</h2>
        {message ? <p>{message}</p> : null}
        <p className="actions">
          <button className="secondary" type="button" onClick={onCancel}>Cancel</button>
          {formId ? (
            <button className={className} type="submit" form={formId} formAction={formAction}>{confirmLabel}</button>
          ) : (
            <button className={className} type="button" onClick={onConfirm}>{confirmLabel}</button>
          )}
        </p>
      </div>
    </div>,
    document.body,
  );
}

export function ConfirmControl({
  label = "",
  question,
  confirmLabel,
  className,
  confirmClassName,
  danger = false,
  action,
  onConfirm,
  trigger,
}: {
  label?: string;
  question: string;
  confirmLabel?: string;
  className?: string;
  confirmClassName?: string;
  danger?: boolean;
  action?: (form: FormData) => void | Promise<void>;
  onConfirm?: () => void;
  trigger?: (open: () => void) => ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [formId, setFormId] = useState("");
  const box = useRef<HTMLSpanElement>(null);
  const formKey = useId();
  function show() {
    if (action) {
      const form = box.current?.closest("form");
      if (!form) return;
      if (!form.id) form.id = formKey;
      setFormId(form.id);
    }
    setOpen(true);
  }
  return (
    <span ref={box} style={{ display: "contents" }}>
      {trigger ? trigger(show) : <button type="button" className={className} onClick={show}>{label}</button>}
      {open ? (
        <ConfirmModal
          title={question}
          confirmLabel={confirmLabel || label}
          danger={danger}
          confirmClassName={confirmClassName}
          onCancel={() => setOpen(false)}
          onConfirm={onConfirm ? () => { setOpen(false); onConfirm(); } : undefined}
          formId={action ? formId : undefined}
          formAction={action}
        />
      ) : null}
    </span>
  );
}
