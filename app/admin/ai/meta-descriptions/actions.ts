"use server";

import { redirect } from "next/navigation";
import { friendlyAiFailure } from "@/lib/ai-meta-instructions";
import {
  canUseMetaDescriptions,
  recommendPageDescriptions,
  restoreMetaTraining,
  saveMetaTraining,
  saveRecommendedMeta,
  saveRecommendedSummary,
  testMetaConnection,
} from "@/lib/ai-meta";
import { assertExtensionEnabled, assertExtensionSet } from "@/lib/extension-state";
import { requireStaff } from "@/lib/session";

async function configure() {
  const { person } = await requireStaff();
  await assertExtensionEnabled("ai-meta-descriptions");
  await assertExtensionSet(person.id, "ai-meta-descriptions", "configure");
  return person;
}

async function editor() {
  const { person, caps } = await requireStaff();
  if (!caps.has("pages.draft") && !caps.has("pages.publish") && !caps.has("install.settings")) redirect("/admin");
  await assertExtensionEnabled("ai");
  await assertExtensionEnabled("ai-meta-descriptions");
  return person;
}

export async function saveMetaTrainingAction(form: FormData) {
  const person = await configure();
  const message = await saveMetaTraining({
    provider: String(form.get("provider") || ""),
    model: String(form.get("model") || ""),
    introduction: String(form.get("introduction") || ""),
    sections: String(form.get("sections") || "[]"),
    actorId: person.id,
  });
  const path = "/admin/extensions/ai-meta-descriptions";
  redirect(message ? `${path}?error=${encodeURIComponent(message)}` : `${path}?saved=training`);
}

export async function restoreMetaTrainingAction() {
  const person = await configure();
  await restoreMetaTraining(person.id);
  redirect("/admin/extensions/ai-meta-descriptions?saved=restored");
}

export async function saveDevelopmentMetaTrainingAction(form: FormData) {
  const person = await configure();
  const message = await saveMetaTraining({
    provider: String(form.get("provider") || ""),
    model: String(form.get("model") || ""),
    introduction: String(form.get("introduction") || ""),
    sections: String(form.get("sections") || "[]"),
    actorId: person.id,
  });
  const path = "/admin/development/extensions/ai-meta-descriptions";
  redirect(message ? `${path}?error=${encodeURIComponent(message)}` : `${path}?saved=training`);
}

export async function restoreDevelopmentMetaTrainingAction() {
  const person = await configure();
  await restoreMetaTraining(person.id);
  redirect("/admin/development/extensions/ai-meta-descriptions?saved=restored");
}

function keepRedirect(error: unknown) {
  if (typeof error === "object" && error !== null && "digest" in error && String((error as { digest?: string }).digest).startsWith("NEXT_REDIRECT")) throw error;
}

export async function testMetaConnectionAction() {
  try {
    const person = await configure();
    const result = await testMetaConnection(person.id);
    return { ok: result.ok, message: result.ok ? "" : result.message };
  } catch (error) {
    keepRedirect(error);
    return { ok: false as const, message: friendlyAiFailure(error) };
  }
}

export async function recommendPageDescriptionsAction(pageId: string, target: "summary" | "meta") {
  try {
    const person = await editor();
    if (target !== "summary" && target !== "meta") return { ok: false as const, message: "Choose the summary or the meta description." };
    if (!(await canUseMetaDescriptions(person.id))) return { ok: false as const, message: "You cannot use AI - Meta Descriptions." };
    return await recommendPageDescriptions(pageId, target);
  } catch (error) {
    keepRedirect(error);
    return { ok: false as const, message: friendlyAiFailure(error) };
  }
}

export async function saveRecommendedSummaryAction(pageId: string, summary: string) {
  try {
    const person = await editor();
    if (!(await canUseMetaDescriptions(person.id))) return { ok: false as const, message: "You cannot use AI - Meta Descriptions." };
    return await saveRecommendedSummary(pageId, summary, person.id);
  } catch (error) {
    keepRedirect(error);
    return { ok: false as const, message: friendlyAiFailure(error) };
  }
}

export async function saveRecommendedMetaAction(pageId: string, meta: string) {
  try {
    const person = await editor();
    if (!(await canUseMetaDescriptions(person.id))) return { ok: false as const, message: "You cannot use AI - Meta Descriptions." };
    return await saveRecommendedMeta(pageId, meta, person.id);
  } catch (error) {
    keepRedirect(error);
    return { ok: false as const, message: friendlyAiFailure(error) };
  }
}
