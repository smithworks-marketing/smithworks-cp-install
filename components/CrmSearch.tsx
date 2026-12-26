"use client";

import { useMemo, useState } from "react";
import { crmHref, filterContacts, type CrmSearchRow } from "@/lib/crm-link";

export function CrmSearch({ contacts, selectedId, query }: { contacts: CrmSearchRow[]; selectedId: string; query: string }) {
  const [q, setQ] = useState(query);
  const visible = useMemo(() => filterContacts(contacts, { q, list: "" }), [contacts, q]);
  return (
    <>
      <form className="crm-search" onSubmit={(event) => event.preventDefault()}>
        <label htmlFor="crm-q">Search</label>
        <input id="crm-q" value={q} onChange={(event) => setQ(event.target.value)} placeholder="Name, email, company, or city" />
      </form>
      <p className="people-count">{visible.length === 1 ? "1 contact" : `${visible.length} contacts`}</p>
      {visible.length ? (
        <ul className="crm-people">
          {visible.map((item) => (
            <li key={item.id}>
              <a href={crmHref({ id: item.id, q })} aria-current={item.id === selectedId ? "page" : undefined}>
                {item.name || item.email}
                <small>{item.name ? item.email : item.company || item.jobTitle || "No company"}</small>
              </a>
            </li>
          ))}
        </ul>
      ) : <p className="muted">No contacts match.</p>}
    </>
  );
}
