"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { EditorDialog } from "@/components/EditorDialog";
import { applyUpdateAction, installExtensionAction, installModuleAction, removeItemAction, restoreBackupAction } from "@/app/admin/status/actions";
import type { AvailableExtension, StatusRow } from "@/lib/status";
import { sortStatusRows, type StatusSort } from "@/lib/status-sort";

type Backup = { id: string; label: string; created: string; includesDatabase: boolean; application?: boolean };

const ERRORS: Record<string, string> = {
  "not-ready": "That update was not applied. It is not the next update for this item.",
  build: "That update was not applied. It needs a new application build, and this screen cannot restart the site.",
  repository: "That update was not applied. This install cannot read the repository.",
  backup: "That update was not applied. The database backup could not be saved, so the installed files were left as they were.",
  restore: "That backup was not restored. The site was left as it was.",
  docs: "That update was not applied. The extension documentation did not pass the check, so the installed files were left as they were.",
  missing: "That extension was not installed. It is not available on this site.",
  installed: "That extension was not installed. It is already installed.",
  kept: "That module was not removed. It stays on this site.",
  required: "That extension was not removed. It is required and stays installed.",
  dependency: "That extension was not removed. Another extension depends on it.",
  "still-there": "That item was not removed. Its documentation is still in the manual.",
  "docs-missing": "That item was not installed. Its documentation is not on this server.",
};

function removeCopy(row: StatusRow) {
  const marker = "Disable leaves the files in place.";
  if (row.kind !== "extension" || !row.removeNote.includes(marker)) return <p>{row.removeNote}</p>;
  const id = row.id.slice(row.id.indexOf(":") + 1);
  const before = row.removeNote.replace(marker, "").trim();
  return (
    <>
      {before ? <p>{before}</p> : null}
      <p><Link href={`/admin/extensions/${id}`}>Disable</Link> leaves the files in place.</p>
    </>
  );
}

export function StatusBoard({ rows, available, backups, error, sortReady }: { rows: StatusRow[]; available: AvailableExtension[]; backups: Backup[]; error: string; sortReady: boolean }) {
  const [details, setDetails] = useState<string>("");
  const [update, setUpdate] = useState<string>("");
  const [install, setInstall] = useState<string>("");
  const [remove, setRemove] = useState<string>("");
  const [restore, setRestore] = useState<string>("");
  const detailRow = rows.find((row) => row.id === details);
  const updateRow = rows.find((row) => row.id === update);
  const installRow = available.find((row) => row.id === install);
  const removeRow = rows.find((row) => row.id === remove);
  const backup = backups.find((item) => item.id === restore);
  const message = ERRORS[error] || "";
  const [sort, setSort] = useState<StatusSort>("default");
  const [direction, setDirection] = useState<"asc" | "desc">("asc");
  const ordered = useMemo(() => sortReady ? sortStatusRows(rows, sort, direction) : rows, [rows, sort, direction, sortReady]);
  function chooseSort(next: StatusSort) {
    if (sort === next) {
      setDirection(direction === "asc" ? "desc" : "asc");
      return;
    }
    setSort(next);
    setDirection("asc");
  }
  return (
    <>
      {message ? <p className="error">{message}</p> : null}
      <div className="table-scroll"><table className="data-table">
        <thead>
          <tr>
            {sortReady ? <SortHeader label="Item" column="name" sort={sort} direction={direction} onSort={chooseSort} /> : <th>Item</th>}
            {sortReady ? <SortHeader label="Kind" column="kind" sort={sort} direction={direction} onSort={chooseSort} /> : <th>Kind</th>}
            {sortReady ? <SortHeader label="Installed" column="installed" sort={sort} direction={direction} onSort={chooseSort} /> : <th>Installed</th>}
            {sortReady ? <SortHeader label="Available" column="available" sort={sort} direction={direction} onSort={chooseSort} /> : <th>Available</th>}
            {sortReady ? <SortHeader label="Importance" column="importance" sort={sort} direction={direction} onSort={chooseSort} /> : <th>Importance</th>}
            <th></th>
          </tr>
        </thead>
        <tbody>
          {ordered.length ? ordered.map((row) => {
            const ready = row.candidates.some((item) => item.canApply);
            return (
              <tr key={row.id}>
                <td>{row.name}</td>
                <td>{row.kindLabel}</td>
                <td>{row.installed}</td>
                <td>{row.available}</td>
                <td>{row.importance}</td>
                <td><div className="row-actions">
                  <button type="button" className="secondary" onClick={() => setDetails(row.id)}>Details</button>
                  {ready ? <button type="button" onClick={() => setUpdate(row.id)}>Update</button> : null}
                  {row.canRemove ? <button type="button" className="secondary" onClick={() => setRemove(row.id)}>Remove</button> : null}
                  {row.reinstall ? <button type="button" onClick={() => setRemove(row.id)}>Install</button> : null}
                </div></td>
              </tr>
            );
          }) : <tr><td colSpan={6}>No installed items.</td></tr>}
        </tbody>
      </table></div>
      <section className="panel status-available">
        <h2>Available</h2>
        <p>These optional extensions are not installed on this site. Install asks first and turns the extension on.</p>
        {available.length ? (
          <div className="table-scroll"><table className="data-table">
            <thead><tr><th>Name</th><th>Version</th><th>Summary</th><th></th></tr></thead>
            <tbody>
              {available.map((row) => (
                <tr key={row.id}>
                  <td>{row.name}</td>
                  <td>{row.version}</td>
                  <td>{row.summary}</td>
                  <td><div className="row-actions">
                    {row.canApply ? <button type="button" onClick={() => setInstall(row.id)}>Install</button> : <span>{row.note || "This update needs a new application build. This screen cannot restart the site."}</span>}
                  </div></td>
                </tr>
              ))}
            </tbody>
          </table></div>
        ) : <p>No extensions are waiting to be installed.</p>}
      </section>
      <section className="panel">
        <h2>Backups</h2>
        {backups.length ? (
          <div className="table-scroll"><table className="data-table">
            <thead><tr><th>Backup</th><th>Saved</th><th></th></tr></thead>
            <tbody>
              {backups.map((item) => (
                <tr key={item.id}>
                  <td>{item.label}</td>
                  <td>{item.created}</td>
                  <td><div className="row-actions"><button type="button" className="secondary" onClick={() => setRestore(item.id)}>Restore</button></div></td>
                </tr>
              ))}
            </tbody>
          </table></div>
        ) : <p>A backup is saved on this server when an update is applied or an item is removed.</p>}
      </section>
      {detailRow ? (
        <EditorDialog title={detailRow.name} wide onClose={() => setDetails("")}>
          {[...detailRow.candidates, ...detailRow.waiting].map((item) => (
            <div key={item.releaseId} className="status-update">
              <p>This update adds {item.summary}</p>
              {item.documentation.length ? <p>Documentation: {item.documentation.join(", ")}.</p> : null}
              {item.waitReason ? <p>{item.waitReason}</p> : null}
            </div>
          ))}
          <p>Installed {detailRow.installed}.</p>
          {detailRow.manual.length ? detailRow.manual.map((section) => (
            <section key={section.id}>
              <h2>{section.parts.length ? section.title : <a href={`/admin/docs/section/${section.id}`}>{section.title}</a>}</h2>
              {section.parts.map((part, index) => {
                if (part.kind === "p") return <p key={index}>{part.text}</p>;
                if (part.kind === "ul") return <ul key={index}>{part.items.map((item) => <li key={item}>{item}</li>)}</ul>;
                return <table key={index}><thead><tr>{part.table.headers.map((header) => <th key={header}>{header}</th>)}</tr></thead><tbody>{part.table.rows.map((line) => <tr key={line[0]}><td>{line[0]}</td><td>{line[1]}</td></tr>)}</tbody></table>;
              })}
            </section>
          )) : <p>{detailRow.manualNote}</p>}
          {!detailRow.candidates.length && !detailRow.waiting.length && !detailRow.held.length ? <p>No update is waiting.</p> : null}
          {detailRow.candidates.map((item) => (
            <section key={item.releaseId}>
              <h2>{item.version} · {item.importance === "optional" ? "Optional" : item.importance === "recommended" ? "Recommended" : "Critical"}</h2>
              <p>{item.summary}</p>
              {item.levelNote ? <p>{item.levelNote}</p> : null}
              {item.canApply ? null : <p>This update needs a new application build. This screen cannot restart the site.</p>}
              <h2>Files</h2>
              <ul>{item.files.map((file) => <li key={file}>{file}</li>)}</ul>
              {item.documentation.length ? <><h2>Documentation</h2><ul>{item.documentation.map((line) => <li key={line}>{line}</li>)}</ul></> : detailRow.kind === "extension" ? <p>The documentation files are checked before this update is saved.</p> : null}
              {item.risks.length ? <><h2>Risks</h2><ul>{item.risks.map((line) => <li key={line}>{line}</li>)}</ul></> : null}
            </section>
          ))}
          {detailRow.waiting.map((item) => (
            <section key={item.releaseId}>
              <h2>{item.version}</h2>
              <p>{item.waitReason}</p>
            </section>
          ))}
          {detailRow.held.map((item) => (
            <section key={item.releaseId}>
              <h2>{item.version} · {item.importance === "optional" ? "Optional" : item.importance === "recommended" ? "Recommended" : "Critical"}</h2>
              <p>{item.summary}</p>
              {item.levelNote ? <p>{item.levelNote}</p> : null}
              <p>This update is not published. Another site cannot see it yet.</p>
              {item.risks.length ? <><h2>Risks</h2><ul>{item.risks.map((line) => <li key={line}>{line}</li>)}</ul></> : null}
            </section>
          ))}
          <p className="actions"><button type="button" className="dialog-primary" onClick={() => setDetails("")}>Done</button></p>
        </EditorDialog>
      ) : null}
      {updateRow ? (
        <EditorDialog title={`Update ${updateRow.name}`} wide onClose={() => setUpdate("")}>
          {updateRow.candidates.filter((item) => item.canApply).map((item) => (
            <form key={item.releaseId} action={applyUpdateAction}>
              <input type="hidden" name="itemId" value={updateRow.id} />
              <input type="hidden" name="releaseId" value={item.releaseId} />
              <h2>{item.version}</h2>
              <p>{item.summary}</p>
              {item.levelNote ? <p>{item.levelNote}</p> : null}
              <h2>Files</h2>
              <ul>{item.files.map((file) => <li key={file}>{file}</li>)}</ul>
              {updateRow.kind === "extension" ? <p>The documentation files are checked before this update is saved. A disabled extension stays off.</p> : null}
              {item.risks.length ? <><h2>Risks</h2><ul>{item.risks.map((line) => <li key={line}>{line}</li>)}</ul></> : <p>No risks are recorded.</p>}
              <p>{item.backupNote}</p>
              <p className="actions"><button type="submit">Update</button></p>
            </form>
          ))}
          <p className="actions"><button type="button" className="secondary" onClick={() => setUpdate("")}>Cancel</button></p>
        </EditorDialog>
      ) : null}
      {removeRow ? (
        <EditorDialog title={removeRow.reinstall ? `Install ${removeRow.name}` : `Remove ${removeRow.name}`} wide onClose={() => setRemove("")}>
          {removeRow.reinstall ? (
            <form action={installModuleAction}>
              <input type="hidden" name="itemId" value={removeRow.id} />
              <p>{removeRow.removeNote}</p>
              <p className="actions"><button type="submit">Install</button></p>
            </form>
          ) : (
            <form action={removeItemAction}>
              <input type="hidden" name="itemId" value={removeRow.id} />
              {removeCopy(removeRow)}
              {removeRow.usageNote ? <p>{removeRow.usageNote}</p> : null}
              <p>Before the documentation is deleted, Status saves a copy of those files. Restore, under Backups on this page, puts that copy back.</p>
              <p className="actions"><button type="submit">Remove</button></p>
            </form>
          )}
          <p className="actions"><button type="button" className="secondary" onClick={() => setRemove("")}>Cancel</button></p>
        </EditorDialog>
      ) : null}
      {installRow ? (
        <EditorDialog title={`Install ${installRow.name}`} wide onClose={() => setInstall("")}>
          <form action={installExtensionAction}>
            <input type="hidden" name="itemId" value={installRow.id} />
            <input type="hidden" name="releaseId" value={installRow.releaseId} />
            <h2>{installRow.version}</h2>
            <p>{installRow.summary}</p>
            {installRow.dependencies.length ? <p>Install also installs {installRow.dependencies.join(", ")}.</p> : null}
            <h2>Files</h2>
            <ul>{installRow.files.map((file) => <li key={file}>{file}</li>)}</ul>
            {installRow.documentation.length ? <><h2>Documentation</h2><ul>{installRow.documentation.map((line) => <li key={line}>{line}</li>)}</ul></> : <p>Install checks the documentation files before it copies anything. The new section has to appear in the manual.</p>}
            {installRow.risks.length ? <><h2>Risks</h2><ul>{installRow.risks.map((line) => <li key={line}>{line}</li>)}</ul></> : <p>No risks are recorded.</p>}
            <p>{installRow.releaseId ? "A backup of these files is saved on this server first. " : "The files are already on this server. "}Install records {installRow.name} as installed and turns it on.</p>
            <p className="actions"><button type="submit">Install</button></p>
          </form>
          <p className="actions"><button type="button" className="secondary" onClick={() => setInstall("")}>Cancel</button></p>
        </EditorDialog>
      ) : null}
      {backup ? (
        <EditorDialog title="Restore backup" onClose={() => setRestore("")}>
          <form action={restoreBackupAction}>
            <input type="hidden" name="backupId" value={backup.id} />
            {backup.application ? <p>Restore {backup.label}, saved {backup.created}. This site restarts on the build that was running when the backup was saved.</p> : <p>Restore {backup.label}, saved {backup.created}. The files from that backup are put back.</p>}
            {backup.application || !backup.includesDatabase ? <p>The database stays as it is.</p> : <p>The database is also restored. Content saved after that backup returns to that moment.</p>}
            <p className="actions"><button type="submit">Restore</button></p>
          </form>
          <p className="actions"><button type="button" className="secondary" onClick={() => setRestore("")}>Cancel</button></p>
        </EditorDialog>
      ) : null}
    </>
  );
}

function SortHeader({ label, column, sort, direction, onSort }: { label: string; column: StatusSort; sort: StatusSort; direction: "asc" | "desc"; onSort: (column: StatusSort) => void }) {
  const active = sort === column;
  return (
    <th aria-sort={active ? (direction === "asc" ? "ascending" : "descending") : "none"}>
      <button type="button" className="sort-button" onClick={() => onSort(column)}>{label}</button>
    </th>
  );
}
