"use server";

import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { redirect } from "next/navigation";
import { query } from "@/lib/data/db";
import { createId, nowIso } from "@/lib/data/ids";
import { recordAudit } from "@/lib/data/operations";
import { coreUpdaterScript, runningHostVersion, writeCoreBackup } from "@/lib/core-backup";
import { clearHostLogin, clearWaiting, hostLoginReady, readHostLogin, readWaiting, selfUpdateScript, siteDomain, writeHostLogin, writeWaiting } from "@/lib/core-host";
import { coreUpdateScript, integratedCoreReady, packageApplyScript, uploadedCorePackage } from "@/lib/core-package";
import { previousPublishedCore } from "@/lib/core-update";
import { loadManifest } from "@/lib/data/manifest";
import { loadReleaseCatalog } from "@/lib/status-files";
import { coreInstallerReady } from "@/lib/status";
import { loadStatus } from "@/lib/status-store";
import { requireStaff } from "@/lib/session";

function coordinatorScript() {
  return coreUpdaterScript();
}

function updateScript(version = "") {
  if (version) {
    const uploaded = uploadedCorePackage(version);
    if (uploaded.ok) {
      const apply = packageApplyScript();
      if (apply) return apply;
    }
  }
  if (hostLoginReady()) return selfUpdateScript();
  if (integratedCoreReady()) return coordinatorScript();
  return coreUpdateScript() || packageApplyScript();
}

async function saveCoreBackup(actorId: string, releaseId: string, version: string) {
  const hostVersion = runningHostVersion();
  if (!hostVersion) throw new Error("The backup could not be saved.");
  const id = createId();
  const directory = writeCoreBackup({ id, hostVersion, core: loadManifest().core });
  await query(
    `INSERT INTO update_backups (id, release_id, item_id, label, created_at, directory, includes_database)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [id, releaseId, "core:core", `Core ${version}`, nowIso(), directory, 0],
  );
  await recordAudit({ actorId, action: "status.update", targetType: "release", targetId: releaseId, result: "ok" });
}

function startBuild(script: string, version: string, rollback: boolean) {
  const root = process.cwd();
  const stateFile = path.join(root, "var", "core-update-state.json");
  fs.mkdirSync(path.dirname(stateFile), { recursive: true });
  const now = new Date().toISOString();
  fs.writeFileSync(stateFile, JSON.stringify({
    state: "building",
    version,
    message: rollback ? "Downloading the previous published core." : "Asking for the published core.",
    startedAt: now,
    updatedAt: now,
  }));
  const args = rollback ? [script, version, "rollback"] : [script, version];
  const child = spawn(process.execPath, args, { cwd: root, detached: true, stdio: "ignore" });
  child.unref();
}

export async function startWaitingCoreAction() {
  const waiting = readWaiting();
  if (!waiting) return;
  const current = readState(path.join(process.cwd(), "var", "core-update-state.json"));
  if (current?.state === "building") return;
  const script = updateScript(waiting.version);
  if (!script || !fs.existsSync(script)) return;
  clearWaiting();
  startBuild(script, waiting.version, waiting.rollback);
}

export async function startCoreUpdateAction() {
  const { person, caps } = await requireStaff();
  if (!caps.has("install.settings")) redirect("/admin");
  const status = await loadStatus();
  const core = status.rows.find((row) => row.kind === "core");
  const update = core?.candidates[0];
  if (!core || !update || !coreInstallerReady(core.installed, core.available)) redirect("/admin/core-update?error=ready");
  const uploaded = uploadedCorePackage(update.version);
  if (!integratedCoreReady() && !uploaded.ok) {
    redirect(`/admin/core-update?error=package&reason=${encodeURIComponent(uploaded.reason)}`);
  }
  const script = updateScript(update.version);
  if (!script || !fs.existsSync(script)) redirect("/admin/core-update?error=updater");
  const current = readState(path.join(process.cwd(), "var", "core-update-state.json"));
  if (current?.state === "building") {
    if (current.version === update.version) redirect("/admin/core-update");
    writeWaiting({ version: update.version, rollback: false });
    redirect("/admin/core-update?queued=1");
  }
  if (runningHostVersion()) {
    let saved = false;
    try {
      await saveCoreBackup(person.id, update.releaseId, update.version);
      saved = true;
    } catch (error) {
      saved = false;
      console.error(error instanceof Error ? error.message : "The backup could not be saved.");
    }
    if (!saved) redirect("/admin/core-update?error=backup");
  }
  startBuild(script, update.version, false);
  redirect("/admin/core-update?building=1");
}

async function previousCoreVersion() {
  const installed = loadManifest().core;
  const { releases } = await loadReleaseCatalog("published");
  const published = releases.filter((release) => release.build && release.items.some((item) => item.kind === "core" && item.id === "core")).map((release) => release.version);
  return previousPublishedCore(installed, published);
}

export async function rollBackCoreAction(form: FormData) {
  const { person, caps } = await requireStaff();
  if (!caps.has("install.settings")) redirect("/admin");
  const current = readState(path.join(process.cwd(), "var", "core-update-state.json"));
  const version = await previousCoreVersion();
  const requested = String(form.get("id") || "");
  if (!version || requested !== version) redirect("/admin/core-update?error=rollback");
  const uploaded = uploadedCorePackage(version);
  if (!integratedCoreReady() && !uploaded.ok) {
    redirect(`/admin/core-update?error=package&reason=${encodeURIComponent(uploaded.reason)}`);
  }
  const script = updateScript(version);
  if (!script || !fs.existsSync(script)) redirect("/admin/core-update?error=updater");
  if (current?.state === "building") {
    writeWaiting({ version, rollback: true });
    redirect("/admin/core-update?queued=1");
  }
  startBuild(script, version, true);
  await recordAudit({ actorId: person.id, action: "status.restore", targetType: "release", targetId: version, result: "ok", detail: `Core ${version}` });
  redirect("/admin/core-update?building=1");
}

export async function saveHostLoginAction(form: FormData) {
  const { caps } = await requireStaff();
  if (!caps.has("install.settings")) redirect("/admin");
  const token = String(form.get("token") || "").trim();
  const username = String(form.get("username") || "").trim();
  const domain = siteDomain() || String(form.get("domain") || "");
  const current = readHostLogin();
  const keepToken = Boolean(current && (!token || /^\*+$/.test(token)));
  const keepUsername = Boolean(current && (!username || /^\*+$/.test(username)));
  try {
    writeHostLogin({
      token: keepToken && current ? current.token : token,
      username: keepUsername && current ? current.username : username,
      domain,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "The host login was not saved.";
    redirect(`/admin/core-update?error=login&reason=${encodeURIComponent(message)}`);
  }
  redirect("/admin/core-update?saved=login");
}

export async function removeHostLoginAction() {
  const { caps } = await requireStaff();
  if (!caps.has("install.settings")) redirect("/admin");
  clearHostLogin();
  redirect("/admin/core-update?saved=removed");
}

function readState(file: string) {
  try {
    return JSON.parse(fs.readFileSync(file, "utf8")) as { state?: string; version?: string };
  } catch {
    return null;
  }
}
