"use server";

import { canOpenHelp } from "@/lib/extension-access";
import { loadExtensionAccess } from "@/lib/extension-state";
import { helpRequestType } from "@/lib/help-request-kind";
import { sendHelpRequest } from "@/lib/help-request";
import { highestRoleRank } from "@/lib/data/operations";
import { currentPerson } from "@/lib/session";

export async function sendHelpRequestAction(form: FormData) {
  const person = await currentPerson();
  if (!person) return { error: "Sign in to send this." };
  const rank = await highestRoleRank(person.id);
  if (!canOpenHelp(rank, await loadExtensionAccess())) return { error: "Get help is not open for this account." };
  const type = helpRequestType(String(form.get("type") || ""));
  const message = String(form.get("message") || "").trim();
  const page = String(form.get("page") || "").trim();
  if (!type) return { error: "Choose Feedback, Feature Request, or Support." };
  if (!message) return { error: "Write a message." };
  if (message.length > 4000) return { error: "The message is too long." };
  if (page.length > 500) return { error: "That page could not be sent." };
  try {
    await sendHelpRequest({ name: person.name, email: person.email, personId: person.id, type, message, page });
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Get help could not be sent." };
  }
  return { ok: true };
}
