import { timingSafeEqual } from "node:crypto";
import { execFile } from "node:child_process";
import { extractZip, listZip } from "@/lib/backup-archive";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { createId } from "@/lib/data/ids";
import { filesDirectory } from "@/lib/files-storage";
import { restoreDatabase } from "@/lib/status-store";

const exec = promisify(execFile);
const SKIP = new Set(["node_modules", ".next", ".git", "var", ".env", ".env.local", ".env.production", ".env.development", ".env.test"]);

export type BackupParts = { database: boolean; files: boolean; code: boolean };

export function backupPartSentence(parts: BackupParts) {
  const names = [parts.database ? "the database" : "", parts.files ? "the files" : "", parts.code ? "the code" : ""].filter(Boolean);
  if (!names.length) return "This backup has nothing to restore.";
  if (names.length === 1) return `This backup contains ${names[0]}.`;
  if (names.length === 2) return `This backup contains ${names[0]} and ${names[1]}.`;
  return `This backup contains ${names.slice(0, -1).join(", ")}, and ${names[names.length - 1]}.`;
}

export function partsFromNames(names: string[]): BackupParts {
  return {
    database: names.some((name) => name === "database.sql" || name.endsWith("/database.sql")),
    files: names.some((name) => name === "files" || name.startsWith("files/")),
    code: names.some((name) => name === "code" || name.startsWith("code/")),
  };
}

function restoreRoot() {
  return path.join(os.tmpdir(), "swcp-setup-restore");
}

export function restoreProofMatches(proof: string, id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return false;
  const left = Buffer.from(proof);
  const right = Buffer.from(id);
  if (left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}

function safeId(id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) throw new Error("That backup could not be restored.");
  const directory = path.resolve(restoreRoot(), id);
  if (directory !== path.join(restoreRoot(), id)) throw new Error("That backup could not be restored.");
  return directory;
}

export function readPendingRestore(id: string) {
  const directory = safeId(id);
  const record = JSON.parse(fs.readFileSync(path.join(directory, "pending.json"), "utf8")) as { parts?: BackupParts };
  const parts = record.parts;
  if (!parts) throw new Error("That backup could not be restored.");
  return { directory, parts };
}

export function discardPendingRestore(id: string) {
  fs.rmSync(safeId(id), { recursive: true, force: true });
}

export async function stageBackupUpload(bytes: Buffer) {
  const id = createId();
  const directory = safeId(id);
  fs.mkdirSync(directory, { recursive: true, mode: 0o700 });
  const zip = path.join(directory, "backup.zip");
  fs.writeFileSync(zip, bytes, { mode: 0o600 });
  let names: string[] = [];
  try {
    names = listZip(zip);
  } catch {
    fs.rmSync(directory, { recursive: true, force: true });
    throw new Error("Upload the whole backup zip. The separate Database, Code, and Files downloads are not used here.");
  }
  const parts = partsFromNames(names);
  if (!parts.database) {
    fs.rmSync(directory, { recursive: true, force: true });
    throw new Error("This zip has no database. Upload the whole backup.");
  }
  fs.writeFileSync(path.join(directory, "pending.json"), JSON.stringify({ parts }), { mode: 0o600 });
  return { id, parts };
}

function unzipBackup(directory: string) {
  const dest = path.join(directory, "unpacked");
  fs.rmSync(dest, { recursive: true, force: true });
  fs.mkdirSync(dest, { recursive: true, mode: 0o700 });
  extractZip(path.join(directory, "backup.zip"), dest);
  return dest;
}

function copyTree(source: string, destination: string, includeBuild = false) {
  if (!fs.existsSync(source)) return;
  const stat = fs.lstatSync(source);
  if (stat.isSymbolicLink()) return;
  if (stat.isDirectory()) {
    fs.mkdirSync(destination, { recursive: true });
    for (const name of fs.readdirSync(source)) {
      if (SKIP.has(name) && !(includeBuild && name === ".next")) continue;
      copyTree(path.join(source, name), path.join(destination, name), includeBuild);
    }
    return;
  }
  if (SKIP.has(path.basename(source))) return;
  fs.mkdirSync(path.dirname(destination), { recursive: true });
  fs.copyFileSync(source, destination);
}

export async function buildStagedCode(staging: string) {
  await exec("npm", ["ci"], { cwd: staging, timeout: 600000 });
  await exec("npm", ["run", "build"], { cwd: staging, timeout: 600000 });
}

export async function prepareRestoredCode(codeDir: string, build: (staging: string) => Promise<void> = buildStagedCode) {
  const staging = fs.mkdtempSync(path.join(os.tmpdir(), "swcp-code-"));
  try {
    copyTree(codeDir, staging);
    await build(staging);
    return staging;
  } catch (error) {
    fs.rmSync(staging, { recursive: true, force: true });
    throw error;
  }
}

export function commitRestoredCode(staging: string, dest: string) {
  copyTree(staging, dest, true);
  fs.rmSync(staging, { recursive: true, force: true });
}

export async function applyPendingRestore(id: string, options?: { dest?: string; files?: string; build?: (staging: string) => Promise<void>; code?: boolean; replaceFiles?: boolean }) {
  const { directory, parts } = readPendingRestore(id);
  const unpacked = await unzipBackup(directory);
  const codeDir = path.join(unpacked, "code");
  const staging = options?.code !== false && parts.code && fs.existsSync(codeDir) ? await prepareRestoredCode(codeDir, options?.build) : "";
  try {
    if (parts.database) await restoreDatabase(path.join(unpacked, "database.sql"));
    if (parts.files) {
      const destination = options?.files || filesDirectory();
      if (options?.replaceFiles) {
        fs.rmSync(destination, { recursive: true, force: true });
        fs.mkdirSync(destination, { recursive: true, mode: 0o700 });
      }
      copyTree(path.join(unpacked, "files"), destination);
    }
    if (staging) commitRestoredCode(staging, options?.dest || process.cwd());
  } catch (error) {
    if (staging) fs.rmSync(staging, { recursive: true, force: true });
    throw error;
  }
  fs.rmSync(directory, { recursive: true, force: true });
  return { ...parts, code: Boolean(staging) };
}

export async function applyStoredBackupCode(codeDir: string, dest = process.cwd()) {
  if (!fs.existsSync(codeDir)) return false;
  const staging = await prepareRestoredCode(codeDir);
  commitRestoredCode(staging, dest);
  return true;
}
