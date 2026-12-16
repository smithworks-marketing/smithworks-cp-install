"use client";

import { useId, useState } from "react";
import { ConfirmModal } from "@/components/ConfirmModal";

export function ConfirmSubmit({ action, id, label, question, danger = false }: { action: (form: FormData) => void | Promise<void>; id: string; label: string; question: string; danger?: boolean }) {
  const [open, setOpen] = useState(false);
  const formId = useId();
  return (
    <>
      <button className={danger ? "danger" : undefined} type="button" onClick={() => setOpen(true)}>{label}</button>
      {open ? (
        <>
          <form id={formId} action={action} hidden>
            <input type="hidden" name="id" value={id} />
          </form>
          <ConfirmModal title={question} confirmLabel={label} danger={danger} onCancel={() => setOpen(false)} formId={formId} />
        </>
      ) : null}
    </>
  );
}
