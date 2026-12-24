import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { writeZip } from "@/lib/backup-archive";
import { createId, nowIso } from "@/lib/data/ids";
import { getSetting, recordAudit, setSetting } from "@/lib/data/operations";
import { dumpDatabase, restoreDatabase } from "@/lib/status-store";
import { CUSTOM_PARTS, customPartDirectory, siteCustomRoot } from "@/lib/custom-site";
import { filesDirectory } from "@/lib/files-storage";
import { siteTimeZone } from "@/lib/site-time";

const DAY_MS = 24 * 60 * 60 * 1000;
const CODE_ENTRIES = [
  "app",
  "components",
  "lib",
  "core",
  "themes",
  "packages",
  "migrations",
  "install",
  "scripts",
  "package.json",
  "package-lock.json",
  "tsconfig.json",
  "next.config.mjs",
  "middleware.ts",
  "instrumentation.ts",
  "instrumentation.node.ts",
  "VERSIONING.md",
];

export type BackupKind = "daily" | "weekly" | "manual";
export type BackupStatus = "running" | "saved" | "failed";

export const BACKUP_STALE_MS = 20 * 60 * 1000;

export type SiteBackupRecord = {
  id: string;
  createdAt: string;
  database: boolean;
  files: boolean;
  code: boolean;
  kind: BackupKind;
  status: BackupStatus;
  error: string;
  host: string;
};

export function backupState(status: string | undefined, createdAt: string, now = Date.now(), staleMs = BACKUP_STALE_MS): BackupStatus {
  if (status === "failed") return "failed";
  if (status === "running") {
    const start = Date.parse(createdAt);
    if (!Number.isFinite(start) || now - start >= staleMs) return "failed";
    return "running";
  }
  return "saved";
}

function storedKind(value: unknown): BackupKind | "" {
  return value === "daily" || value === "weekly" || value === "manual" ? value : "";
}

function storedStatus(value: unknown): BackupStatus | "" {
  return value === "running" || value === "saved" || value === "failed" ? value : "";
}

export function backupWeekday(iso: string, timeZone: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("en-US", { timeZone: siteTimeZone(timeZone), weekday: "long" }).format(date);
}

export function automaticBackupKind(iso: string, timeZone: string): BackupKind {
  return backupWeekday(iso, timeZone) === "Sunday" ? "weekly" : "daily";
}

export function backupKindOf(record: { kind?: string; createdAt: string }, timeZone: string): BackupKind {
  return storedKind(record.kind) || automaticBackupKind(record.createdAt, timeZone);
}

export function backupKindLabel(kind: BackupKind) {
  if (kind === "weekly") return "Weekly";
  if (kind === "manual") return "Manual";
  return "Daily";
}

function monthLater(start: number) {
  const later = new Date(start);
  later.setUTCMonth(later.getUTCMonth() + 1);
  return later.getTime();
}

export function backupExpired(kind: BackupKind, createdAt: string, now: number) {
  const start = Date.parse(createdAt);
  if (!Number.isFinite(start)) return true;
  if (kind === "daily") return now - start >= 7 * DAY_MS;
  return now >= monthLater(start);
}

export function backupIsDue(lastIso: string | null, now: number, interval = DAY_MS) {
  if (!lastIso) return true;
  const last = Date.parse(lastIso);
  if (!Number.isFinite(last)) return true;
  return now - last >= interval;
}

export function defaultBackupDirectory() {
  if (process.env.SITE_BACKUP_DIR) return path.resolve(process.env.SITE_BACKUP_DIR);
  const home = process.env.HOME || "";
  if (process.env.NODE_ENV === "production" && home.startsWith("/home/")) return path.join(home, "smithworks-cp-backups");
  return path.join(process.cwd(), "var", "site-backups");
}

export function backupLocation(custom: string | null) {
  const trimmed = (custom || "").trim();
  if (!trimmed) return defaultBackupDirectory();
  if (!path.isAbsolute(trimmed)) throw new Error("The backup folder has to be a full path.");
  const resolved = path.resolve(trimmed);
  const root = path.parse(resolved).root;
  const cwd = path.resolve(process.cwd());
  const files = path.resolve(filesDirectory());
  if (resolved === root) throw new Error("Choose a folder for backups.");
  if (resolved === cwd || resolved.startsWith(cwd + path.sep)) throw new Error("Backups stay outside the application.");
  if (resolved === files || resolved.startsWith(files + path.sep) || files.startsWith(resolved + path.sep)) throw new Error("Backups stay outside the files folder.");
  return resolved;
}

function readRecord(directory: string, id: string): (Omit<SiteBackupRecord, "kind"> & { kind: BackupKind | "" }) | null {
  try {
    const parsed = JSON.parse(fs.readFileSync(path.join(directory, "backup.json"), "utf8")) as Partial<SiteBackupRecord>;
    if (!parsed.createdAt) return null;
    return {
      id,
      createdAt: String(parsed.createdAt),
      database: Boolean(parsed.database),
      files: Boolean(parsed.files),
      code: Boolean(parsed.code),
      kind: storedKind(parsed.kind),
      status: storedStatus(parsed.status) || "saved",
      error: typeof parsed.error === "string" ? parsed.error : "",
      host: typeof parsed.host === "string" ? parsed.host : "",
    };
  } catch {
    return null;
  }
}

function safeBackupDir(root: string, id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) throw new Error("That backup could not be restored.");
  const directory = path.resolve(root, id);
  if (directory !== path.join(path.resolve(root), id)) throw new Error("That backup could not be restored.");
  return directory;
}

export function copySiteCustom(customRoot: string, destination: string) {
  if (!customRoot) return;
  for (const part of CUSTOM_PARTS) {
    const source = customPartDirectory(customRoot, part);
    if (!source || !fs.existsSync(source)) continue;
    copyPath(source, path.join(destination, "custom", part));
  }
}

export function restoreSiteCustom(backupDir: string, customRoot: string) {
  const saved = path.join(backupDir, "custom");
  if (!customRoot || !fs.existsSync(saved)) return;
  for (const part of CUSTOM_PARTS) {
    const source = path.join(saved, part);
    if (!fs.existsSync(source)) continue;
    const destination = customPartDirectory(customRoot, part);
    if (!destination) continue;
    fs.rmSync(destination, { recursive: true, force: true });
    copyPath(source, destination);
  }
}

function copyPath(source: string, destination: string) {
  if (fs.statSync(source).isDirectory()) {
    fs.mkdirSync(destination, { recursive: true, mode: 0o700 });
    for (const name of fs.readdirSync(source)) {
      if (name === "node_modules" || name === ".next" || name === ".git" || name === "var") continue;
      copyPath(path.join(source, name), path.join(destination, name));
    }
    return;
  }
  fs.mkdirSync(path.dirname(destination), { recursive: true });
  fs.copyFileSync(source, destination);
}

function backupDirectory(root: string, id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return "";
  const directory = path.resolve(root, id);
  if (directory !== path.join(path.resolve(root), id)) return "";
  return directory;
}

export async function pruneSiteBackups(now = Date.now()) {
  const root = backupLocation(await getSetting("site_backup_dir"));
  if (!fs.existsSync(root)) return;
  const zone = siteTimeZone(await getSetting("site_timezone"));
  for (const name of fs.readdirSync(root)) {
    const record = readRecord(path.join(root, name), name);
    if (!record) continue;
    const kind = backupKindOf(record, zone);
    if (!backupExpired(kind, record.createdAt, now)) continue;
    const directory = backupDirectory(root, name);
    if (!directory) continue;
    try {
      if (!fs.lstatSync(directory).isDirectory()) continue;
      fs.rmSync(directory, { recursive: true, force: true });
    } catch {
      continue;
    }
  }
}

export async function listSiteBackups() {
  await pruneSiteBackups();
  const root = backupLocation(await getSetting("site_backup_dir"));
  if (!fs.existsSync(root)) return [];
  const zone = siteTimeZone(await getSetting("site_timezone"));
  const records: SiteBackupRecord[] = [];
  const now = Date.now();
  for (const name of fs.readdirSync(root)) {
    const directory = path.join(root, name);
    const record = readRecord(directory, name);
    if (!record) continue;
    const status = backupState(record.status, record.createdAt, now);
    const error = status === "failed" && record.status === "running" ? "The backup did not finish." : record.error;
    if (status !== record.status || error !== record.error) {
      const settled: SiteBackupRecord = { ...record, kind: backupKindOf(record, zone), status, error };
      try {
        fs.writeFileSync(path.join(directory, "backup.json"), JSON.stringify(settled));
      } catch {
        continue;
      }
      records.push(settled);
      continue;
    }
    records.push({ ...record, kind: backupKindOf(record, zone), status, error });
  }
  return records.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function createSiteBackup(actorId = "", source: "automatic" | "manual" = actorId ? "manual" : "automatic") {
  const root = backupLocation(await getSetting("site_backup_dir"));
  fs.mkdirSync(root, { recursive: true, mode: 0o700 });
  const id = createId();
  const directory = safeBackupDir(root, id);
  fs.mkdirSync(directory, { mode: 0o700 });
  try {
    await dumpDatabase(path.join(directory, "database.sql"));
    const filesSource = filesDirectory();
    const hasFiles = fs.existsSync(filesSource);
    if (hasFiles) copyPath(filesSource, path.join(directory, "files"));
    const codeDir = path.join(directory, "code");
    fs.mkdirSync(codeDir);
    for (const entry of CODE_ENTRIES) {
      const sourcePath = path.join(process.cwd(), entry);
      if (fs.existsSync(sourcePath)) copyPath(sourcePath, path.join(codeDir, entry));
    }
    copySiteCustom(siteCustomRoot(), directory);
    const createdAt = nowIso();
    const zone = siteTimeZone(await getSetting("site_timezone"));
    const kind: BackupKind = source === "manual" ? "manual" : automaticBackupKind(createdAt, zone);
    const record: SiteBackupRecord = { id, createdAt, database: true, files: hasFiles, code: true, kind, status: "saved", error: "", host: backupHost() };
    fs.writeFileSync(path.join(directory, "backup.json"), JSON.stringify(record));
    if (source === "automatic") await setSetting("site_backup_last", record.createdAt);
    await setSetting("site_backup_error", "");
    if (actorId) await recordAudit({ actorId, action: "backup.create", targetType: "backup", targetId: id, result: "ok", detail: { kind } });
    await pruneSiteBackups();
    return record;
  } catch (error) {
    fs.rmSync(directory, { recursive: true, force: true });
    throw error instanceof Error ? error : new Error("The backup could not be saved.");
  }
}

function backupHost() {
  try {
    return new URL(process.env.APP_BASE_URL || "").host;
  } catch {
    return "";
  }
}

function writeRecord(directory: string, record: SiteBackupRecord) {
  fs.writeFileSync(path.join(directory, "backup.json"), JSON.stringify(record));
}

export async function beginSiteBackup() {
  const running = (await listSiteBackups()).some((record) => record.status === "running");
  if (running) throw new Error("A backup is already running.");
  const root = backupLocation(await getSetting("site_backup_dir"));
  fs.mkdirSync(root, { recursive: true, mode: 0o700 });
  const id = createId();
  const directory = safeBackupDir(root, id);
  fs.mkdirSync(directory, { mode: 0o700 });
  const record: SiteBackupRecord = {
    id,
    createdAt: nowIso(),
    database: false,
    files: false,
    code: false,
    kind: "manual",
    status: "running",
    error: "",
    host: backupHost(),
  };
  writeRecord(directory, record);
  return record;
}

export async function finishSiteBackup(id: string, actorId: string) {
  const root = backupLocation(await getSetting("site_backup_dir"));
  const directory = safeBackupDir(root, id);
  const current = readRecord(directory, id);
  if (!current || current.status !== "running") return;
  const kind = current.kind || "manual";
  try {
    await dumpDatabase(path.join(directory, "database.sql"));
    const filesSource = filesDirectory();
    const hasFiles = fs.existsSync(filesSource);
    if (hasFiles) copyPath(filesSource, path.join(directory, "files"));
    const codeDir = path.join(directory, "code");
    fs.mkdirSync(codeDir);
    for (const entry of CODE_ENTRIES) {
      const sourcePath = path.join(process.cwd(), entry);
      if (fs.existsSync(sourcePath)) copyPath(sourcePath, path.join(codeDir, entry));
    }
    copySiteCustom(siteCustomRoot(), directory);
    const record: SiteBackupRecord = {
      id,
      createdAt: current.createdAt,
      database: true,
      files: hasFiles,
      code: true,
      kind,
      status: "saved",
      error: "",
      host: current.host || backupHost(),
    };
    writeRecord(directory, record);
    await setSetting("site_backup_error", "");
    if (actorId) await recordAudit({ actorId, action: "backup.create", targetType: "backup", targetId: id, result: "ok", detail: { kind } });
    await pruneSiteBackups();
  } catch (error) {
    for (const name of ["database.sql", "files", "code"]) fs.rmSync(path.join(directory, name), { recursive: true, force: true });
    const message = error instanceof Error ? error.message : "The backup could not be saved.";
    writeRecord(directory, {
      id,
      createdAt: current.createdAt,
      database: false,
      files: false,
      code: false,
      kind,
      status: "failed",
      error: message,
      host: current.host || backupHost(),
    });
    await setSetting("site_backup_error", message).catch(() => undefined);
  }
}

export async function prepareBackupDownload(id: string, part: "database" | "code" | "files" | "all") {
  const root = backupLocation(await getSetting("site_backup_dir"));
  const directory = safeBackupDir(root, id);
  const record = readRecord(directory, id);
  if (!record || backupState(record.status, record.createdAt) !== "saved") throw new Error("That backup is not ready to download.");
  const zone = siteTimeZone(await getSetting("site_timezone"));
  const date = new Intl.DateTimeFormat("en-CA", { timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(record.createdAt));
  if (part === "database") {
    const file = path.join(directory, "database.sql");
    if (!record.database || !fs.existsSync(file)) throw new Error("That backup has no database.");
    return { path: file, filename: `backup-${date}-database.sql`, type: "application/sql", remove: false };
  }
  const wanted = part === "code" ? ["code", "custom"] : part === "files" ? ["files"] : ["database.sql", "files", "code", "custom", "backup.json"];
  const names = wanted.filter((name) => fs.existsSync(path.join(directory, name)));
  if (part === "code" && (!record.code || !names.length)) throw new Error("That backup has no code.");
  if (part === "files" && (!record.files || !names.length)) throw new Error("That backup has no files.");
  if (!names.length) throw new Error("That backup could not be downloaded.");
  const destination = path.join(os.tmpdir(), `swcp-${id}-${part}-${Date.now()}.zip`);
  writeZip(destination, directory, names);
  const label = part === "all" ? "whole" : part;
  return { path: destination, filename: `backup-${date}-${label}.zip`, type: "application/zip", remove: true };
}

export async function restoreSiteBackup(id: string, actorId: string) {
  const root = backupLocation(await getSetting("site_backup_dir"));
  const directory = safeBackupDir(root, id);
  const record = readRecord(directory, id);
  if (!record?.database) throw new Error("That backup could not be restored.");
  await restoreDatabase(path.join(directory, "database.sql"));
  const savedFiles = path.join(directory, "files");
  if (fs.existsSync(savedFiles)) {
    const destination = filesDirectory();
    fs.mkdirSync(destination, { recursive: true, mode: 0o700 });
    copyPath(savedFiles, destination);
  }
  restoreSiteCustom(directory, siteCustomRoot());
  await recordAudit({ actorId, action: "backup.restore", targetType: "backup", targetId: id, result: "ok" });
}

export async function storedBackupDirectory(id: string) {
  const root = backupLocation(await getSetting("site_backup_dir"));
  return safeBackupDir(root, id);
}

export async function runDueSiteBackup() {
  await pruneSiteBackups().catch(() => undefined);
  if ((await getSetting("site_backup")) === "off") return;
  const now = Date.now();
  if (!backupIsDue(await getSetting("site_backup_last"), now)) return;
  if (!backupIsDue(await getSetting("site_backup_attempt"), now, 60 * 60 * 1000)) return;
  await setSetting("site_backup_attempt", new Date(now).toISOString());
  try {
    await createSiteBackup();
  } catch (error) {
    const message = error instanceof Error ? error.message : "The backup could not be saved.";
    await setSetting("site_backup_error", message).catch(() => undefined);
  }
}
