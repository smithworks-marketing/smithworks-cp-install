"use server";

import { redirect } from "next/navigation";
import { AiRequestError, aiProvider, nextAiKey, readAiKeys } from "@/lib/ai";
import { recordAudit } from "@/lib/data/operations";
import { getSecretSetting, setSecretSetting } from "@/lib/secret-settings";
import { assertExtensionEnabled, assertExtensionSet } from "@/lib/extension-state";
import { requireStaff } from "@/lib/session";

async function allowed() {
  const { person } = await requireStaff();
  await assertExtensionEnabled("ai");
  await assertExtensionSet(person.id, "ai", "configure");
  return person;
}

export async function saveAiKeyAction(form: FormData) {
  const person = await allowed();
  const provider = aiProvider(String(form.get("provider") || ""));
  if (!provider) redirect("/admin/extensions/ai?error=provider");
  const keys = readAiKeys(await getSecretSetting("ai_keys"));
  let next = keys[provider.id] || "";
  try {
    next = nextAiKey(next, String(form.get("key") || ""));
  } catch (error) {
    redirect(`/admin/extensions/ai?error=${error instanceof AiRequestError ? "key" : "key"}`);
  }
  if (!next) redirect("/admin/extensions/ai?error=key");
  keys[provider.id] = next;
  await setSecretSetting("ai_keys", JSON.stringify(keys));
  await recordAudit({ actorId: person.id, action: "ai.key.save", targetType: "extension", targetId: provider.id, result: "ok" });
  redirect("/admin/extensions/ai?saved=1");
}

export async function removeAiKeyAction(form: FormData) {
  const person = await allowed();
  const provider = aiProvider(String(form.get("provider") || ""));
  if (!provider) redirect("/admin/extensions/ai?error=provider");
  const keys = readAiKeys(await getSecretSetting("ai_keys"));
  delete keys[provider.id];
  await setSecretSetting("ai_keys", JSON.stringify(keys));
  await recordAudit({ actorId: person.id, action: "ai.key.remove", targetType: "extension", targetId: provider.id, result: "ok" });
  redirect("/admin/extensions/ai?removed=1");
}
