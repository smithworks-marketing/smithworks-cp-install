"use client";

import { useState } from "react";
import { saveExtensionAccessAction } from "@/app/admin/extensions/actions";
import { FieldHelp } from "@/components/FieldHelp";
import { ACCESS_ROLES, HELP_EXTRA_ROLES } from "@/lib/extension-access";
import { roleLabel } from "@/lib/data/permissions";

export function ExtensionAccessForm({ id, rows, canEdit, helpRoles = [], scope = "" }: { id: string; rows: Array<{ key: string; label: string; role: string; roleName: string }>; canEdit: boolean; helpRoles?: string[]; scope?: string }) {
  const [values, setValues] = useState(() => Object.fromEntries(rows.map((row) => [row.key, row.role])));
  const [checked, setChecked] = useState(() => new Set(helpRoles));
  const helpDirty = id === "get-help" && (checked.size !== helpRoles.length || helpRoles.some((role) => !checked.has(role)));
  const dirty = helpDirty || rows.some((row) => (id === "get-help" && row.key === "use" ? false : values[row.key] !== row.role));
  return (
    <form action={saveExtensionAccessAction} className="panel">
      <input type="hidden" name="id" value={id} />
      {scope ? <input type="hidden" name="scope" value={scope} /> : null}
      {rows.map((row) => (
        <div key={row.key}>
          <div className="label-row">
            <label htmlFor={`access-${row.key}`}>{row.label}</label>
            {id === "search" && row.key === "use" ? <FieldHelp label="Use extension" text="Chooses the lowest role that can search, besides Staff. Authenticated User lets every signed-in person search. Anonymous User lets everyone search, including visitors who are not signed in." /> : null}
          </div>
          {canEdit && id === "get-help" && row.key === "use" ? (
            <div className="help-role-list">
              {HELP_EXTRA_ROLES.map((role) => (
                <label key={role}>
                  <input
                    type="checkbox"
                    name="help-role"
                    value={role}
                    checked={checked.has(role)}
                    onChange={(event) => setChecked((current) => {
                      const next = new Set(current);
                      if (event.target.checked) next.add(role);
                      else next.delete(role);
                      return next;
                    })}
                  />
                  {roleLabel(role)}
                </label>
              ))}
            </div>
          ) : canEdit ? (
            <select id={`access-${row.key}`} name={row.key} value={values[row.key] || row.role} onChange={(event) => setValues((current) => ({ ...current, [row.key]: event.target.value }))}>
              {((id === "search" && row.key === "use") || (id === "five-star" && row.key === "use") || (id === "keep-alive" && row.key === "use") ? [...ACCESS_ROLES, "anonymous"] : ACCESS_ROLES).map((role) => <option key={role} value={role}>{roleLabel(role)}</option>)}
            </select>
          ) : <p>{row.key === "use" && id === "get-help" ? helpRoles.map((role) => roleLabel(role)).filter(Boolean).join(", ") || "None" : row.roleName}</p>}
        </div>
      ))}
      {id === "get-help" ? null : <p>Staff can always do these. The role shown here is the one that can do it besides Staff.</p>}
      {canEdit ? <p className="actions"><button type="submit" disabled={!dirty}>Save access</button></p> : null}
    </form>
  );
}
