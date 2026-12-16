"use server";

import { redirect } from "next/navigation";
import { enabledExtensionIds } from "@/lib/extension-state";
import { toggleFavorite } from "@/lib/favorites";
import { canViewPage } from "@/lib/menu";
import { OperationError } from "@/lib/data/ops/shared";
import { requirePerson } from "@/lib/session";

export async function favoriteAction(form: FormData) {
  const person = await requirePerson();
  if (!(await enabledExtensionIds()).has("favorites")) redirect("/");
  const pageId = String(form.get("pageId") || "");
  const returnTo = String(form.get("returnTo") || "/search");
  const back = returnTo.startsWith("/") && !returnTo.startsWith("//") ? returnTo : "/search";
  if (!(await canViewPage(pageId, person.id))) redirect(`${back}${back.includes("?") ? "&" : "?"}error=${encodeURIComponent("That page cannot be saved.")}`);
  try {
    await toggleFavorite(person.id, pageId);
  } catch (error) {
    const message = error instanceof OperationError ? error.message : "That page cannot be saved.";
    redirect(`${back}${back.includes("?") ? "&" : "?"}error=${encodeURIComponent(message)}`);
  }
  redirect(back);
}
