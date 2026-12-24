"use server";

import { redirect } from "next/navigation";
import { createContentKind, deleteContentKind, requireContentKind, saveContentKindPattern, saveContentKindRequireTags, saveKindTemplates } from "@/lib/data/content-kinds";
import { assignPageKind, OperationError } from "@/lib/data/operations";
import { authorScope, pageMatchesAuthor } from "@/lib/author-scope";
import { AUTHOR_TYPE_MESSAGE, redirectUnlessAuthoredPage } from "@/lib/page-author";
import { requireStaff } from "@/lib/session";

function text(form: FormData, key: string) {
  return String(form.get(key) || "").trim();
}

function canEditPages(caps: Set<string>) {
  return caps.has("pages.draft") || caps.has("pages.publish");
}

export async function createContentKindAction(form: FormData) {
  const { caps } = await requireStaff();
  if (!canEditPages(caps)) throw new Error("You cannot add a content type.");
  try {
    await createContentKind(text(form, "title"), text(form, "summary"), form.getAll("templateId").map(String));
  } catch (error) {
    if (error instanceof OperationError) redirect(`/admin/pages/types?error=${encodeURIComponent(error.message)}`);
    throw error;
  }
  redirect("/admin/pages/types");
}

export async function saveContentKindAction(form: FormData) {
  const { caps } = await requireStaff();
  if (!canEditPages(caps)) throw new Error("You cannot edit a content type.");
  const kind = text(form, "kind");
  const templateIds = form.getAll("templateId").map(String);
  try {
    await saveKindTemplates(kind, templateIds);
    await saveContentKindPattern(kind, text(form, "pattern"));
    await saveContentKindRequireTags(kind, form.get("requireTags") === "1");
  } catch (error) {
    if (error instanceof OperationError) redirect(`/admin/pages/types?error=${encodeURIComponent(error.message)}`);
    throw error;
  }
  redirect("/admin/pages/types");
}

export async function deleteContentKindAction(form: FormData) {
  const { caps } = await requireStaff();
  if (!canEditPages(caps)) throw new Error("You cannot delete a content type.");
  try {
    await deleteContentKind(text(form, "kind"));
  } catch (error) {
    if (error instanceof OperationError) redirect(`/admin/pages/types?error=${encodeURIComponent(error.message)}`);
    throw error;
  }
  redirect("/admin/pages/types");
}

export async function convertPageKindAction(form: FormData) {
  const { person, caps } = await requireStaff();
  if (!canEditPages(caps) && !caps.has("pages.author")) throw new Error("You cannot change a page type.");
  const id = text(form, "id");
  await redirectUnlessAuthoredPage(person.id, id);
  const kind = await requireContentKind(text(form, "kind"));
  const scope = await authorScope(person.id);
  if (!pageMatchesAuthor(scope, person.id, person.id, kind)) redirect(`/admin/pages?error=${encodeURIComponent(AUTHOR_TYPE_MESSAGE)}`);
  try {
    await assignPageKind(id, kind);
  } catch (error) {
    if (error instanceof OperationError) redirect(`/admin/pages?error=${encodeURIComponent(error.message)}`);
    throw error;
  }
  redirect("/admin/pages");
}
