import fs from "node:fs";
import path from "node:path";
import { compareVersions } from "@/lib/status";

const OPEN = new Set(["queued", "building"]);
const GRACE_MS = 20_000;
const HOST_USER = "u141896888";
const COMPLETED = "The host is switching. This site opens the new core when that finishes.";
const STOPPED = "The core build stopped. This site is still on the installed version.";

type CoordinatorJob = {
  domain?: string;
  version?: string;
  state?: string;
  message?: string;
  startedAt?: string;
};

export function coordinatorJobRunning(jobFile: string) {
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

function jobAgeMs(file: string, job: CoordinatorJob) {
  const started = Date.parse(job.startedAt || "");
  if (Number.isFinite(started)) return Date.now() - started;
  return Date.now() - fs.statSync(file).mtimeMs;
}

function installedCore(domain: string) {
  const file = path.join("/home", HOST_USER, "domains", domain, "hbuilds", "current", "nodejs", "install", "manifest.json");
  try {
    const core = (JSON.parse(fs.readFileSync(file, "utf8")) as { core?: unknown }).core;
    return typeof core === "string" ? core : "";
  } catch {
    return "";
  }
}

export function closeAbandonedCoordinatorJobs(home: string) {
  const jobs = path.join(home, "jobs");
  if (!fs.existsSync(jobs)) return;
  for (const name of fs.readdirSync(jobs)) {
    if (!name.endsWith(".json")) continue;
    const file = path.join(jobs, name);
    let job: CoordinatorJob;
    try {
      job = JSON.parse(fs.readFileSync(file, "utf8")) as CoordinatorJob;
    } catch {
      continue;
    }
    if (!job.domain || !OPEN.has(job.state || "")) continue;
    if (coordinatorJobRunning(file)) continue;
    if (jobAgeMs(file, job) < GRACE_MS) continue;
    const installed = installedCore(job.domain);
    const version = job.version || "";
    const reached = Boolean(installed && version && compareVersions(installed, version) >= 0);
    fs.writeFileSync(file, JSON.stringify({
      ...job,
      state: reached ? "completed" : "failed",
      message: reached ? COMPLETED : STOPPED,
    }));
  }
}

export function coordinatorHome(cwd = process.cwd()) {
  return path.resolve(cwd, "..", "..", "..", "..", "core-updater");
}

export function coordinatorHost() {
  try {
    return new URL(process.env.APP_BASE_URL || "").host === "cp.smithworks.marketing";
  } catch {
    return false;
  }
}
