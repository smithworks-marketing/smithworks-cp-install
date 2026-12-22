"use server";

import { redirect } from "next/navigation";
import { listKindScripts, saveSiteScripts } from "@/lib/data/scripts";
import { requireStaff } from "@/lib/session";

function text(form: FormData, key: string) {
  return String(form.get(key) || "");
}

export async function saveSiteScriptsAction(form: FormData) {
  const { person, caps } = await requireStaff();
  if (!caps.has("scripts.approve")) throw new Error("You cannot change scripts.");
  const known = await listKindScripts();
  try {
    await saveSiteScripts({
      actorId: person.id,
      enabled: form.has("enabled"),
      header: text(form, "header"),
      footer: text(form, "footer"),
      kinds: known.map((kind) => ({
        ...kind,
        headerMode: text(form, `headerMode-${kind.key}`) === "replace" || text(form, `headerMode-${kind.key}`) === "disable" ? text(form, `headerMode-${kind.key}`) as "replace" | "disable" : "inherit",
        headerCode: text(form, `headerCode-${kind.key}`),
        footerMode: text(form, `footerMode-${kind.key}`) === "replace" || text(form, `footerMode-${kind.key}`) === "disable" ? text(form, `footerMode-${kind.key}`) as "replace" | "disable" : "inherit",
        footerCode: text(form, `footerCode-${kind.key}`),
      })),
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Those scripts could not be saved.";
    redirect(`/admin/scripts?error=${encodeURIComponent(message)}`);
  }
  redirect("/admin/scripts");
}
