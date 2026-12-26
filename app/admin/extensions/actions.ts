"use server";

import { redirect } from "next/navigation";
import { OperationError, setSetting } from "@/lib/data/operations";
import { assertDevelopmentSet, saveDevelopmentAccess, saveDevelopmentEnabled } from "@/lib/development-extension";
import { saveExtensionAccess, setExtensionEnabled } from "@/lib/extension-state";
import { helpButtonPlace } from "@/lib/help-button";
import { requireStaff } from "@/lib/session";
import { accessRole } from "@/lib/extension-access";

function extensionPath(id: string, scope: string) {
  return scope === "development" ? `/admin/development/extensions/${id}` : `/admin/extensions/${id}`;
}

export async function extensionAction(form: FormData) {
  const { person, caps } = await requireStaff();
  if (!caps.has("install.settings")) throw new Error("You cannot change extensions.");
  const id = String(form.get("id") || "");
  const scope = String(form.get("scope") || "");
  const turnOn = String(form.get("enabled")) === "1";
  const path = extensionPath(id, scope);
  try {
    if (scope === "development") {
      await assertDevelopmentSet(person.id, id, "configure");
      await saveDevelopmentEnabled(id, turnOn);
    } else await setExtensionEnabled(id, turnOn, person.id);
  } catch (error) {
    if (error instanceof OperationError) redirect(`${path}?error=${encodeURIComponent(error.message)}`);
    throw error;
  }
  redirect(path);
}

export async function saveExtensionAccessAction(form: FormData) {
  const { person } = await requireStaff();
  const id = String(form.get("id") || "");
  const scope = String(form.get("scope") || "");
  const path = extensionPath(id, scope);
  const roles = {
    permissions: String(form.get("permissions") || ""),
    configure: String(form.get("configure") || ""),
    use: id === "get-help" ? `roles:${form.getAll("help-role").join(",")}` : String(form.get("use") || ""),
    edit: String(form.get("edit") || ""),
  };
  try {
    if (scope === "development") {
      await assertDevelopmentSet(person.id, id, "permissions");
      const access: Record<string, string> = {};
      for (const [key, role] of Object.entries(roles)) {
        if ((key === "permissions" || key === "configure" || key === "use" || key === "edit") && role && (accessRole(role) || ((id === "search" || id === "five-star" || id === "keep-alive") && key === "use" && role === "anonymous"))) access[key] = role;
      }
      await saveDevelopmentAccess(id, access);
    } else {
      await saveExtensionAccess({ actorId: person.id, id, roles });
    }
  } catch (error) {
    const message = error instanceof OperationError ? error.message : "Could not save access.";
    redirect(`${path}?tab=access&error=${encodeURIComponent(message)}`);
  }
  redirect(`${path}?tab=access`);
}

export async function saveHelpButtonAction(form: FormData) {
  const { caps } = await requireStaff();
  if (!caps.has("install.settings")) throw new Error("You cannot change Get help.");
  const place = helpButtonPlace(String(form.get("place") || ""));
  if (place !== String(form.get("place") || "")) throw new Error("Choose a button place.");
  await setSetting("get_help_button", place);
  redirect("/admin/extensions/get-help");
}
