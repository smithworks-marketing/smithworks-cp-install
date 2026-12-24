"use server";

import { redirect } from "next/navigation";
import { fiveStarThemeColors, saveFiveStarSettings } from "@/lib/five-star";
import { assertExtensionSet } from "@/lib/extension-state";
import { requireStaff } from "@/lib/session";

export async function saveFiveStarSettingsAction(form: FormData) {
  const { person } = await requireStaff();
  const scope = String(form.get("scope") || "");
  const path = scope === "development" ? "/admin/development/extensions/five-star" : "/admin/extensions/five-star";
  await assertExtensionSet(person.id, "five-star", "configure");
  const theme = await fiveStarThemeColors();
  const rated = String(form.get("ratedColor") || "");
  const empty = String(form.get("emptyColor") || "");
  await saveFiveStarSettings({
    comments: String(form.get("comments") || "off"),
    ratedColor: rated && rated.toLowerCase() !== theme.ratedColor.toLowerCase() ? rated : "",
    emptyColor: empty && empty.toLowerCase() !== theme.emptyColor.toLowerCase() ? empty : "",
  });
  redirect(`${path}?saved=1`);
}
