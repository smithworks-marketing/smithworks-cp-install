"use server";

import { redirect } from "next/navigation";
import { emailSendByToken } from "@/lib/data/email-sends";
import { OperationError } from "@/lib/data/operations";
import { saveSubscriptionChoices } from "@/lib/data/subscriptions";

export async function saveUnsubscribeAction(form: FormData) {
  const token = String(form.get("token") || "");
  const send = await emailSendByToken(token);
  if (!send) redirect(`/unsubscribe/${token}?error=1`);
  try {
    await saveSubscriptionChoices(send.to_email, new Set(form.getAll("subscription").map(String)));
  } catch (error) {
    const message = error instanceof OperationError ? error.message : "Those choices could not be saved.";
    redirect(`/unsubscribe/${token}?error=${encodeURIComponent(message)}`);
  }
  redirect(`/unsubscribe/${token}?saved=1`);
}
