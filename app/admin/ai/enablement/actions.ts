"use server";

import { redirect } from "next/navigation";
import { friendlyAiFailure } from "@/lib/ai-meta-instructions";
import { restoreEnablementTraining, saveEnablementTraining, testEnablementConnection } from "@/lib/ai-enablement";
import { assertExtensionEnabled, assertExtensionSet } from "@/lib/extension-state";
import { requireStaff } from "@/lib/session";

async function configure(id: string) {
  const { person } = await requireStaff();
  await assertExtensionEnabled("ai");
  await assertExtensionEnabled(id);
  await assertExtensionSet(person.id, id, "configure");
  return person;
}

function pathFor(id: string, development: boolean) {
  return development ? `/admin/development/extensions/${id}` : `/admin/extensions/${id}`;
}

export async function saveEnablementTrainingAction(form: FormData) {
  const id = String(form.get("caller") || "");
  const development = String(form.get("development") || "") === "1";
  const person = await configure(id);
  const message = await saveEnablementTraining({
    id,
    provider: String(form.get("provider") || ""),
    model: String(form.get("model") || ""),
    introduction: String(form.get("introduction") || ""),
    sections: String(form.get("sections") || "[]"),
    actorId: person.id,
  });
  const path = pathFor(id, development);
  redirect(message ? `${path}?error=${encodeURIComponent(message)}` : `${path}?saved=training`);
}

export async function restoreEnablementTrainingAction(form: FormData) {
  const id = String(form.get("caller") || "");
  const development = String(form.get("development") || "") === "1";
  const person = await configure(id);
  await restoreEnablementTraining(id, person.id);
  redirect(`${pathFor(id, development)}?saved=restored`);
}

function keepRedirect(error: unknown) {
  if (typeof error === "object" && error !== null && "digest" in error && String((error as { digest?: string }).digest).startsWith("NEXT_REDIRECT")) throw error;
}

export async function testEnablementConnectionAction(id: string) {
  try {
    const person = await configure(id);
    const result = await testEnablementConnection(id, person.id);
    return { ok: result.ok, message: result.ok ? "" : result.message };
  } catch (error) {
    keepRedirect(error);
    return { ok: false as const, message: friendlyAiFailure(error) };
  }
}
