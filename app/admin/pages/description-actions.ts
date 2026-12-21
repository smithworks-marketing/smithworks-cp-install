"use server";

import { saveSummaryTextChoice } from "@/lib/missing-descriptions";
import { requireStaff } from "@/lib/session";

export async function saveSummaryTextChoiceAction(pageId: string, choice: string) {
  try {
    const { person, caps } = await requireStaff();
    if (!caps.has("pages.draft") && !caps.has("pages.publish") && !caps.has("install.settings")) {
      return { ok: false as const, message: "You cannot edit pages." };
    }
    return await saveSummaryTextChoice(pageId, choice, person.id);
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    return { ok: false as const, message: message || "The summary choice could not be saved." };
  }
}
