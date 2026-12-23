"use server";

import { after } from "next/server";
import { redirect } from "next/navigation";
import { requireStaff } from "@/lib/session";
import { getSetting, setSetting } from "@/lib/data/operations";
import { backupLocation, beginSiteBackup, finishSiteBackup, restoreSiteBackup } from "@/lib/site-backup";

function fail(message: string) {
  redirect(`/admin/backups?error=${encodeURIComponent(message)}`);
}

async function requireBackupAccess() {
  const { person, caps } = await requireStaff();
  if (!caps.has("install.settings")) throw new Error("You cannot manage backups.");
  return person;
}

export async function backupNowAction() {
  const person = await requireBackupAccess();
  let id = "";
  try {
    id = (await beginSiteBackup()).id;
  } catch (error) {
    fail(error instanceof Error ? error.message : "The backup could not be saved.");
  }
  const actorId = person.id;
  after(async () => {
    await finishSiteBackup(id, actorId);
  });
  redirect("/admin/backups");
}

export async function backupScheduleAction(form: FormData) {
  await requireBackupAccess();
  await setSetting("site_backup", form.get("enabled") === "0" ? "off" : "on");
  redirect("/admin/backups");
}

export async function backupLocationAction(form: FormData) {
  await requireBackupAccess();
  const value = String(form.get("directory") || "").trim();
  try {
    if (value) backupLocation(value);
    await setSetting("site_backup_dir", value);
  } catch (error) {
    fail(error instanceof Error ? error.message : "That folder could not be used.");
  }
  redirect("/admin/backups");
}

export async function restoreBackupAction(form: FormData) {
  const person = await requireBackupAccess();
  try {
    await restoreSiteBackup(String(form.get("id") || ""), person.id);
  } catch (error) {
    fail(error instanceof Error ? error.message : "That backup could not be restored.");
  }
  redirect("/admin/backups");
}

export async function currentBackupDirectory() {
  return backupLocation(await getSetting("site_backup_dir"));
}
