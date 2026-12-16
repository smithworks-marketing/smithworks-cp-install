"use server";

import { redirect } from "next/navigation";
import { saveAuthorAssignment } from "@/lib/author-scope";
import { OperationError } from "@/lib/data/operations";
import { requirePeopleManager } from "@/lib/session";

export async function saveAuthorScopeAction(form: FormData) {
  const { person } = await requirePeopleManager();
  try {
    await saveAuthorAssignment({
      target: String(form.get("target") || ""),
      kinds: form.getAll("kind").map(String),
      actorId: person.id,
      remove: form.get("remove") === "1",
    });
  } catch (error) {
    const message = error instanceof OperationError ? error.message : "Could not save that author.";
    redirect(`/admin/people/permissions/authors?error=${encodeURIComponent(message)}`);
  }
  redirect("/admin/people/permissions/authors?saved=1");
}
