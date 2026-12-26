import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const VERSION = /^\d+\.\d+\.\d+$/;

export function coreUpdaterScript(cwd = process.cwd()) {
  const configured = process.env.CORE_UPDATER || "";
  if (configured) return configured;
  const fallback = path.resolve(cwd, "..", "..", "..", "..", "core-updater", "request.mjs");
  return fs.existsSync(fallback) ? fallback : "";
}

export function coreBackupRoot() {
  const updater = coreUpdaterScript();
  if (!updater) return "";
  return path.resolve(path.dirname(updater), "..", "core-backups");
}

export function runningHostVersion(cwd = process.cwd()) {
  const versionDir = path.dirname(path.resolve(cwd));
  const id = path.basename(versionDir);
  if (!ID.test(id) || path.basename(path.dirname(versionDir)) !== "versions") return "";
  return id;
}

export function writeCoreBackup(input: { id: string; hostVersion: string; core: string }) {
  const root = coreBackupRoot();
  if (!root || !ID.test(input.id) || !ID.test(input.hostVersion) || !VERSION.test(input.core)) throw new Error("The backup could not be saved.");
  const directory = path.resolve(root, input.id);
  if (!directory.startsWith(path.resolve(root) + path.sep)) throw new Error("The backup could not be saved.");
  fs.mkdirSync(directory, { recursive: true, mode: 0o700 });
  fs.writeFileSync(path.join(directory, "record.json"), JSON.stringify({ hostVersion: input.hostVersion, core: input.core }));
  return directory;
}

export function readCoreBackupRecord(directory: string) {
  const root = coreBackupRoot();
  if (!root) return null;
  const resolved = path.resolve(directory);
  if (!resolved.startsWith(path.resolve(root) + path.sep)) return null;
  const file = path.join(resolved, "record.json");
  if (!fs.existsSync(file)) return null;
  try {
    const parsed = JSON.parse(fs.readFileSync(file, "utf8")) as { hostVersion?: unknown; core?: unknown };
    if (typeof parsed.hostVersion !== "string" || !ID.test(parsed.hostVersion)) return null;
    if (typeof parsed.core !== "string" || !VERSION.test(parsed.core)) return null;
    return { hostVersion: parsed.hostVersion, core: parsed.core };
  } catch {
    return null;
  }
}

export type SavedCoreBuild = { id: string; hostVersion: string; core: string; savedAt: number };

export function listSavedCoreBuilds() {
  const root = coreBackupRoot();
  if (!root || !fs.existsSync(root)) return [];
  const found: SavedCoreBuild[] = [];
  for (const name of fs.readdirSync(root)) {
    if (!ID.test(name)) continue;
    const directory = path.resolve(root, name);
    if (directory !== path.join(path.resolve(root), name)) continue;
    const record = readCoreBackupRecord(directory);
    if (!record) continue;
    let savedAt = 0;
    try {
      savedAt = fs.statSync(path.join(directory, "record.json")).mtimeMs;
    } catch {
      savedAt = 0;
    }
    found.push({ id: name, hostVersion: record.hostVersion, core: record.core, savedAt });
  }
  return found.sort((left, right) => right.savedAt - left.savedAt || right.id.localeCompare(left.id));
}

export function hostBuildReady(hostVersion: string) {
  const updater = coreUpdaterScript();
  if (!updater || !ID.test(hostVersion)) return false;
  const versions = path.resolve(path.dirname(updater), "..", "hbuilds", "versions");
  const file = path.resolve(versions, hostVersion, "nodejs", "package.json");
  return file.startsWith(versions + path.sep) && fs.existsSync(file);
}

export function previousCoreBuild(running = runningHostVersion()) {
  const [latest] = listSavedCoreBuilds();
  if (!latest || latest.hostVersion === running || !hostBuildReady(latest.hostVersion)) return null;
  return latest;
}

export function restoreCoreBuild(hostVersion: string) {
  const updater = coreUpdaterScript();
  const besideSelf = updater ? path.join(path.dirname(updater), "core-restore.mjs") : "";
  const local = path.join(process.cwd(), "scripts", "core-restore.mjs");
  const beside = updater ? path.join(path.dirname(updater), "restore.mjs") : "";
  const script = fs.existsSync(besideSelf) ? besideSelf : fs.existsSync(local) ? local : beside;
  if (!script || !fs.existsSync(script) || !hostBuildReady(hostVersion)) throw new Error("That backup could not be restored.");
  const result = spawnSync(process.execPath, [script, hostVersion], { encoding: "utf8", timeout: 60_000 });
  if (result.status !== 0) throw new Error("That backup could not be restored.");
}
