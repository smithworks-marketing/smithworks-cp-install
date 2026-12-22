"use server";

import { redirect } from "next/navigation";
import { OperationError } from "@/lib/data/operations";
import { requireStaff } from "@/lib/session";
import { applySetupWizard, readSetupChoices } from "@/lib/setup-wizard";

export async function finishSetupAction(form: FormData) {
  const { person, caps } = await requireStaff();
  if (!caps.has("install.settings")) redirect("/admin/start?error=You%20cannot%20finish%20setup.");
  try {
    await applySetupWizard({
      actorId: person.id,
      siteName: String(form.get("siteName") || ""),
      description: String(form.get("siteDescription") || ""),
      timezone: String(form.get("timezone") || ""),
      organization: String(form.get("organization") || ""),
      address1: String(form.get("siteAddress1") || ""),
      address2: String(form.get("siteAddress2") || ""),
      city: String(form.get("siteCity") || ""),
      state: String(form.get("siteState") || ""),
      postal: String(form.get("sitePostal") || ""),
      country: String(form.get("siteCountry") || ""),
      phone: String(form.get("sitePhone") || ""),
      email: String(form.get("siteEmail") || ""),
      measurementId: String(form.get("measurementId") || ""),
      choices: readSetupChoices(form),
    });
  } catch (error) {
    const message = error instanceof OperationError ? error.message : "Setup could not be finished.";
    redirect(`/admin/start?error=${encodeURIComponent(message)}`);
  }
  redirect("/admin");
}
