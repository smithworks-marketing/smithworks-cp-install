import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const home = path.dirname(fileURLToPath(import.meta.url));
process.chdir(home);
const domain = process.argv[2] || "";
const hostVersion = process.argv[3] || "";
const username = "u141896888";
const DOMAIN = /^[a-z0-9.-]{1,253}$/;
const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function fail(message) {
  process.stderr.write(`${message}\n`);
  process.exit(1);
}

if (!DOMAIN.test(domain) || !ID.test(hostVersion)) fail("That build cannot be restored.");
const registry = JSON.parse(fs.readFileSync(path.join(home, "registry.json"), "utf8"));
if (typeof registry[domain] !== "string") fail("That site cannot be restored from here.");
const jobs = path.join(home, "jobs");
if (fs.existsSync(jobs)) {
  closeAbandonedJobs(jobs);
  for (const name of fs.readdirSync(jobs)) {
    if (!name.endsWith(".json")) continue;
    try {
      const job = JSON.parse(fs.readFileSync(path.join(jobs, name), "utf8"));
      if (job.domain === domain && (job.state === "queued" || job.state === "building")) fail("A core build is already running.");
    } catch {
      continue;
    }
  }
}

function jobRunning(jobFile) {
  if (!fs.existsSync("/proc")) return false;
  for (const pid of fs.readdirSync("/proc")) {
    if (!/^\d+$/.test(pid)) continue;
    try {
      const command = fs.readFileSync(path.join("/proc", pid, "cmdline"), "utf8").replaceAll("\0", " ");
      if (command.includes("build.mjs") && command.includes(jobFile)) return true;
    } catch {
      continue;
    }
  }
  return false;
}

function installedCore(site) {
  try {
    const core = JSON.parse(fs.readFileSync(path.join("/home", username, "domains", site, "hbuilds", "current", "nodejs", "install", "manifest.json"), "utf8")).core;
    return typeof core === "string" ? core : "";
  } catch {
    return "";
  }
}

function compareCore(left, right) {
  const a = String(left).split(".").map(Number);
  const b = String(right).split(".").map(Number);
  for (let index = 0; index < 3; index += 1) {
    if (a[index] !== b[index]) return a[index] - b[index];
  }
  return 0;
}

function closeAbandonedJobs(dir) {
  for (const name of fs.readdirSync(dir)) {
    if (!name.endsWith(".json")) continue;
    const file = path.join(dir, name);
    let job;
    try {
      job = JSON.parse(fs.readFileSync(file, "utf8"));
    } catch {
      continue;
    }
    if (!job.domain || (job.state !== "queued" && job.state !== "building")) continue;
    if (jobRunning(file)) continue;
    const started = Date.parse(job.startedAt || "");
    const age = Number.isFinite(started) ? Date.now() - started : Date.now() - fs.statSync(file).mtimeMs;
    if (age < 20_000) continue;
    const installed = installedCore(job.domain);
    const reached = Boolean(installed && job.version && compareCore(installed, job.version) >= 0);
    fs.writeFileSync(file, JSON.stringify({
      ...job,
      state: reached ? "completed" : "failed",
      message: reached ? "The host is switching. This site opens the new core when that finishes." : "The core build stopped. This site is still on the installed version.",
    }));
  }
}
const builds = path.join("/home", username, "domains", domain, "hbuilds");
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
  for (const pid of fs.readdirSync("/proc")) {
    if (!/^\d+$/.test(pid)) continue;
    const numeric = Number(pid);
    if (spared.has(numeric)) continue;
    try {
      if (fs.readlinkSync(path.join("/proc", pid, "cwd")) !== target) continue;
      const command = fs.readFileSync(path.join("/proc", pid, "cmdline")).toString().replaceAll("\0", " ");
      if (command.includes("restore.mjs") || command.includes("switch.mjs")) continue;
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
    await fetch(`https://${domain}/`, { redirect: "manual" });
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
