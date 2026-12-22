"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { applyInstalledUpdate, dismissUpdates, installAvailableExtension, installRemovedModule, loadStatus, removeInstalledItem, restoreInstalledBackup } from "@/lib/status-store";
import { requireStaff, safeReturn } from "@/lib/session";

function code(error: unknown) {
  const message = error instanceof Error ? error.message : "";
  if (message.includes("application build")) return "build";
  if (message.includes("repository")) return "repository";
  if (message.includes("database backup")) return "backup";
  if (message.includes("restored")) return "restore";
  if (message.includes("not on this server")) return "docs-missing";
  if (message.includes("documentation")) return "docs";
  if (message.includes("already installed")) return "installed";
  if (message.includes("not available")) return "missing";
  if (message.includes("stays on this site")) return "kept";
  if (message.includes("required")) return "required";
  if (message.includes("depends on it") || message.includes("stays on while")) return "dependency";
  if (message.includes("still in the manual")) return "still-there";
  return "not-ready";
}

async function back(fallback: string) {
  const referer = (await headers()).get("referer") || "";
  try {
    const url = new URL(referer);
    return safeReturn(`${url.pathname}${url.search}`);
  } catch {
    return fallback;
  }
}

export async function applyUpdateAction(form: FormData) {
  const { person, caps } = await requireStaff();
  if (!caps.has("install.settings")) redirect("/admin");
  try {
    await applyInstalledUpdate({ actorId: person.id, itemId: String(form.get("itemId") || ""), releaseId: String(form.get("releaseId") || "") });
  } catch (error) {
    redirect(`/admin/status?error=${code(error)}`);
  }
  redirect("/admin/status");
}

export async function installExtensionAction(form: FormData) {
  const { person, caps } = await requireStaff();
  if (!caps.has("install.settings")) redirect("/admin");
  try {
    await installAvailableExtension({ actorId: person.id, itemId: String(form.get("itemId") || ""), releaseId: String(form.get("releaseId") || "") });
  } catch (error) {
    redirect(`/admin/status?error=${code(error)}`);
  }
  redirect("/admin/status");
}

export async function removeItemAction(form: FormData) {
  const { person, caps } = await requireStaff();
  if (!caps.has("install.settings")) redirect("/admin");
  try {
    await removeInstalledItem({ actorId: person.id, itemId: String(form.get("itemId") || "") });
  } catch (error) {
    redirect(`/admin/status?error=${code(error)}`);
  }
  redirect("/admin/status");
}

export async function installModuleAction(form: FormData) {
  const { person, caps } = await requireStaff();
  if (!caps.has("install.settings")) redirect("/admin");
  try {
    await installRemovedModule({ actorId: person.id, itemId: String(form.get("itemId") || "") });
  } catch (error) {
    redirect(`/admin/status?error=${code(error)}`);
  }
  redirect("/admin/status");
}

export async function restoreBackupAction(form: FormData) {
  const { person, caps } = await requireStaff();
  if (!caps.has("install.settings")) redirect("/admin");
  try {
    await restoreInstalledBackup({ actorId: person.id, backupId: String(form.get("backupId") || "") });
  } catch (error) {
    redirect(`/admin/status?error=${code(error)}`);
  }
  redirect("/admin/status");
}

export async function dismissUpdatesAction() {
  const { person, caps } = await requireStaff();
  if (!caps.has("install.settings")) redirect("/admin");
  const status = await loadStatus();
  await dismissUpdates(person.id, status.notices);
  redirect(await back("/admin/status"));
}
