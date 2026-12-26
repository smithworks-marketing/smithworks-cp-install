"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { saveCrmContactAction } from "@/app/admin/crm/actions";
import { EditorDialog } from "@/components/EditorDialog";
import { crmHref } from "@/lib/crm-link";

function readyToSave(form: HTMLFormElement) {
  const data = new FormData(form);
  const first = String(data.get("property:first_name") || "").trim();
  const email = String(data.get("email") || "").trim();
  return Boolean(first && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email));
}

export function CrmAdd({ q, startOpen, error, organizations }: { q: string; startOpen: boolean; error: string; organizations?: Array<{ id: string; name: string }> }) {
  const router = useRouter();
  const [open, setOpen] = useState(startOpen);
  const [ready, setReady] = useState(false);
  const [dirty, setDirty] = useState(false);
  function close() {
    setOpen(false);
    setReady(false);
    setDirty(false);
    if (startOpen) router.replace(crmHref({ q }));
  }
  return (
    <>
      <button type="button" className="crm-add" aria-label="New contact" onClick={() => setOpen(true)}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z" /></svg>
      </button>
      {open ? (
        <EditorDialog title="New contact" dirty={dirty} onClose={close}>
          {error ? <p className="error">{error}</p> : null}
          <form
            id="crm-add-contact"
            action={saveCrmContactAction}
            onInput={(event) => {
              const form = event.currentTarget;
              setDirty(true);
              setReady(readyToSave(form));
            }}
          >
            <input type="hidden" name="q" value={q} />
            <label htmlFor="crm-add-first">First name <span className="required-mark" aria-hidden="true">*</span></label>
            <input id="crm-add-first" name="property:first_name" required autoFocus />
            <label htmlFor="crm-add-last">Last name</label>
            <input id="crm-add-last" name="property:last_name" />
            <label htmlFor="crm-add-email">Email <span className="required-mark" aria-hidden="true">*</span></label>
            <input id="crm-add-email" name="email" type="email" required />
            <label htmlFor="crm-add-title">Title</label>
            <input id="crm-add-title" name="property:job_title" />
            <label htmlFor="crm-add-company">Company</label>
            <input id="crm-add-company" name="property:company" />
            {organizations && organizations.length > 1 ? (
              <>
                <label htmlFor="crm-add-organization">Organization</label>
                <select id="crm-add-organization" name="organizationId" defaultValue={organizations[0]?.id || ""} required>
                  {organizations.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
                </select>
              </>
            ) : organizations?.[0] ? <input type="hidden" name="organizationId" value={organizations[0].id} /> : null}
          </form>
          <p className="actions">
            <button type="button" className="dialog-secondary" onClick={close}>Cancel</button>
            <button type="submit" className="dialog-primary" form="crm-add-contact" data-dialog-save disabled={!ready}>Save</button>
          </p>
        </EditorDialog>
      ) : null}
    </>
  );
}
