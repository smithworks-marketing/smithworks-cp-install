"use client";

import { useMemo, useState } from "react";
import { keyAction, unblockApiKeyAction } from "@/app/admin/actions";
import { EditorDialog } from "@/components/EditorDialog";

export type KeyRow = {
  id: string;
  name: string;
  person: string;
  personId: string;
  role: string;
  expires: string;
  expiresSort: string;
  revoked: boolean;
};

export type BlockedPerson = { id: string; name: string; email: string };

type KeySort = "name" | "person" | "role" | "expires";
type BlockSort = "name" | "email";
type Direction = "asc" | "desc";

export function KeysIndex({ keys, blocked, canManage, error }: { keys: KeyRow[]; blocked: BlockedPerson[]; canManage: boolean; error: string }) {
  const [tab, setTab] = useState<"keys" | "blocked">("keys");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<KeySort>("name");
  const [direction, setDirection] = useState<Direction>("asc");
  const [blockSort, setBlockSort] = useState<BlockSort>("name");
  const [blockDirection, setBlockDirection] = useState<Direction>("asc");
  const [revokeId, setRevokeId] = useState("");
  const [unblockId, setUnblockId] = useState("");
  const needle = query.trim().toLowerCase();
  const visible = useMemo(() => {
    const rows = keys.filter((key) => !needle || [key.name, key.person, key.role, key.expires].join(" ").toLowerCase().includes(needle));
    const factor = direction === "asc" ? 1 : -1;
    return rows.sort((a, b) => compare(sort === "expires" ? a.expiresSort : a[sort], sort === "expires" ? b.expiresSort : b[sort]) * factor);
  }, [keys, needle, sort, direction]);
  const blockedRows = useMemo(() => {
    const rows = blocked.filter((person) => !needle || `${person.name} ${person.email}`.toLowerCase().includes(needle));
    const factor = blockDirection === "asc" ? 1 : -1;
    return rows.sort((a, b) => compare(a[blockSort], b[blockSort]) * factor);
  }, [blocked, needle, blockSort, blockDirection]);
  const chosen = keys.find((key) => key.id === revokeId);
  const held = blocked.find((person) => person.id === unblockId);

  function chooseSort(next: KeySort) {
    if (sort === next) {
      setDirection(direction === "asc" ? "desc" : "asc");
      return;
    }
    setSort(next);
    setDirection(next === "expires" ? "desc" : "asc");
  }

  function chooseBlockSort(next: BlockSort) {
    if (blockSort === next) {
      setBlockDirection(blockDirection === "asc" ? "desc" : "asc");
      return;
    }
    setBlockSort(next);
    setBlockDirection("asc");
  }

  return (
    <>
      <div className="admin-tabs" role="tablist" aria-label="API keys">
        <button type="button" role="tab" aria-selected={tab === "keys"} aria-current={tab === "keys" ? "page" : undefined} onClick={() => { setTab("keys"); setQuery(""); }}>Keys</button>
        <button type="button" role="tab" aria-selected={tab === "blocked"} aria-current={tab === "blocked" ? "page" : undefined} onClick={() => { setTab("blocked"); setQuery(""); }}>Blocked</button>
      </div>
      {error ? <p className="error">{error}</p> : null}
      <form className="panel" onSubmit={(event) => event.preventDefault()}>
        <label htmlFor="key-q">Search</label>
        <input id="key-q" value={query} onChange={(event) => setQuery(event.target.value)} placeholder={tab === "keys" ? "Name, person, or role" : "Name or email"} />
      </form>
      {tab === "keys" ? (
        <div className="table-scroll"><table className="data-table">
          <thead>
            <tr>
              <SortHeader label="Name" column="name" sort={sort} direction={direction} onSort={chooseSort} />
              <SortHeader label="Person" column="person" sort={sort} direction={direction} onSort={chooseSort} />
              <SortHeader label="Role" column="role" sort={sort} direction={direction} onSort={chooseSort} />
              <SortHeader label="Expires" column="expires" sort={sort} direction={direction} onSort={chooseSort} />
              <th></th>
            </tr>
          </thead>
          <tbody>
            {visible.length ? visible.map((key) => (
              <tr key={key.id}>
                <td>{key.name}</td>
                <td>{key.person}</td>
                <td>{key.role}</td>
                <td>{key.expires}</td>
                <td>
                  {canManage && !key.revoked ? <button type="button" className="secondary" onClick={() => setRevokeId(key.id)}>Revoke</button> : null}
                </td>
              </tr>
            )) : <tr><td colSpan={5}>{keys.length ? "No keys match." : "No keys yet."}</td></tr>}
          </tbody>
        </table></div>
      ) : (
        <div className="table-scroll"><table className="data-table">
          <thead>
            <tr>
              <SortHeader label="Name" column="name" sort={blockSort} direction={blockDirection} onSort={chooseBlockSort} />
              <SortHeader label="Email" column="email" sort={blockSort} direction={blockDirection} onSort={chooseBlockSort} />
              <th></th>
            </tr>
          </thead>
          <tbody>
            {blockedRows.length ? blockedRows.map((person) => (
              <tr key={person.id}>
                <td>{person.name}</td>
                <td>{person.email}</td>
                <td>{canManage ? <button type="button" className="secondary" onClick={() => setUnblockId(person.id)}>Remove block</button> : null}</td>
              </tr>
            )) : <tr><td colSpan={3}>{blocked.length ? "No people match." : "No one is blocked."}</td></tr>}
          </tbody>
        </table></div>
      )}
      {chosen ? (
        <EditorDialog title="Revoke this key?" onClose={() => setRevokeId("")}>
          <p>Revoke {chosen.name}{chosen.person !== "—" ? ` for ${chosen.person}` : ""}? It stops working.</p>
          <form action={keyAction} className="actions">
            <input type="hidden" name="id" value={chosen.id} />
            <input type="hidden" name="intent" value="revoke" />
            <button type="button" className="dialog-secondary" onClick={() => setRevokeId("")}>Cancel</button>
            <button type="submit" className="dialog-primary">Revoke this key</button>
            {chosen.personId ? <button type="submit" className="dialog-secondary" onClick={(event) => { const field = event.currentTarget.form?.querySelector<HTMLInputElement>("input[name=intent]"); if (field) field.value = "block"; }}>Block {chosen.person} from having a key</button> : null}
          </form>
        </EditorDialog>
      ) : null}
      {held ? (
        <EditorDialog title="Remove this block?" onClose={() => setUnblockId("")}>
          <p>Remove the block for {held.name}? They can have a key again if their role allows it. Keys that were revoked stay revoked.</p>
          <form action={unblockApiKeyAction} className="actions">
            <input type="hidden" name="personId" value={held.id} />
            <button type="button" className="dialog-secondary" onClick={() => setUnblockId("")}>Cancel</button>
            <button type="submit" className="dialog-primary">Remove block</button>
          </form>
        </EditorDialog>
      ) : null}
    </>
  );
}

function compare(left: string, right: string) {
  return left.localeCompare(right, "en", { sensitivity: "base" });
}

function SortHeader<T extends string>({ label, column, sort, direction, onSort }: { label: string; column: T; sort: T; direction: Direction; onSort: (column: T) => void }) {
  const active = sort === column;
  return (
    <th aria-sort={active ? (direction === "asc" ? "ascending" : "descending") : "none"}>
      <button type="button" className="sort-button" onClick={() => onSort(column)}>{label}</button>
    </th>
  );
}
