"use server";

import { redirect } from "next/navigation";
import { savePrivacySettings } from "@/lib/data/privacy";
import { privacyCategory, privacyStance } from "@/lib/privacy";
import { requireStaff } from "@/lib/session";

export async function savePrivacyAction(form: FormData) {
  const { person, caps } = await requireStaff();
  if (!caps.has("privacy.manage")) throw new Error("You cannot change privacy.");
  try {
    await savePrivacySettings({
      actorId: person.id,
      settings: {
        enabled: form.has("enabled"),
        stance: privacyStance(String(form.get("stance") || "")),
        heading: String(form.get("heading") || ""),
        message: String(form.get("message") || ""),
        policyUrl: String(form.get("policyUrl") || ""),
        requestUrl: String(form.get("requestUrl") || ""),
        headerCategory: privacyCategory(String(form.get("headerCategory") || "")),
        footerCategory: privacyCategory(String(form.get("footerCategory") || "")),
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Privacy could not be saved.";
    redirect(`/admin/privacy?error=${encodeURIComponent(message)}`);
  }
  redirect("/admin/privacy");
}
