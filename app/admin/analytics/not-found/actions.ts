"use server";

import { redirect } from "next/navigation";
import { OperationError, missedPathExists, saveExactPageAlias } from "@/lib/data/operations";
import { missedPath } from "@/lib/missed-path";
import { requireStaff } from "@/lib/session";

function text(form: FormData, name: string) {
  return String(form.get(name) || "").trim();
}

export async function addMissedAliasAction(form: FormData) {
  const { caps } = await requireStaff();
  if (!caps.has("pages.draft") && !caps.has("pages.publish")) throw new Error("You cannot edit pages.");
  const path = missedPath(text(form, "path"));
  const back = "/admin/analytics/not-found";
  if (!path || (await missedPathExists(path)) !== path) redirect(`${back}?error=${encodeURIComponent("That address is not in the report.")}`);
  try {
    await saveExactPageAlias(path, text(form, "pageId"), text(form, "redirectStatus") === "302" ? 302 : 301);
  } catch (error) {
    if (error instanceof OperationError) redirect(`${back}?error=${encodeURIComponent(error.message)}`);
    throw error;
  }
  redirect(back);
}
