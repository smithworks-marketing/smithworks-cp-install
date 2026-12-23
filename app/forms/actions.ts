"use server";

import { redirect } from "next/navigation";
import { deliverFormEmails } from "@/lib/data/email-delivery";
import { saveFormResponse } from "@/lib/data/operations";
import { assertExtensionEnabled } from "@/lib/extension-state";

function returnPath(value: string) {
  if (value.startsWith("/") && !value.startsWith("//") && !value.includes("?")) return value;
  return "/";
}

export type PageFormResult =
  | { ok: true; redirect: string }
  | { ok: true; message: string }
  | { ok: false; error: string };

export async function submitPageForm(form: FormData): Promise<PageFormResult> {
  const payload: Record<string, string> = {};
  for (const [key, value] of form.entries()) {
    if (key === "formId" || key === "returnTo" || value instanceof File) continue;
    const text = String(value);
    payload[key] = payload[key] ? `${payload[key]}, ${text}` : text;
  }
  try {
    await assertExtensionEnabled("forms");
    const formId = String(form.get("formId") || "");
    const saved = await saveFormResponse(formId, payload);
    try {
      await deliverFormEmails(formId, payload, saved.id);
    } catch {
      // The submission stays saved. Delivery is recorded on that row.
    }
    if (saved.redirectPath) return { ok: true, redirect: saved.redirectPath };
    return { ok: true, message: saved.message };
  } catch (error) {
    const text = error instanceof Error ? error.message : "Could not save";
    return { ok: false, error: text };
  }
}

export async function pageFormAction(form: FormData) {
  const destination = returnPath(String(form.get("returnTo") || "/"));
  const formId = String(form.get("formId") || "");
  const result = await submitPageForm(form);
  const hash = formId ? `#form-${formId}` : "";
  if (!result.ok) redirect(`${destination}?error=${encodeURIComponent(result.error)}${hash}`);
  if ("redirect" in result) redirect(result.redirect);
  redirect(`${destination}?sent=1${hash}`);
}
