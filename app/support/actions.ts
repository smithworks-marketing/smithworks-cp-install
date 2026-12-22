"use server";

import { redirect } from "next/navigation";
import { saveSubmission } from "@/lib/data/operations";
import { assertExtensionEnabled } from "@/lib/extension-state";

export async function supportAction(form: FormData) {
  const email = String(form.get("email") || "").trim();
  const message = String(form.get("message") || "").trim();
  try {
    await assertExtensionEnabled("forms");
    await saveSubmission({ title: "Support", email, message });
  } catch (error) {
    const text = error instanceof Error ? error.message : "Could not save";
    redirect(`/support?error=${encodeURIComponent(text)}`);
  }
  redirect("/support?sent=1");
}
