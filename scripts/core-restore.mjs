import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
const hostVersion = process.argv[2] || "";
const root = process.cwd();
const home = path.resolve(root, "..", "..", "..", "..", "core-updater");
const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function fail(message) {
  process.stderr.write(`${message}\n`);
  process.exit(1);
}

function domain() {
  for (const name of ["host-login.json", "config.json"]) {
    try {
      const parsed = JSON.parse(fs.readFileSync(path.join(home, name), "utf8"));
      if (typeof parsed.domain === "string" && parsed.domain) return parsed.domain;
    } catch {
      // The next file may name the domain.
    }
  }
  try {
    return new URL(process.env.APP_BASE_URL || "").host;
  } catch {
    return "";
  }
}

if (!ID.test(hostVersion)) fail("That build cannot be restored.");
const site = domain();
if (!site) fail("That site cannot be restored from here.");
const builds = path.resolve(root, "..", "..", "..");
if (path.basename(builds) !== "hbuilds") fail("That build is not on this server.");
const versions = path.join(builds, "versions");
const versionDir = path.resolve(versions, hostVersion);
if (versionDir !== path.join(versions, hostVersion) || !fs.existsSync(path.join(versionDir, "nodejs", "package.json"))) fail("That build is not on this server.");
const current = path.join(builds, "current");
const previous = fs.readlinkSync(current);
const linked = spawnSync("ln", ["-sfn", path.join("versions", hostVersion), current], { encoding: "utf8" });
if (linked.status !== 0) fail("That build could not be restored.");

function appDir(id) {
  return path.join(versions, id, "nodejs");
}

function processes(id) {
  const target = appDir(id);
  const spared = new Set([process.pid, process.ppid]);
  const found = [];
  if (!fs.existsSync("/proc")) return found;
  for (const pid of fs.readdirSync("/proc")) {
    if (!/^\d+$/.test(pid)) continue;
    const numeric = Number(pid);
    if (spared.has(numeric)) continue;
    try {
      if (fs.readlinkSync(path.join("/proc", pid, "cwd")) !== target) continue;
      const command = fs.readFileSync(path.join("/proc", pid, "cmdline")).toString().replaceAll("\0", " ");
      if (command.includes("core-restore.mjs") || command.includes("restore.mjs") || command.includes("switch.mjs")) continue;
      if (command.includes("node") || command.includes("next")) found.push(numeric);
    } catch {
      // A process can exit while this list is read.
    }
  }
  return found;
}

function serving(id) {
  return processes(id).length > 0;
}

async function stop(id) {
  for (const pid of processes(id)) {
    try { process.kill(pid, "SIGTERM"); } catch { /* already gone */ }
  }
  const deadline = Date.now() + 5_000;
  while (Date.now() < deadline && processes(id).length) {
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  for (const pid of processes(id)) {
    try { process.kill(pid, "SIGKILL"); } catch { /* already gone */ }
  }
}

async function wake() {
  try {
    await fetch(`https://${site}/`, { redirect: "manual" });
  } catch {
    // The first request after a stop can fail while Node is starting.
  }
}

function writeState(id, state, message) {
  const dir = path.join(appDir(id), "var");
  fs.mkdirSync(dir, { recursive: true });
  const now = new Date().toISOString();
  fs.writeFileSync(path.join(dir, "core-update-state.json"), JSON.stringify({ state, message, startedAt: now, updatedAt: now }));
}

const previousId = path.basename(previous);
await stop(previousId);
const deadline = Date.now() + 30_000;
let moved = false;
while (Date.now() < deadline) {
  await wake();
  if (serving(hostVersion)) {
    moved = true;
    break;
  }
  await new Promise((resolve) => setTimeout(resolve, 1000));
}
if (!moved) {
  spawnSync("ln", ["-sfn", previous, current]);
  await stop(hostVersion);
  const back = Date.now() + 20_000;
  while (Date.now() < back && !serving(previousId)) {
    await wake();
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
  writeState(previousId, "failed", "The previous core could not be restored. This site is still on the installed version.");
  fail("The site could not be restarted.");
}
