"use client";

import { useState } from "react";

export function HubspotAudience({
  fieldId,
  audience,
  lists,
  chosen,
}: {
  fieldId: string;
  audience: "all" | "lists";
  lists: Array<{ id: string; name: string }>;
  chosen: string[];
}) {
  const [mode, setMode] = useState(audience);
  const picked = new Set(chosen);
  return (
    <>
      <label htmlFor={fieldId}>Contacts</label>
      <select id={fieldId} name="audience" defaultValue={audience} onChange={(event) => setMode(event.target.value === "lists" ? "lists" : "all")}>
        <option value="all">All contacts</option>
        <option value="lists">Chosen lists</option>
      </select>
      <p className="muted">
        {mode === "lists"
          ? "A contact syncs only when it is on a checked list and Sync in HubSpot is on. A contact on none of those lists stays here."
          : "Every contact with Sync in HubSpot on is included. The lists below are saved, and they are used only when Contacts is Chosen lists."}
      </p>
      <fieldset className="hubspot-lists" data-active={mode === "lists" ? "true" : "false"}>
        <legend>Lists</legend>
        {lists.length ? lists.map((list) => (
          <label key={list.id} className="editor-check" htmlFor={`hubspot-list-${list.id}`}>
            <input id={`hubspot-list-${list.id}`} type="checkbox" name="listId" value={list.id} defaultChecked={picked.has(list.id)} />
            {list.name}
          </label>
        )) : <p className="muted">This organization has no lists yet.</p>}
      </fieldset>
    </>
  );
}
