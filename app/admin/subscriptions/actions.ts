"use server";

import { redirect } from "next/navigation";
import { OperationError } from "@/lib/data/operations";
import { loadResendConfig } from "@/lib/data/resend";
import { createSubscription, deleteSubscription, renameSubscription } from "@/lib/data/subscriptions";
import { resendReady } from "@/lib/resend";
import { requireStaff } from "@/lib/session";

function canEdit(caps: Set<string>) {
  return caps.has("pages.draft") || caps.has("pages.publish") || caps.has("operators.manage");
}

async function requireResend() {
  const config = await loadResendConfig();
  if (!resendReady(config)) throw new Error("Resend has to be ready before a subscription can change.");
}

export async function createSubscriptionAction(form: FormData) {
  const { caps } = await requireStaff();
  if (!canEdit(caps)) throw new Error("You cannot add a subscription.");
  await requireResend();
  try {
    await createSubscription(String(form.get("name") || ""));
  } catch (error) {
    const message = error instanceof OperationError ? error.message : "That subscription could not be added.";
    redirect(`/admin/subscriptions?error=${encodeURIComponent(message)}`);
  }
  redirect("/admin/subscriptions");
}

export async function saveSubscriptionAction(form: FormData) {
  const { caps } = await requireStaff();
  if (!canEdit(caps)) throw new Error("You cannot change a subscription.");
  await requireResend();
  const id = String(form.get("id") || "");
  try {
    await renameSubscription(id, String(form.get("name") || ""));
  } catch (error) {
    const message = error instanceof OperationError ? error.message : "That subscription could not be saved.";
    redirect(`/admin/subscriptions?error=${encodeURIComponent(message)}`);
  }
  redirect("/admin/subscriptions");
}

export async function deleteSubscriptionAction(form: FormData) {
  const { caps } = await requireStaff();
  if (!canEdit(caps)) throw new Error("You cannot delete a subscription.");
  await requireResend();
  try {
    await deleteSubscription(String(form.get("id") || ""));
  } catch (error) {
    const message = error instanceof OperationError ? error.message : "That subscription could not be deleted.";
    redirect(`/admin/subscriptions?error=${encodeURIComponent(message)}`);
  }
  redirect("/admin/subscriptions");
}
