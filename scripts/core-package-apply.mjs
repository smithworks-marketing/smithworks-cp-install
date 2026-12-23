import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const version = process.argv[2] || "";
const rollback = process.argv[3] === "rollback";
const root = process.cwd();
const stateFile = path.join(root, "var", "core-update-state.json");
const VERSION = /^\d+\.\d+\.\d+$/;
const PACKAGE_ENTRIES = [
  "app",
  "components",
  "lib",
  "core",
  "themes",
  "packages",
  "migrations",
  "install",
  "scripts",
  "public",
  "package.json",
  "package-lock.json",
  "tsconfig.json",
  "next.config.mjs",
  "middleware.ts",
  "instrumentation.ts",
  "instrumentation.node.ts",
  "VERSIONING.md",
];
const SKIP = new Set(["node_modules", ".next", ".git", "var"]);

function writeState(state, message) {
  fs.mkdirSync(path.dirname(stateFile), { recursive: true });
  const now = new Date().toISOString();
  let startedAt = now;
  try {
    const current = JSON.parse(fs.readFileSync(stateFile, "utf8"));
    if (current.startedAt) startedAt = current.startedAt;
  } catch {
    // The first write starts the clock.
  }
  fs.writeFileSync(stateFile, JSON.stringify({ state, version, message, startedAt, updatedAt: now }));
}

function fail(message) {
  writeState("failed", message);
  process.exit(1);
}

function besideRoot() {
  const versionDir = path.dirname(root);
  if (path.basename(path.dirname(versionDir)) === "versions") return path.resolve(root, "..", "..", "..", "..");
  const updater = path.resolve(root, "..", "..", "..", "..", "core-updater", "request.mjs");
  if (fs.existsSync(updater)) return path.dirname(path.dirname(updater));
  return path.resolve(root, "..");
}

function packageFile() {
  return path.join(besideRoot(), "core-packages", `core-${version}.tar.gz`);
}

function skipName(name) {
  return SKIP.has(name) || name === ".env" || name.startsWith(".env.") || name === ".DS_Store";
}

function copyTree(source, destination) {
  const stat = fs.lstatSync(source);
  if (stat.isSymbolicLink() || skipName(path.basename(source))) return;
  if (stat.isDirectory()) {
    fs.mkdirSync(destination, { recursive: true });
    for (const name of fs.readdirSync(source)) copyTree(path.join(source, name), path.join(destination, name));
    return;
  }
  fs.mkdirSync(path.dirname(destination), { recursive: true });
  fs.copyFileSync(source, destination);
}

function packageRoot(extracted) {
  if (fs.existsSync(path.join(extracted, "install", "manifest.json"))) return extracted;
  const names = fs.readdirSync(extracted).filter((name) => !name.startsWith("."));
  if (names.length === 1) {
    const nested = path.join(extracted, names[0]);
    if (fs.existsSync(path.join(nested, "install", "manifest.json"))) return nested;
  }
  return "";
}

function readManifest(directory) {
  const parsed = JSON.parse(fs.readFileSync(path.join(directory, "install", "manifest.json"), "utf8"));
  if (typeof parsed.core !== "string" || !VERSION.test(parsed.core)) fail("The installed core version could not be read.");
  return parsed;
}

function hostingerBuild() {
  return path.basename(path.dirname(path.dirname(root))) === "versions";
}

function compiledStandalone() {
  return fs.existsSync(path.join(root, "server.js")) && !fs.existsSync(path.join(root, "app", "admin", "core-update", "page.tsx"));
}

function updaterHome() {
  return path.join(besideRoot(), "core-updater");
}

function startHostinger() {
  const login = path.join(updaterHome(), "host-login.json");
  const self = [path.join(root, "scripts", "core-self-update.mjs"), path.join(updaterHome(), "core-self-update.mjs")].find((file) => fs.existsSync(file));
  const request = path.join(updaterHome(), "request.mjs");
  const script = fs.existsSync(login) && self ? self : fs.existsSync(request) ? request : "";
  if (!script) fail("This host needs the Hostinger update. The uploaded package was not applied.");
  const args = rollback ? [script, version, "rollback"] : [script, version];
  const started = spawnSync(process.execPath, args, { cwd: root, encoding: "utf8" });
  if (started.status !== 0) {
    try {
      const state = JSON.parse(fs.readFileSync(stateFile, "utf8"));
      fail(state.message || "The core build failed. This site is still on the installed version.");
    } catch {
      fail("The core build failed. This site is still on the installed version.");
    }
  }
}

function backupCurrent(work) {
  const backup = path.join(work, "backup");
  fs.mkdirSync(backup);
  for (const entry of PACKAGE_ENTRIES) {
    const from = path.join(root, entry);
    if (fs.existsSync(from)) copyTree(from, path.join(backup, entry));
  }
  return backup;
}

function restoreBackup(backup) {
  for (const entry of PACKAGE_ENTRIES) {
    const from = path.join(backup, entry);
    const to = path.join(root, entry);
    if (fs.existsSync(to)) fs.rmSync(to, { recursive: true, force: true });
    if (fs.existsSync(from)) copyTree(from, to);
  }
}

function applyLocal(source) {
  const current = readManifest(root);
  if (!rollback && version === current.core) fail("That core version is already installed.");
  const work = fs.mkdtempSync(path.join(os.tmpdir(), "core-package-apply-"));
  const backup = backupCurrent(work);
  try {
    writeState("building", "Applying the uploaded core package.");
    for (const entry of PACKAGE_ENTRIES) {
      const from = path.join(source, entry);
      const to = path.join(root, entry);
      if (!fs.existsSync(from)) continue;
      if (fs.existsSync(to)) fs.rmSync(to, { recursive: true, force: true });
      copyTree(from, to);
    }
    current.core = version;
    const incomingManifest = path.join(source, "install", "manifest.json");
    if (fs.existsSync(incomingManifest)) {
      try {
        const incoming = JSON.parse(fs.readFileSync(incomingManifest, "utf8"));
        const ids = new Set((current.extensions || []).map((item) => item && item.id).filter(Boolean));
        for (const item of incoming.extensions || []) {
          if (!item || item.bundled !== true || !item.id || ids.has(item.id)) continue;
          current.extensions.push(item);
          ids.add(item.id);
        }
      } catch {
        // The site manifest stays in place when the incoming manifest cannot be read.
      }
    }
    fs.writeFileSync(path.join(root, "install", "manifest.json"), `${JSON.stringify(current, null, 2)}\n`);
    if (fs.existsSync(path.join(root, "package.json")) && fs.existsSync(path.join(root, "app"))) {
      writeState("building", "Building the uploaded core.");
      const installed = spawnSync("npm", ["install"], { cwd: root, encoding: "utf8" });
      if (installed.status !== 0) {
        restoreBackup(backup);
        fail("The uploaded core could not be installed. This site is still on the installed version.");
      }
      const built = spawnSync("npm", ["run", "build"], { cwd: root, encoding: "utf8" });
      if (built.status !== 0) {
        restoreBackup(backup);
        fail("The uploaded core could not be built. This site is still on the installed version.");
      }
    }
    writeState("ready", `Core ${version} is in place. Restart this site on the host.`);
  } catch (error) {
    restoreBackup(backup);
    fail(error instanceof Error ? error.message : "The uploaded core was not applied. This site is still on the installed version.");
  } finally {
    fs.rmSync(work, { recursive: true, force: true });
  }
}

function run() {
  if (!VERSION.test(version)) fail("That core version is not available.");
  const file = packageFile();
  if (!fs.existsSync(file)) fail(`The package is not in core-packages. Download core ${version} and upload core-${version}.tar.gz to that folder beside this site.`);
  writeState("building", "Checking the uploaded core package.");
  const work = fs.mkdtempSync(path.join(os.tmpdir(), "core-package-check-"));
  try {
    const extracted = spawnSync("tar", ["-xzf", file, "-C", work], { encoding: "utf8" });
    if (extracted.status !== 0) fail("The uploaded package could not be unpacked. This site is still on the installed version.");
    const source = packageRoot(work);
    if (!source) fail("The uploaded package is incomplete. This site is still on the installed version.");
    const packed = readManifest(source);
    let marked = "";
    try {
      const marker = JSON.parse(fs.readFileSync(path.join(source, "core-package.json"), "utf8"));
      if (typeof marker.version === "string") marked = marker.version;
    } catch {
      marked = "";
    }
    if (packed.core !== version && marked !== version) fail(`The uploaded package is not published core ${version}. This site is still on the installed version.`);
    if (hostingerBuild() || compiledStandalone()) {
      startHostinger();
      return;
    }
    applyLocal(source);
  } finally {
    fs.rmSync(work, { recursive: true, force: true });
  }
}

run();
