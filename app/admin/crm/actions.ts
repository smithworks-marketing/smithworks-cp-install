"use server";

import fs from "node:fs";
import path from "node:path";
import { redirect } from "next/navigation";
import { requireCrm } from "@/lib/crm-access";
import { requirePeopleManager } from "@/lib/session";
import { createContact, createList, crmHref, crmViewer, deleteContact, deleteList, saveContact, saveContactAccess, updateList } from "@/lib/data/crm";
import { updateHubspotMeeting } from "@/lib/data/hubspot";
import { OperationError, saveFile } from "@/lib/data/operations";
import { filesDirectory, removeStoredFile } from "@/lib/files-storage";

const PHOTO_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]);

function text(form: FormData, key: string) {
  return String(form.get(key) || "").trim();
}

function valuesOf(form: FormData) {
  const values: Record<string, string> = {};
  for (const [key, value] of form.entries()) {
    if (typeof value !== "string" || !key.startsWith("property:")) continue;
    values[key.slice("property:".length)] = value;
  }
  return values;
}

async function contactPhoto(upload: File, id: string) {
  if (!PHOTO_TYPES.has(upload.type) || upload.size > 8 * 1024 * 1024) throw new OperationError("Use a JPEG, PNG, WebP, or GIF under 8 MB.");
  const sharp = (await import("sharp")).default;
  const source = Buffer.from(await upload.arrayBuffer());
  let bytes: Buffer;
  try {
    bytes = await sharp(source).rotate().resize(512, 512, { fit: "cover", position: "centre" }).webp({ quality: 82 }).toBuffer();
  } catch {
    throw new OperationError("That image could not be read.");
  }
  const storageKey = `contact-${id}-${Date.now()}.webp`;
  const directory = filesDirectory();
  fs.mkdirSync(directory, { recursive: true, mode: 0o700 });
  fs.writeFileSync(path.join(directory, storageKey), bytes);
  try {
    return await saveFile({ name: `contact-${id}.webp`, mime: "image/webp", bytes: bytes.length, visibility: "public", storageKey });
  } catch (error) {
    removeStoredFile(storageKey);
    throw error;
  }
}

export async function saveCrmContactAction(form: FormData) {
  const { person } = await requireCrm("edit");
  const id = text(form, "id");
  const q = text(form, "q");
  const list = text(form, "filterList");
  const tab = text(form, "tab") === "activity" ? "activity" : "";
  const lists = form.getAll("list").map((value) => String(value));
  const values = valuesOf(form);
  let saved = id;
  try {
    const upload = form.get("image");
    if (upload instanceof File && upload.size) values.picture = await contactPhoto(upload, id || "new");
    else if (form.get("removeImage") === "1") values.picture = "";
    const placement = form.has("organizationId") ? {
      organizationId: text(form, "organizationId"),
      ownerId: text(form, "ownerId"),
      teamId: text(form, "teamId"),
      doNotEmail: form.get("assignment") === "1" ? form.get("sendEmail") !== "1" : form.get("doNotEmail") === "1",
      hubspotSync: form.get("assignment") === "1" ? form.get("hubspotSync") === "1" : form.get("hubspotSync") !== "0",
    } : undefined;
    if (id) await saveContact({ actorId: person.id, id, email: text(form, "email"), values, listIds: lists, placement, listsOnly: form.get("listsOnly") === "1" });
    else {
      if (!values.first_name?.trim()) throw new OperationError("Enter a first name.");
      saved = await createContact({ actorId: person.id, email: text(form, "email"), values, listIds: lists, placement });
    }
  } catch (error) {
    if (!(error instanceof OperationError)) throw error;
    redirect(crmHref({ id, q, list, tab, fresh: !id, error: error.message }));
  }
  redirect(crmHref({ id: saved, q, list, tab, saved: "1" }));
}

export async function deleteCrmContactAction(form: FormData) {
  const { person } = await requireCrm("edit");
  const q = text(form, "q");
  const list = text(form, "filterList");
  try {
    await deleteContact(person.id, text(form, "id"));
  } catch (error) {
    if (!(error instanceof OperationError)) throw error;
    redirect(crmHref({ id: text(form, "id"), q, list, error: error.message }));
  }
  redirect(crmHref({ q, list }));
}

export async function createCrmListAction(form: FormData) {
  const { person } = await requireCrm("edit");
  try {
    await createList(person.id, text(form, "name"), {
      share: text(form, "share"),
      organizationId: text(form, "organizationId"),
      audiences: form.getAll("audience").map((value) => String(value)),
      teamIds: form.getAll("team").map((value) => String(value)),
    });
  } catch (error) {
    if (!(error instanceof OperationError)) throw error;
    redirect(`/admin/crm/lists?error=${encodeURIComponent(error.message)}`);
  }
  redirect("/admin/crm/lists?saved=1");
}

export async function updateCrmListAction(form: FormData) {
  const { person } = await requireCrm("edit");
  try {
    await updateList(person.id, text(form, "id"), {
      share: text(form, "share"),
      organizationId: text(form, "organizationId"),
      audiences: form.getAll("audience").map((value) => String(value)),
      teamIds: form.getAll("team").map((value) => String(value)),
    });
  } catch (error) {
    if (!(error instanceof OperationError)) throw error;
    redirect(`/admin/crm/lists?error=${encodeURIComponent(error.message)}`);
  }
  redirect("/admin/crm/lists?saved=1");
}

export async function deleteCrmListAction(form: FormData) {
  const { person } = await requireCrm("edit");
  try {
    await deleteList(person.id, text(form, "id"));
  } catch (error) {
    if (!(error instanceof OperationError)) throw error;
    redirect(`/admin/crm/lists?error=${encodeURIComponent(error.message)}`);
  }
  redirect("/admin/crm/lists");
}

export async function saveMeetingAction(form: FormData) {
  const { person } = await requireCrm("use");
  const id = text(form, "id");
  const q = text(form, "q");
  const viewer = await crmViewer(person.id);
  if (!viewer.full) redirect(crmHref({ id, q, tab: "activity", error: "You cannot change a meeting." }));
  try {
    await updateHubspotMeeting(id, text(form, "activityId"), text(form, "detail"));
  } catch (error) {
    if (!(error instanceof OperationError)) throw error;
    redirect(crmHref({ id, q, tab: "activity", error: error.message }));
  }
  redirect(crmHref({ id, q, tab: "activity", saved: "1" }));
}

export async function saveContactAccessAction(form: FormData) {
  const { person } = await requirePeopleManager();
  try {
    await saveContactAccess(person.id, {
      view: text(form, "view"),
      create: form.get("create") === "1",
      edit: text(form, "edit"),
      delete: text(form, "delete"),
      export: form.get("export") === "1",
      lists: form.get("lists") === "1",
      send: form.get("send") === "1",
    });
  } catch (error) {
    if (!(error instanceof OperationError)) throw error;
    redirect(`/admin/people/permissions/contacts?error=${encodeURIComponent(error.message)}`);
  }
  redirect("/admin/people/permissions/contacts?saved=1");
}
