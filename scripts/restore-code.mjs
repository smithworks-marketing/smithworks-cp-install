import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const SKIP_DIRS = new Set(["node_modules", ".next", ".git", "var"]);
const SKIP_FILES = new Set([".env", ".env.local", ".env.production", ".env.development", ".env.test"]);

export function defaultBackupRoot() {
  if (process.env.SITE_BACKUP_DIR) return path.resolve(process.env.SITE_BACKUP_DIR);
  const home = process.env.HOME || "";
  if (process.env.NODE_ENV === "production" && home.startsWith("/home/")) return path.join(home, "smithworks-cp-backups");
  return path.join(process.cwd(), "var", "site-backups");
}

export function readSavedCodeBackups(root) {
  if (!root || !fs.existsSync(root)) return [];
  const found = [];
  for (const name of fs.readdirSync(root)) {
    if (!/^[0-9a-f-]{36}$/i.test(name)) continue;
    const directory = path.resolve(root, name);
    if (directory !== path.join(path.resolve(root), name)) continue;
    let record;
    try {
      record = JSON.parse(fs.readFileSync(path.join(directory, "backup.json"), "utf8"));
    } catch {
      continue;
    }
    if (record.status && record.status !== "saved") continue;
    if (!record.code || !fs.existsSync(path.join(directory, "code"))) continue;
    found.push({ id: name, createdAt: String(record.createdAt || ""), directory });
  }
  return found.sort((left, right) => right.createdAt.localeCompare(left.createdAt));
}

export function chooseCodeBackup(root, id = "") {
  const saved = readSavedCodeBackups(root);
  if (id) {
    const match = saved.find((item) => item.id === id);
    if (!match) throw new Error("That backup has no code to restore.");
    return match;
  }
  if (!saved[0]) throw new Error("No saved backup has code to restore.");
  return saved[0];
}

function skipped(name) {
  return SKIP_DIRS.has(name) || SKIP_FILES.has(name);
}

function walk(source, visit) {
  const stat = fs.lstatSync(source);
  if (stat.isSymbolicLink()) return;
  if (stat.isDirectory()) {
    for (const name of fs.readdirSync(source)) {
      if (SKIP_DIRS.has(name)) continue;
      walk(path.join(source, name), visit);
    }
    return;
  }
  if (SKIP_FILES.has(path.basename(source))) return;
  visit(source);
}

export function restoreCode({ root, id = "", dest, apply = false, build = false }) {
  if (build && !apply) throw new Error("A build follows a copy.");
  const backup = chooseCodeBackup(root, id);
  const source = path.resolve(backup.directory, "code");
  const target = path.resolve(dest || "");
  if (!dest) throw new Error("Pass the destination folder.");
  if (target === source || target.startsWith(source + path.sep) || source.startsWith(target + path.sep)) {
    throw new Error("The destination has to be outside the backup.");
  }
  if (!fs.existsSync(target) || !fs.statSync(target).isDirectory()) throw new Error("The destination folder does not exist.");
  const files = [];
  walk(source, (file) => files.push(path.relative(source, file)));
  if (apply) {
    for (const relative of files) {
      const from = path.join(source, relative);
      const to = path.join(target, relative);
      if (skipped(path.basename(to))) continue;
      fs.mkdirSync(path.dirname(to), { recursive: true });
      fs.copyFileSync(from, to);
    }
    if (build) {
      const install = spawnSync("npm", ["ci"], { cwd: target, stdio: "inherit" });
      if (install.status !== 0) throw new Error("npm ci did not finish.");
      const built = spawnSync("npm", ["run", "build"], { cwd: target, stdio: "inherit" });
      if (built.status !== 0) throw new Error("The build did not finish.");
    }
  }
  return { id: backup.id, dest: target, files: files.length, apply, build };
}

function option(name) {
  const index = process.argv.indexOf(name);
  if (index === -1) return "";
  return process.argv[index + 1] || "";
}

function main() {
  try {
    const result = restoreCode({
      root: option("--root") || defaultBackupRoot(),
      id: option("--backup"),
      dest: option("--dest"),
      apply: process.argv.includes("--apply"),
      build: process.argv.includes("--build"),
    });
    const verb = result.apply ? "Copied" : "Would copy";
    console.log(`${verb} ${result.files} files from ${result.id} into ${result.dest}.`);
    if (result.apply && !result.build) console.log("Build and restart the site process.");
    if (result.build) console.log("Restart the site process.");
  } catch (error) {
    console.error(error instanceof Error ? error.message : "The code could not be restored.");
    process.exitCode = 1;
  }
}

if (process.argv[1] && process.argv[1].endsWith(`${path.sep}restore-code.mjs`)) main();
