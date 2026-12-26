"use server";

import { redirect } from "next/navigation";
import { recordAudit, setSetting } from "@/lib/data/operations";
import { requireStaff } from "@/lib/session";
import { customHeightSaveError } from "@/lib/hero";
import { unsubscribeContent } from "@/lib/unsubscribe-module";

export async function saveUnsubscribeModuleAction(form: FormData) {
  const { person, caps } = await requireStaff();
  if (!caps.has("install.settings")) throw new Error("You cannot change the unsubscribe page.");
  let parsed: unknown = {};
  try { parsed = JSON.parse(String(form.get("unsubscribeJson") || "{}")); } catch { parsed = {}; }
  const heightError = customHeightSaveError(parsed);
  if (heightError) redirect(`/admin/appearance/unsubscribe?error=${encodeURIComponent(heightError)}`);
  await setSetting("unsubscribe_module", JSON.stringify(unsubscribeContent(parsed)));
  await setSetting("cache_generation", String(Date.now()));
  await recordAudit({ actorId: person.id, action: "unsubscribe.save", targetType: "setting", targetId: "unsubscribe_module", result: "ok" });
  redirect("/admin/appearance/unsubscribe");
}
