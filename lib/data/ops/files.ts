import { query } from "../db";
import { createId, createToken, nowIso, sha256 } from "../ids";

import { OperationError, requireCompany } from "./shared";

export async function listLibraryFiles() {
  return query<Array<{ id: string; name: string; mime: string; bytes: number; visibility: string; folder_id: string | null; storage_key: string }>>(
    "SELECT id, name, mime, bytes, visibility, folder_id, storage_key FROM files ORDER BY created_at DESC",
  );
}

export async function listFileFolders() {
  return query<Array<{ id: string; parent_id: string | null; name: string }>>(
    "SELECT id, parent_id, name FROM file_folders ORDER BY name",
  );
}

export async function ensureRootFolder(name: string) {
  const existing = await query<Array<{ id: string; name: string }>>(
    "SELECT id, name FROM file_folders WHERE name = ? AND parent_id IS NULL",
    [name],
  );
  if (existing.length) return { id: existing[0].id, name: existing[0].name, parentId: "" };
  return createFileFolder(name, "");
}

export async function createFileFolder(name: string, parentId: string) {
  const clean = name.trim().replace(/[\\/]/g, "");
  if (!clean || clean.length > 80) throw new OperationError("Enter a folder name.");
  const parent = parentId || null;
  if (parent) {
    const found = await query<Array<{ id: string }>>("SELECT id FROM file_folders WHERE id = ?", [parent]);
    if (!found.length) throw new OperationError("That folder was not found.");
  }
  const existing = await query<Array<{ id: string }>>(
    "SELECT id FROM file_folders WHERE name = ? AND ((? IS NULL AND parent_id IS NULL) OR parent_id = ?)",
    [clean, parent, parent],
  );
  if (existing.length) throw new OperationError("That folder already exists.");
  const id = createId();
  await query("INSERT INTO file_folders (id, parent_id, name, created_at) VALUES (?, ?, ?, ?)", [id, parent, clean, nowIso()]);
  return { id, name: clean, parentId: parent || "" };
}

export async function moveLibraryFile(fileId: string, folderId: string) {
  const folder = folderId || null;
  if (folder) {
    const found = await query<Array<{ id: string }>>("SELECT id FROM file_folders WHERE id = ?", [folder]);
    if (!found.length) throw new OperationError("That folder was not found.");
  }
  const file = await getFile(fileId);
  if (!file) throw new OperationError("That image was not found.");
  await query("UPDATE files SET folder_id = ? WHERE id = ?", [folder, fileId]);
}

export async function imagePages(fileId: string) {
  const needle = `%/files/${fileId}%`;
  const rows = await query<Array<{ title: string }>>(
    "SELECT title FROM pages WHERE IFNULL(body_html, '') LIKE ? OR IFNULL(published_html, '') LIKE ? OR IFNULL(sections_json, '') LIKE ?",
    [needle, needle, needle],
  );
  return rows.map((row) => row.title);
}

export async function removeLibraryFile(fileId: string) {
  const file = await getFile(fileId);
  if (!file) throw new OperationError("That image was not found.");
  await query("DELETE FROM files WHERE id = ?", [fileId]);
  return file;
}

export async function replaceLibraryFile(fileId: string, input: { mime: string; bytes: number; storageKey: string }) {
  const file = await getFile(fileId);
  if (!file) throw new OperationError("That image was not found.");
  if (input.bytes > 20 * 1024 * 1024) throw new OperationError("Files must be 20 MB or smaller.");
  await query("UPDATE files SET mime = ?, bytes = ?, storage_key = ? WHERE id = ?", [input.mime, input.bytes, input.storageKey, fileId]);
  return file;
}

export async function saveFile(input: { companyId?: string | null; name: string; mime: string; bytes: number; visibility: string; storageKey: string; folderId?: string | null }) {
  if (input.bytes > 20 * 1024 * 1024) throw new OperationError("Files must be 20 MB or smaller.");
  const folder = input.folderId || null;
  if (folder) {
    const found = await query<Array<{ id: string }>>("SELECT id FROM file_folders WHERE id = ?", [folder]);
    if (!found.length) throw new OperationError("That folder was not found.");
  }
  const id = createId();
  await query(
    "INSERT INTO files (id, company_id, name, mime, bytes, visibility, storage_key, folder_id, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
    [id, input.companyId || null, input.name, input.mime, input.bytes, input.visibility, input.storageKey, folder, nowIso()],
  );
  return id;
}

export async function getFileByName(name: string) {
  const rows = await query<Array<Record<string, string | number | null>>>("SELECT * FROM files WHERE name = ? ORDER BY created_at DESC", [name]);
  return rows[0] || null;
}

export async function getFile(fileId: string, companyId?: string | null) {
  const rows = await query<Array<Record<string, string | number | null>>>("SELECT * FROM files WHERE id = ?", [fileId]);
  const file = rows[0];
  if (!file) return null;
  if (companyId && file.company_id && file.company_id !== companyId) return null;
  return file;
}

export async function listFiles(companyId: string) {
  requireCompany(companyId);
  return query<Array<Record<string, string | number>>>("SELECT id, name, mime, bytes, visibility FROM files WHERE company_id = ? ORDER BY created_at DESC", [companyId]);
}
