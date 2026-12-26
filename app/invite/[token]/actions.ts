"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { acceptInvitation } from "@/lib/data/operations";
import { signedInLandingPath } from "@/lib/role-home";
import { issueSession, sessionCookie, sessionCookieOptions } from "@/lib/session";

export async function acceptInviteAction(form: FormData) {
  const token = String(form.get("token") || "");
  const password = String(form.get("password") || "");
  const name = String(form.get("name") || "");
  let personId = "";
  try {
    const accepted = await acceptInvitation(token, password, name);
    personId = accepted.personId;
    const jar = await cookies();
    jar.set(sessionCookie, await issueSession(accepted.personId), sessionCookieOptions());
  } catch (error) {
    const message = error instanceof Error ? error.message : "This invitation is not valid.";
    redirect(`/invite/${token}?error=${encodeURIComponent(message)}`);
  }
  redirect(await signedInLandingPath(personId));
}
