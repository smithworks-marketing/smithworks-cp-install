"use client";

import { useId, useState } from "react";
import { ConfirmModal } from "@/components/ConfirmModal";

export function ConfirmSubmit({ action, id, label, question, danger = false, buttonClassName, fields }: { action: (form: FormData) => void | Promise<void>; id: string; label: string; question: string; danger?: boolean; buttonClassName?: string; fields?: Record<string, string> }) {
  const [open, setOpen] = useState(false);
  const formId = useId();
  return (
    <>
      <button className={buttonClassName ?? (danger ? "danger" : undefined)} type="button" onClick={() => setOpen(true)}>{label}</button>
      {open ? (
        <>
          <form id={formId} action={action} hidden>
            <input type="hidden" name="id" value={id} />
            {Object.entries(fields || {}).map(([name, value]) => <input key={name} type="hidden" name={name} value={value} />)}
          </form>
          <ConfirmModal title={question} confirmLabel={label} danger={danger} onCancel={() => setOpen(false)} formId={formId} />
        </>
      ) : null}
    </>
  );
}
