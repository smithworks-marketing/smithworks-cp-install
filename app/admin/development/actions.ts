"use server";

import { redirect } from "next/navigation";
import { nowIso, createId } from "@/lib/data/ids";
import { highestRoleRank, recordAudit } from "@/lib/data/operations";
import { roleRank } from "@/lib/data/permissions";
import {
  backToPublished,
  developmentScreenOpen,
  githubTagExists,
  githubTagReader,
  heldReleases,
  publishDevelopmentItem,
  restoreDatabaseCopy,
  saveDatabaseCopy,
  tryDevelopment,
} from "@/lib/development-bench";
import { setCorePreviewDisabled, unpublishCoreRelease } from "@/lib/development-core";
import { extensionIdForHeldItem } from "@/lib/development-settings";
import { promoteDevelopmentExtension } from "@/lib/development-extension";
import { readPublishedPointer } from "@/lib/status-files";
import { requireStaff } from "@/lib/session";

function code(error: unknown) {
  const message = error instanceof Error ? error.message : "";
  if (message.includes("cannot read the repository")) return "token";
  if (message.includes("major release")) return "major";
  if (message.includes("cannot write a tag")) return "public-write";
  if (message.includes("cannot be downloaded yet")) return "public-wait";
  if (message.includes("not the same as the files")) return "public-mismatch";
  if (message.includes("public install pack is missing")) return "public-missing";
  if (message.includes("public install pack")) return "public-pack";
  if (message.includes("could not be pushed")) return "public-push";
  if (message.includes("public install tag")) return "public-tag";
  if (message.includes("tag for this version") || message.includes("published tag")) return "tag";
  if (message.includes("does not name")) return "unnamed";
  if (message.includes("did not change")) return "unchanged";
  if (message.includes("release history")) return "history";
  if (message.includes("picture frame styles")) return "picture";
  if (message.includes("Height (px) cannot be cleared")) return "height";
  if (message.includes("previous version tag")) return "previous";
  if (message.includes("does not match")) return "match";
  if (message.includes("application build")) return "build";
  if (message.includes("database copy")) return "database";
  if (message.includes("published files have not")) return "snapshot";
  if (message.includes("already published")) return "published";
  if (message.includes("already in development")) return "held";
  if (message.includes("is installed on this site")) return "installed";
  return "not-ready";
}

function outcome(error: unknown) {
  const digest = typeof error === "object" && error && "digest" in error ? String((error as { digest?: unknown }).digest) : "";
  if (digest.startsWith("NEXT_REDIRECT")) throw error;
  const message = error instanceof Error ? error.message : "";
  const named = message.match(/The tag does not match (\S+) on this server/) || message.match(/The public install pack is missing (\S+)\. Publish stopped/) || message.match(/This release does not name (\S+)\. Publish stopped/) || message.match(/This release names (\S+) and that file did not change/) || message.match(/The release history for (\S+) /);
  return { code: code(error), file: named?.[1] || "" };
}

function redirectFor(failure: string, file = "", notice = "") {
  if (!failure) redirect(`/admin/development?notice=${notice}`);
  const suffix = file ? `&file=${encodeURIComponent(file)}` : "";
  redirect(`/admin/development?error=${failure}${suffix}`);
}

async function guard() {
  if (!developmentScreenOpen()) redirect("/admin");
  const { person, caps } = await requireStaff();
  if (!caps.has("install.settings")) redirect("/admin");
  if ((await highestRoleRank(person.id)) < roleRank("staff")) redirect("/admin/development?error=staff");
  return person;
}

function held(id: string) {
  return heldReleases().find((release) => release.id === id) || null;
}

export async function tryDevelopmentAction(form: FormData) {
  const person = await guard();
  const release = held(String(form.get("releaseId") || ""));
  if (!release) redirect("/admin/development?error=not-ready");
  let failure = "";
  try {
    const pointer = readPublishedPointer();
    const ready = await githubTagExists(pointer.tag);
    await tryDevelopment(process.cwd(), release, githubTagReader(), ready);
    await recordAudit({ actorId: person.id, action: "development.try", targetType: "release", targetId: release.id, result: "ok" });
  } catch (error) {
    failure = code(error);
  }
  redirect(failure ? `/admin/development?error=${failure}` : "/admin/development?notice=trying");
}

export async function backToPublishedAction(form: FormData) {
  const person = await guard();
  const releaseId = String(form.get("releaseId") || "");
  let failure = "";
  try {
    backToPublished(process.cwd(), releaseId);
    await recordAudit({ actorId: person.id, action: "development.rollback", targetType: "release", targetId: releaseId, result: "ok" });
  } catch (error) {
    failure = code(error);
  }
  redirect(failure ? `/admin/development?error=${failure}` : "/admin/development?notice=restored");
}

export async function publishDevelopmentItemAction(form: FormData) {
  const person = await guard();
  const release = held(String(form.get("releaseId") || ""));
  const kind = String(form.get("itemKind") || "");
  const id = String(form.get("itemId") || "");
  if (!release) redirect("/admin/development?error=not-ready");
  const item = release.items.find((entry) => entry.kind === kind && entry.id === id);
  if (!item) redirect("/admin/development?error=not-ready");
  let failure = "";
  let file = "";
  try {
    const exists = await githubTagExists(`v${item.version}`);
    await publishDevelopmentItem(process.cwd(), release, kind, id, githubTagReader(), exists);
    const extensionId = extensionIdForHeldItem(kind, id);
    if (extensionId) await promoteDevelopmentExtension(extensionId, person.id);
    await recordAudit({ actorId: person.id, action: "development.publish", targetType: "release", targetId: `${release.id}:${kind}:${id}`, result: "ok" });
  } catch (error) {
    const result = outcome(error);
    failure = result.code;
    file = result.file;
  }
  redirectFor(failure, file, "item");
}

export async function setCorePreviewAction(form: FormData) {
  const person = await guard();
  const id = String(form.get("releaseId") || "");
  const release = held(id);
  if (!release || !release.items.some((item) => item.kind === "core")) redirect("/admin/development?error=not-ready");
  const disabled = String(form.get("disabled") || "") === "yes";
  let failure = "";
  try {
    await setCorePreviewDisabled(id, disabled);
    await recordAudit({ actorId: person.id, action: disabled ? "development.core-disable" : "development.core-enable", targetType: "release", targetId: id, result: "ok" });
  } catch (error) {
    failure = code(error);
  }
  redirect(failure ? `/admin/development?error=${failure}` : `/admin/development?notice=${disabled ? "core-installed" : "core-development"}`);
}

export async function unpublishCoreAction(form: FormData) {
  const person = await guard();
  const id = String(form.get("releaseId") || "");
  let failure = "";
  try {
    unpublishCoreRelease(process.cwd(), id);
    await recordAudit({ actorId: person.id, action: "development.unpublish", targetType: "release", targetId: id, result: "ok" });
  } catch (error) {
    failure = code(error);
  }
  redirect(failure ? `/admin/development?error=${failure}` : "/admin/development?notice=unpublished");
}

export async function saveDatabaseCopyAction() {
  const person = await guard();
  let failure = "";
  try {
    const id = createId();
    await saveDatabaseCopy(process.cwd(), id, nowIso());
    await recordAudit({ actorId: person.id, action: "development.database-copy", targetType: "database", targetId: id, result: "ok" });
  } catch (error) {
    failure = code(error);
  }
  redirect(failure ? `/admin/development?error=${failure}` : "/admin/development?notice=database");
}

export async function restoreDatabaseCopyAction(form: FormData) {
  const person = await guard();
  const id = String(form.get("copyId") || "");
  let failure = "";
  try {
    await restoreDatabaseCopy(process.cwd(), id);
    await recordAudit({ actorId: person.id, action: "development.database-restore", targetType: "database", targetId: id, result: "ok" });
  } catch (error) {
    failure = code(error);
  }
  redirect(failure ? `/admin/development?error=${failure}` : "/admin/development?notice=database-restored");
}
